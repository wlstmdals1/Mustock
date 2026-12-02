// 게임 요소: 오늘의 미션. 원장(Ledger.game)에 쌓는다.
// 관객 레벨·경험치·칭호·업적은 뺐다(11월 30일) — 이미 저장된 xp·level·title·sets 값은 지우지 않고 그대로 둔다 (더는 읽거나 쌓지 않는다).
// 보상 투자금은 출석·예측 보상처럼 수익이 아니라 원금(bonus)으로 본다

import { kstDate, newbieBoost, type Ledger } from "./orders.ts";

export interface Game {
  xp: number; // (예전 관객 레벨 경험치 — 더는 쌓지 않는다. 원장 꼴을 맞추려고 남긴다)
  level: number; // (예전 관객 레벨)
  mission?: string; // 오늘의 미션 보상을 받은 날 ("2026-11-07")
  missions?: number; // 오늘의 미션 보상을 받은 횟수 (처음 온 사람 배수 — orders.ts newbieBoost. 이 값이 생기기 전에 받은 횟수는 세지 않았다)
  tradeDay?: string; // (예전) 거래 경험치를 센 날
  tradeXp?: number; // (예전) 그날 받은 거래 경험치
  newsDay?: string; // 예측 문제가 없는 동안 작품 소식을 읽은 날 (그날 세 번째 미션)
  sets?: number; // (예전) 경험치를 준 포스터 카드 세트 완성 수
  title?: string; // (예전) 대표 칭호
}

export const MISSION_REWARD = 30_000;
// 다음에 받을 미션 보상 (처음 6번은 ×2 … ×64)
export const nextMissionReward = (g?: Game) => MISSION_REWARD * newbieBoost((g?.missions ?? 0) + 1);
export const EMPTY_GAME: Game = { xp: 0, level: 1 };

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
      href: "/stock",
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
  const g = l.game ?? EMPTY_GAME;
  return g.newsDay === today ? l : { ...l, game: { ...g, newsDay: today } };
}

// 셋 다 하면 하루 한 번 보상 (투자금)
export function claimMissions(l: Ledger, now = Date.now(), predictOpen = true): { ok: true; ledger: Ledger } | { ok: false; error: string } {
  const m = missionsOf(l, now, predictOpen);
  if (m.claimed) return { ok: false, error: "오늘 보상은 이미 받았어요." };
  if (!m.all) return { ok: false, error: "미션을 모두 마치면 받을 수 있어요." };
  const g = l.game ?? EMPTY_GAME;
  const reward = nextMissionReward(g);
  const paid = { ...l, cash: l.cash + reward, bonus: (l.bonus ?? 0) + reward };
  return { ok: true, ledger: { ...paid, game: { ...g, mission: kstDate(now), missions: (g.missions ?? 0) + 1 } } };
}
