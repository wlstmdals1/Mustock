// 게임 요소: 오늘의 미션 · 관객 레벨 (경험치). 원장(Ledger.game)에 쌓는다.
// 경험치는 주문·예측 기록에서 매번 다시 세지 않고 쌓아 둔다 — 끝난 주문(100건)·예측(60건)은 오래되면 지워져서 다시 세면 레벨이 내려간다.
// 보상 투자금은 출석·예측 보상처럼 수익이 아니라 원금(bonus)으로 본다 (수익률 랭킹이 부풀려지지 않게)

import { kstDate, type Ledger } from "./orders.ts";
import { setsOf } from "./cards.ts";

export interface Game {
  xp: number;
  level: number; // 보상까지 준 레벨 (경험치로 계산한 레벨이 이보다 높아지면 레벨 업)
  mission?: string; // 오늘의 미션 보상을 받은 날 ("2026-11-07")
  tradeDay?: string; // 거래 경험치를 센 날
  tradeXp?: number; // 그날 받은 거래 경험치 (하루 상한까지)
  newsDay?: string; // 예측 문제가 없는 동안 작품 소식을 읽은 날 (그날 세 번째 미션)
  sets?: number; // 경험치를 준 포스터 카드 세트 완성 수
  title?: string; // 랭킹에 보일 대표 칭호 (레벨 칭호 또는 받은 수집 칭호, cards.ts displayTitle)
}

export const XP = {
  trade: 10, // 체결 한 번
  tradeDailyCap: 100, // 거래 경험치는 하루 100까지 (1주씩 사고팔기를 되풀이해 레벨을 올리지 못하게)
  checkin: 5,
  win: 30, // 흥행 예측 적중
  badge: 100, // 업적 달성
  set: 50, // 포스터 카드 세트 완성 (일반 + 커튼콜)
  mission: 50, // 오늘의 미션 셋 다
} as const;

export const MISSION_REWARD = 30_000;
export const LEVEL_REWARD = 50_000; // 레벨이 하나 오를 때마다

// 레벨 n 이 되는 데 필요한 누적 경험치 (Lv.1 = 0)
export const LEVELS = [0, 200, 500, 1000, 2000, 3500, 5500, 8000, 11000, 15000];
export const MAX_LEVEL = LEVELS.length;

export function levelOf(xp: number): number {
  let lv = 1;
  while (lv < MAX_LEVEL && xp >= LEVELS[lv]) lv++;
  return lv;
}

// 칭호: Lv.1~2 관객 · 3~4 단골 · 5~6 평론가 · 7~ 제작자
export function titleOf(level: number): string {
  return level <= 2 ? "관객" : level <= 4 ? "단골" : level <= 6 ? "평론가" : "제작자";
}

// 이번 레벨 안에서 얼마나 왔는지 (마지막 레벨이면 next 없음)
export function levelProgress(xp: number) {
  const level = levelOf(xp);
  const from = LEVELS[level - 1];
  const next = level < MAX_LEVEL ? LEVELS[level] : undefined;
  return { level, title: titleOf(level), xp, from, next, ratio: next === undefined ? 1 : (xp - from) / (next - from) };
}

const filledIds = (l: Ledger) => new Set(l.orders.filter((o) => o.status === "filled").map((o) => o.id));

// 레벨이 생기기 전부터 쓰던 계좌: 남아 있는 기록으로 한 번만 채운다 (보상·레벨 업 알림 없이)
export function seedGame(l: Ledger): Game {
  const xp =
    filledIds(l).size * XP.trade +
    (l.predictions ?? []).filter((p) => p.result === "win").length * XP.win +
    (l.checkin?.days ?? 0) * XP.checkin +
    Object.keys(l.badges ?? {}).length * XP.badge;
  return { xp, level: levelOf(xp) };
}

export interface LevelUp {
  from: number;
  to: number;
  reward: number;
}

// 경험치를 더하고, 레벨이 오르면 오른 만큼 보상 (같은 레벨 보상은 한 번만: game.level 까지는 이미 받았다)
function addXp(l: Ledger, gain: number, patch: Partial<Game> = {}): { ledger: Ledger; levelUp?: LevelUp } {
  const g = l.game ?? seedGame(l);
  const xp = g.xp + gain;
  const to = levelOf(xp);
  const reward = to > g.level ? (to - g.level) * LEVEL_REWARD : 0;
  return {
    ledger: { ...l, cash: l.cash + reward, bonus: (l.bonus ?? 0) + reward, game: { ...g, ...patch, xp, level: Math.max(to, g.level) } },
    ...(reward > 0 && { levelUp: { from: g.level, to, reward } }),
  };
}

