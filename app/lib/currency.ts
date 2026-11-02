// 원 금액 포맷터 모음 (호가·시세 표·내 투자 창이 같은 모양으로 쓰도록)

import { compactWon, groupDigits, won } from "./format";

export interface Money {
  num: (krw: number) => string; // 단위 없는 숫자 (호가·시세 표)
  amount: (krw: number) => string; // 단위 포함 (120,000원)
  signed: (krw: number) => string; // 부호 + 단위 (+1,200원)
  compact: (krw: number) => string; // 큰 금액 줄여 쓰기 (2.1억원)
}

const KRW: Money = {
  num: groupDigits,
  amount: won,
  signed: (n) => `${n > 0 ? "+" : ""}${groupDigits(n)}원`,
  compact: (n) => (n >= 1e4 ? `${compactWon(n)}원` : won(n)),
};

export const useMoney = (): Money => KRW;
