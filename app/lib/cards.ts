// 포스터 카드: 한 일에 따라 그 작품 카드를 받는다 (뽑기 없음 · 투자금을 쓰지 않는다). 원장(Ledger.cards)에 모은다.
//   일반: 그 작품에 처음 투자 · 프리미어: 개봉·개막 첫날 투자하거나 사전 예매로 배정
//   커튼콜: 공연 종료(상영 종료)·최종 막까지 갖고 있음 · 골드: 갖고 있는 동안 실제 1위
// 세트: 일반(A석) + 커튼콜(R석) = 세트 완성(누구나 가능), 넷 다 = 특별 세트. 세트 수로 수집 칭호를 받는다

import type { Category, Listing } from "./data.ts";
import type { Ledger } from "./orders.ts";

export type CardKind = "normal" | "premiere" | "curtain" | "gold";
export const CARD_KINDS: CardKind[] = ["normal", "premiere", "curtain", "gold"]; // 희귀도 순 (앨범 칸 순서)
// 화면에 보이는 등급 이름: 공연 좌석 등급 (A석 < S석 < R석 < VIP석). 저장 값(normal 등)은 바꾸지 않는다.
// 희귀도는 받기 어려운 순: 첫날·사전 예매(운)보다 공연 종료까지 갖고 있기(노력)가 더 높다
export const CARD_NAME: Record<CardKind, string> = { normal: "A석", premiere: "S석", curtain: "R석", gold: "VIP석" };
export const RARITY: Record<CardKind, number> = { normal: 1, premiere: 2, curtain: 3, gold: 4 };
export const CARD_HOW: Record<CardKind, string> = {
  normal: "그 작품에 처음 투자하면",
  premiere: "개봉·개막 첫날 투자하거나 사전 예매로 배정받으면",
  curtain: "공연 종료(영화는 상영 종료)나 최종 막까지 갖고 있으면",
  gold: "갖고 있는 동안 그 작품이 실제 순위 1위에 오르면",
};

// 작품이 목록에서 빠져도 앨범에 보이게 이름·포스터를 같이 적어 둔다
export interface Card {
  at: number;
  title?: string;
  poster?: string;
  category?: Category;
}

export const cardKey = (listingId: string, kind: CardKind) => `${listingId}:${kind}`;
export function parseKey(key: string): { listingId: string; kind: CardKind } | undefined {
  const i = key.lastIndexOf(":");
  const kind = key.slice(i + 1) as CardKind;
  return i > 0 && CARD_KINDS.includes(kind) ? { listingId: key.slice(0, i), kind } : undefined;
}

export interface NewCard extends Card {
  listingId: string;
  kind: CardKind;
}

// 등급마다 포스터: 영화는 TMDB 의 다른 포스터를 S석·R석·VIP석에 (없으면 대표 포스터). 공연은 포스터가 하나라 모두 같다
const ALT_POSTER: Partial<Record<CardKind, number>> = { premiere: 0, curtain: 1, gold: 2 };
export function posterFor(l: Pick<Listing, "poster" | "posters"> | undefined, kind: CardKind): string | undefined {
  const i = ALT_POSTER[kind];
  return (i !== undefined ? l?.posters?.[i] : undefined) ?? l?.poster;
}

const info = (l: Listing | undefined, fallback: { title?: string; poster?: string }, kind: CardKind) => {
  const poster = posterFor(l, kind) ?? fallback.poster;
  return {
    ...((l?.title ?? fallback.title) && { title: l?.title ?? fallback.title }),
    ...(poster && { poster }),
    ...(l && { category: l.category }),
  };
};

// 이 화면에서 새로 체결된 주문으로 받는 카드 (prev → next): 투자 → 일반(+첫날이면 프리미어), 사전 예매 배정 → 일반·프리미어,
// 최종 막 정산(상장 폐지 회수) → 커튼콜
export function cardsFromFills(prev: Ledger, next: Ledger, listingOf: (id: string) => Listing | undefined, now = Date.now()): NewCard[] {
  const before = new Set(prev.orders.filter((o) => o.status === "filled").map((o) => o.id));
  const out: NewCard[] = [];
  for (const o of next.orders) {
    if (o.status !== "filled" || before.has(o.id)) continue;
    const l = listingOf(o.listingId);
    const card = (kind: CardKind): NewCard => ({ at: o.filledAt ?? now, ...info(l, o, kind), listingId: o.listingId, kind }); // 받은 시각은 체결 시각 (앨범이 최근 작품부터)
    if (o.delisted) out.push(card("curtain"));
    else if (o.side === "buy") {
      out.push(card("normal"));
      if (o.ipo || l?.info.openDay === 0) out.push(card("premiere"));
    }
  }
  return out;
}