// 이 화면에서 한 일(체결·출석·예측 적중·업적)로 바뀐 원장에 경험치를 붙인다: prev → next 에서 새로 생긴 것만 센다.
// 다른 기기에서 받아 온 원장에는 쓰지 않는다 (거기서 이미 붙였다)
export function applyGame(prev: Ledger, next: Ledger, now = Date.now()): { ledger: Ledger; levelUp?: LevelUp } {
  const g = next.game ?? prev.game ?? seedGame(prev);
  const today = kstDate(now);
  const before = filledIds(prev);
  const fills = next.orders.filter((o) => o.status === "filled" && !before.has(o.id) && !o.delisted && !o.ipo).length;
  const tradeXp = g.tradeDay === today ? (g.tradeXp ?? 0) : 0;
  const tradeGain = Math.min(fills * XP.trade, Math.max(0, XP.tradeDailyCap - tradeXp));
  const wonBefore = new Set((prev.predictions ?? []).filter((p) => p.result === "win").map((p) => p.qid));
  const gain =
    tradeGain +
    ((next.checkin?.days ?? 0) > (prev.checkin?.days ?? 0) ? XP.checkin : 0) +
    (next.predictions ?? []).filter((p) => p.result === "win" && !wonBefore.has(p.qid)).length * XP.win +
    Math.max(0, Object.keys(next.badges ?? {}).length - Object.keys(prev.badges ?? {}).length) * XP.badge;
  const withGame = next.game ? next : { ...next, game: g };
  if (!gain) return { ledger: withGame };
  return addXp(withGame, gain, tradeGain ? { tradeDay: today, tradeXp: tradeXp + tradeGain } : {});
}

// 포스터 카드 세트를 새로 완성했으면 경험치 (카드를 더한 뒤에 부른다)
export function creditSets(l: Ledger): { ledger: Ledger; levelUp?: LevelUp } {
  const done = setsOf(l.cards).filter((s) => s.complete).length;
  const had = l.game?.sets ?? 0;
  return done > had ? addXp(l, (done - had) * XP.set, { sets: done }) : { ledger: l };
}

// 같은 일로 레벨이 두 번 오르면 알림은 하나로
export function mergeLevelUp(a?: LevelUp, b?: LevelUp): LevelUp | undefined {
  return a && b ? { from: a.from, to: b.to, reward: a.reward + b.reward } : (a ?? b);
}

// ── 오늘의 미션 (한국 날짜 기준, 자정에 새로) ──
// 세 번째는 흥행 예측. 예측 문제는 아침 순위가 집계된 뒤에 열려서 그 전에는 고를 문제가 없다 → 그동안은 '작품 소식 읽기'
// (이미 예측했으면 예측으로, 문제가 열리기 전에 소식을 읽었으면 그날은 소식으로 센다 — 문제가 열리고 닫혀도 완료가 뒤집히지 않게)
export type MissionKey = "checkin" | "invest" | "predict" | "news";
export const MISSION_COUNT = 3;

export function missionsOf(l: Ledger, now = Date.now(), predictOpen = true) {
  const today = kstDate(now);
  const predicted = (l.predictions ?? []).some((p) => kstDate(p.at) === today);
  const swapped = !predicted && (!predictOpen || l.game?.newsDay === today);
  const items: { key: MissionKey; label: string; href: string; done: boolean }[] = [
    { key: "checkin", label: "오늘 출석하기", href: "/events", done: l.checkin?.last === today },
    {
      key: "invest",
      label: "작품 1편에 투자하기",
      href: "/explore",
      done: l.orders.some((o) => o.side === "buy" && o.status === "filled" && !o.ipo && !o.delisted && kstDate(o.filledAt ?? o.createdAt) === today),
    },
    swapped
      ? { key: "news", label: "작품 소식 1개 읽기", href: "/news", done: l.game?.newsDay === today }
      : { key: "predict", label: "내일 1위 예측하기", href: "/events", done: predicted },
  ];
  const count = items.filter((m) => m.done).length;
  return { items, count, all: count === items.length, claimed: l.game?.mission === today, swapped };
}

// 작품 소식 기사를 열면 그날 읽은 것으로 (하루 한 번만 원장이 바뀐다)
export function markNews(l: Ledger, now = Date.now()): Ledger {
  const today = kstDate(now);
  const g = l.game ?? seedGame(l);
  return g.newsDay === today ? l : { ...l, game: { ...g, newsDay: today } };
}

// 셋 다 하면 하루 한 번 보상 (투자금 + 경험치)
export function claimMissions(
  l: Ledger,
  now = Date.now(),
  predictOpen = true
): { ok: true; ledger: Ledger; levelUp?: LevelUp } | { ok: false; error: string } {
  const m = missionsOf(l, now, predictOpen);
  if (m.claimed) return { ok: false, error: "오늘 보상은 이미 받았어요." };
  if (!m.all) return { ok: false, error: "미션을 모두 마치면 받을 수 있어요." };
  const paid = { ...l, cash: l.cash + MISSION_REWARD, bonus: (l.bonus ?? 0) + MISSION_REWARD };
  return { ok: true, ...addXp(paid, XP.mission, { mission: kstDate(now) }) };
}
