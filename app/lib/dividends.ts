// 흥행 배당 (서버·브라우저 공용, 순수 함수).
// 흥행 공시가 나오면 그때 작품을 갖고 있던 사람에게 1주당 배당금을 준다 → 오래 들고 있을 이유가 생긴다.
//   - 누적 관객 돌파 (영화, 공시 id "aud-<관객 수>")
//   - 박스오피스 1위 등극 (영화·공연, 공시 id "top-<날짜>") — 공연은 관객 수 집계가 없어서 이것만
// 공시 문구(disclosures.ts)와 실제 지급(orders.ts payDividends)이 같은 표를 쓴다.

import type { Disclosure } from "./data";

// 누적 관객 → 1주당 배당금(원). 가치 10만 원 안팎이라 0.1% ~ 5% 수준
const AUDIENCE_DIVIDEND: Record<number, number> = {
  100_000: 100,
  500_000: 300,
  1_000_000: 500,
  2_000_000: 800,
  3_000_000: 1_000,
  5_000_000: 1_500,
  7_000_000: 2_000,
  10_000_000: 3_000,
  15_000_000: 5_000,
};
const TOP_DIVIDEND = 300;

// 공시가 나온 뒤 이 기간 안에 사이트에 들어오면 받는다 (그보다 오래된 배당은 지나간 것으로)
export const DIVIDEND_DAYS = 7;

export function dividendOf(d: Pick<Disclosure, "id">): { perShare: number; reason: string } | undefined {
  const [kind, value] = d.id.split("-");
  if (kind === "aud") {
    const perShare = AUDIENCE_DIVIDEND[Number(value)];
    return perShare ? { perShare, reason: `누적 관객 ${Math.round(Number(value) / 10000).toLocaleString("ko-KR")}만 돌파` } : undefined;
  }
  if (kind === "top") return { perShare: TOP_DIVIDEND, reason: "박스오피스 1위 등극" };
  return undefined;
}

// 공시 본문에 덧붙이는 배당 안내
export function dividendNote(id: string): string {
  const div = dividendOf({ id });
  return div ? ` 이 공시 시점에 지분을 가진 회원은 1주당 ${div.perShare.toLocaleString("ko-KR")}원의 흥행 보너스를 받아요.` : "";
}
