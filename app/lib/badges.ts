// 업적 배지: 내 원장에서 바로 셀 수 있는 것들. 한 번 달성하면 원장(badges)에 시각을 남겨 계속 갖고 있다
// (연속 출석처럼 나중에 줄어드는 값도 달성한 배지는 그대로). 달성 확인은 RewardsSync 가 한다

import { CalendarCheck, Coins, Crosshair, Drama, Landmark, Medal, Rocket, Sparkles, Sprout, Ticket, TrendingUp, WandSparkles, Zap, type LucideIcon } from "lucide-react";
import type { Category } from "./data";
import type { Ledger } from "./orders";

export interface BadgeStats {
  buys: number; // 투자(매수) 체결 수
  fills: number; // 체결 수 (상장 폐지 정산 제외)
  limitFills: number; // 가격 지정·조건 주문 체결 수
  categoriesHeld: number; // 지금 갖고 있는 분야 수
  ipo: number; // 공모주 배정 수
  dividends: number; // 받은 흥행 배당 수
  streak: number; // 지금 연속 출석 일수
  days: number; // 모두 출석한 일수
  predictionWins: number; // 흥행 예측 적중 수
  totalReturn: number; // 전체 수익률(%)
}

export interface Badge {
  id: string;
  icon: LucideIcon;
  name: string;
  desc: string;
  goal: number;
  value: (s: BadgeStats) => number;
  retired?: boolean; // 더는 얻을 수 없는 업적: 이미 얻은 사람에게만 보이고 새로 주지 않는다
}

export const BADGES: Badge[] = [
  { id: "first-buy", icon: Sprout, name: "첫 투자", desc: "작품에 처음 투자하기", goal: 1, value: (s) => s.buys },
  { id: "diversified", icon: Drama, name: "분산 투자", desc: "영화·뮤지컬·연극을 한꺼번에 갖고 있기", goal: 3, value: (s) => s.categoriesHeld },
  // 가격 지정 주문을 뺐다(11월 30일) — 이미 얻은 사람만
  { id: "sniper", icon: Crosshair, name: "가격 지정 장인", desc: "가격 지정 주문 10번 완료", goal: 10, value: (s) => s.limitFills, retired: true },
  { id: "trader", icon: Zap, name: "거래왕", desc: "주문 50번 완료", goal: 50, value: (s) => s.fills },
  { id: "ipo", icon: Ticket, name: "사전 예매 당첨", desc: "사전 예매 배정받기", goal: 1, value: (s) => s.ipo },
  { id: "dividend", icon: Coins, name: "첫 보너스", desc: "흥행 보너스 받기", goal: 1, value: (s) => s.dividends },
  { id: "dividend-10", icon: Landmark, name: "보너스 부자", desc: "흥행 보너스 10번 받기", goal: 10, value: (s) => s.dividends },
  { id: "streak-7", icon: CalendarCheck, name: "일주일 개근", desc: "7일 연속 출석", goal: 7, value: (s) => s.streak },
  { id: "days-30", icon: Medal, name: "한 달 출석", desc: "모두 30일 출석", goal: 30, value: (s) => s.days },
  { id: "predict-1", icon: Sparkles, name: "첫 적중", desc: "흥행 예측 맞히기", goal: 1, value: (s) => s.predictionWins },
  { id: "predict-5", icon: WandSparkles, name: "흥행 예언가", desc: "흥행 예측 5번 맞히기", goal: 5, value: (s) => s.predictionWins },
  { id: "return-10", icon: TrendingUp, name: "수익률 +10%", desc: "전체 수익률 10% 넘기기", goal: 10, value: (s) => s.totalReturn },
  { id: "return-30", icon: Rocket, name: "수익률 +30%", desc: "전체 수익률 30% 넘기기", goal: 30, value: (s) => s.totalReturn },
];

export const badgeOf = (id: string) => BADGES.find((b) => b.id === id);

// 업적 목록에 보일 것: 더는 얻을 수 없는 업적은 이미 얻은 사람에게만
export const shownBadges = (badges: Record<string, number>) => BADGES.filter((b) => !b.retired || badges[b.id]);

// 달성한 배지 id (목록 순서대로) — 랭킹 공개 요약에 싣는다
export const earnedIds = (badges: Record<string, number>) => BADGES.filter((b) => badges[b.id]).map((b) => b.id);

export function badgeStats(l: Ledger, categoryOf: (listingId: string) => Category | undefined, totalReturn: number): BadgeStats {
  const filled = l.orders.filter((o) => o.status === "filled" && !o.delisted);
  const held = new Set(
    Object.entries(l.holdings)
      .filter(([, h]) => h.qty > 0)
      .map(([id]) => categoryOf(id))
      .filter(Boolean)
  );
  return {
    buys: filled.filter((o) => o.side === "buy").length,
    fills: filled.length,
    limitFills: filled.filter((o) => o.type !== "market").length,
    categoriesHeld: held.size,
    ipo: (l.subs ?? []).filter((s) => s.status === "allotted").length,
    dividends: (l.dividends ?? []).length,
    streak: l.checkin?.streak ?? 0,
    days: l.checkin?.days ?? 0,
    predictionWins: (l.predictions ?? []).filter((p) => p.result === "win").length,
    totalReturn,
  };
}

// 이번에 새로 달성한 배지
export function newlyEarned(l: Ledger, s: BadgeStats): string[] {
  return BADGES.filter((b) => !b.retired && !l.badges?.[b.id] && b.value(s) >= b.goal).map((b) => b.id);
}
