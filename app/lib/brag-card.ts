// 내 계좌 자랑 그림에 싣는 값 (순수 함수). 화면이 고른 값을 서버(app/api/stock/brag-image)에 보내고, 서버는 다시 다듬어 그림을 그린다.
// 원장은 보내지 않는다: 수익률·번 돈·많이 가진 작품 3편(제목·수익률·포스터)·카드 수·가장 높은 카드·보낸 화환 수만
// shortcut: 숫자는 브라우저가 계산한 값 그대로 그린다(꾸며 보낼 수 있다) — 모의 거래라 서버 확인 없이 둔다, 상을 걸면 서버 계산으로

import { CARD_KINDS, CARD_NAME, type CardKind } from "./cards.ts";
import { POSTER_URL } from "./diary-recap.ts";

export interface BragCard {
  name?: string; // "○○님의" (게스트·이름 숨김이면 없음)
  title?: string; // 대표 칭호 (Lv 칭호·수집 칭호)
  ret: number; // 수익률 %
  profit: number; // 번 돈 (원, 손실이면 음수)
  works: { title: string; ret: number; poster?: string }[]; // 가치가 큰 순 3편까지
  cards: number;
  best?: CardKind; // 가장 높은 카드 등급
  wreaths: number;
}

export const BRAG_WORKS = 3;

const num = (v: unknown, min: number, max: number) => (typeof v === "number" && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : 0);
const text = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, n) : "");
const round1 = (n: number) => Math.round(n * 10) / 10;

// 서버: 화면이 보낸 값을 믿지 않고 다듬는다 (형식이 틀리면 null)
export function cleanBrag(raw: unknown): BragCard | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  if (typeof o.ret !== "number" || !Number.isFinite(o.ret)) return null;
  const works = (Array.isArray(o.works) ? o.works : [])
    .map((w) => {
      const x = (w ?? {}) as Record<string, unknown>;
      const title = text(x.title, 40);
      const poster = typeof x.poster === "string" && POSTER_URL.test(x.poster) ? x.poster : undefined;
      return title ? { title, ret: round1(num(x.ret, -100, 100_000)), ...(poster && { poster }) } : null;
    })
    .filter((w): w is BragCard["works"][number] => w !== null)
    .slice(0, BRAG_WORKS);
  const best = CARD_KINDS.includes(o.best as CardKind) ? (o.best as CardKind) : undefined;
  return {
    name: text(o.name, 12) || undefined,
    title: text(o.title, 16) || undefined,
    ret: round1(num(o.ret, -100, 100_000)),
    profit: Math.round(num(o.profit, -1e12, 1e12)),
    works,
    cards: Math.round(num(o.cards, 0, 100_000)),
    best,
    wreaths: Math.round(num(o.wreaths, 0, 100_000)),
  };
}

export const bestName = (k: CardKind | undefined) => (k ? CARD_NAME[k] : undefined);
