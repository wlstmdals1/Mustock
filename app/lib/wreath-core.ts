// 응원 화환의 값·순위·돈 계산 (Firebase 없이 — 테스트할 수 있게). 저장·불러오기는 wreaths.ts
import type { Ledger } from "./orders.ts";

export type WreathTier = "small" | "flower" | "gold";
export const WREATH_TIERS: WreathTier[] = ["small", "flower", "gold"];
export const WREATH: Record<WreathTier, { name: string; price: number; petal: string; center: string }> = {
  small: { name: "작은 화환", price: 100_000, petal: "#e5e7eb", center: "#9ca3af" },
  flower: { name: "꽃 화환", price: 300_000, petal: "#f9a8d4", center: "#be185d" },
  gold: { name: "금빛 화환", price: 500_000, petal: "#fbbf24", center: "#b45309" },
};
export const WREATH_DAYS = 7; // 작품 화면에 놓이는 날
export const RIBBON_MAX = 20; // 리본 문구 글자 수
export const RIBBON_PRESETS = ["흥행 대박 기원", "막공까지 달려요", "응원합니다", "N회차 관람 중"];
const SENT_MAX = 30; // 내 계좌에 남기는 보낸 화환 수

export interface SentWreath {
  listingId: string;
  tier: WreathTier;
  at: number;
  title?: string;
  poster?: string;
}

// 쓸 수 있는 돈: 투자로 번 돈만 (총자산이 원금을 넘은 만큼, 그리고 지금 가진 현금 안에서). 시작금·보상은 건드리지 않는다
export function spendable(total: number, principal: number, cash: number): number {
  return Math.max(0, Math.min(cash, total - principal));
}

// 화환 값만큼 현금을 빼고 '응원에 쓴 돈'(spent)에 더한다. 쓴 돈은 수익률 계산 때 번 돈으로 친다 (market.tsx usePortfolioTotals)
export function spendOnWreath(
  l: Ledger,
  w: { listingId: string; tier: WreathTier; title?: string; poster?: string },
  canSpend: number,
  now = Date.now()
): { ok: true; ledger: Ledger } | { ok: false; error: string } {
  const price = WREATH[w.tier].price;
  if (price > canSpend) return { ok: false, error: "투자로 번 돈이 모자라요. 수익이 나면 보낼 수 있어요." };
  const sent: SentWreath = { listingId: w.listingId, tier: w.tier, at: now, ...(w.title && { title: w.title }), ...(w.poster && { poster: w.poster }) };
  return { ok: true, ledger: { ...l, cash: l.cash - price, spent: (l.spent ?? 0) + price, wreaths: [sent, ...(l.wreaths ?? [])].slice(0, SENT_MAX) } };
}

export interface WreathRank {
  listingId: string;
  count: number;
  amount: number; // 받은 화환 값 합계
  tiers: WreathTier[]; // 받은 화환 종류, 비싼 것부터 (그림으로 세워 둘 때)
  ribbon?: string; // 가장 많이 쓴 리본 문구 (같으면 먼저 나온 것)
}

// 화환 순위: 받은 화환 값이 큰 작품부터 (같으면 개수)
export function rankWreaths(list: { listingId: string; tier: WreathTier; text?: string }[]): WreathRank[] {
  const by = new Map<string, WreathRank & { texts: Map<string, number> }>();
  for (const w of list) {
    const r = by.get(w.listingId) ?? { listingId: w.listingId, count: 0, amount: 0, tiers: [] as WreathTier[], texts: new Map<string, number>() };
    r.count++;
    r.amount += WREATH[w.tier].price;
    r.tiers.push(w.tier);
    if (w.text) r.texts.set(w.text, (r.texts.get(w.text) ?? 0) + 1);
    by.set(w.listingId, r);
  }
  return [...by.values()]
    .map(({ texts, ...r }) => {
      let ribbon: string | undefined;
      for (const [t, n] of texts) if (!ribbon || n > texts.get(ribbon)!) ribbon = t;
      return { ...r, tiers: r.tiers.sort((a, b) => WREATH[b].price - WREATH[a].price), ...(ribbon && { ribbon }) };
    })
    .sort((a, b) => b.amount - a.amount || b.count - a.count);
}