// 갖고 있는 작품의 지금 상태로 받는 카드: 상영·공연 종료 → 커튼콜, 실제 순위 1위 → 골드 (실데이터 목록을 받을 때마다)
export function cardsFromStatus(l: Ledger, listings: Listing[], now = Date.now()): NewCard[] {
  const byId = new Map(listings.map((x) => [x.id, x]));
  const out: NewCard[] = [];
  for (const [id, h] of Object.entries(l.holdings)) {
    const x = byId.get(id);
    if (!x || h.qty <= 0) continue;
    const card = (kind: CardKind): NewCard => ({ at: now, ...info(x, {}, kind), listingId: id, kind });
    if (x.status === "상영 종료") out.push(card("curtain"));
    if (x.source && x.rank === 1 && x.status !== "상영 종료") out.push(card("gold"));
  }
  return out;
}

// 아직 없는 카드만 더한다
export function addCards(l: Ledger, cards: NewCard[]): { ledger: Ledger; fresh: NewCard[] } {
  const have = { ...(l.cards ?? {}) };
  const fresh: NewCard[] = [];
  for (const c of cards) {
    const key = cardKey(c.listingId, c.kind);
    if (have[key]) continue;
    have[key] = { at: c.at, ...(c.title && { title: c.title }), ...(c.poster && { poster: c.poster }), ...(c.category && { category: c.category }) };
    fresh.push(c);
  }
  return fresh.length ? { ledger: { ...l, cards: have }, fresh } : { ledger: l, fresh };
}

// 카드가 생기기 전부터 쓰던 계좌: 남은 체결 기록으로 한 번 채운다 (알림 없이)
export function seedCards(l: Ledger): Record<string, Card> {
  const prev: Ledger = { ...l, orders: [] };
  return addCards({ ...l, cards: {} }, cardsFromFills(prev, l, () => undefined, 0)).ledger.cards ?? {};
}

// ── 세트 ──
export interface WorkSet {
  listingId: string;
  cards: Partial<Record<CardKind, Card>>;
  complete: boolean; // 일반 + 커튼콜
  special: boolean; // 넷 다
  latest: number;
}

export function setsOf(cards: Record<string, Card> | undefined): WorkSet[] {
  const by = new Map<string, WorkSet>();
  for (const [key, card] of Object.entries(cards ?? {})) {
    const k = parseKey(key);
    if (!k) continue;
    const s = by.get(k.listingId) ?? { listingId: k.listingId, cards: {}, complete: false, special: false, latest: 0 };
    s.cards[k.kind] = card;
    s.latest = Math.max(s.latest, card.at);
    by.set(k.listingId, s);
  }
  return [...by.values()]
    .map((s) => ({ ...s, complete: !!(s.cards.normal && s.cards.curtain), special: CARD_KINDS.every((k) => s.cards[k]) }))
    .sort((a, b) => Number(b.special) - Number(a.special) || Number(b.complete) - Number(a.complete) || b.latest - a.latest);
}

// ── 수집 칭호 ──
type Count = { sets: number; special: number };
export const COLLECTION_TITLES: { title: string; need: string; count: (c: Count) => number; goal: number }[] = [
  { title: "수집가", need: "세트 3개", count: (c) => c.sets, goal: 3 },
  { title: "큐레이터", need: "세트 10개", count: (c) => c.sets, goal: 10 },
  { title: "전설의 관객", need: "특별 세트 3개", count: (c) => c.special, goal: 3 },
];

export function collectionTitles(cards: Record<string, Card> | undefined) {
  const sets = setsOf(cards);
  const complete = sets.filter((s) => s.complete).length;
  const special = sets.filter((s) => s.special).length;
  return {
    complete,
    special,
    titles: COLLECTION_TITLES.map((t) => {
      const now = t.count({ sets: complete, special });
      return { title: t.title, need: t.need, earned: now >= t.goal, now: Math.min(now, t.goal), goal: t.goal };
    }),
  };
}

// 랭킹에 보일 칭호: 고른 수집 칭호를 받았으면 그것, 아니면 레벨 칭호
export function displayTitle(levelTitle: string, chosen: string | undefined, cards: Record<string, Card> | undefined): string {
  if (!chosen || chosen === levelTitle) return levelTitle;
  return collectionTitles(cards).titles.some((t) => t.title === chosen && t.earned) ? chosen : levelTitle;
}
