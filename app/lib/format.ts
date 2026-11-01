// 통화·퍼센트 포맷 유틸. 서버/클라이언트 하이드레이션 일치를 위해
// 로케일 API 대신 수동 천단위 구분자를 사용한다.

export function groupDigits(n: number): string {
  const r = Math.round(n);
  const neg = r < 0;
  const s = Math.abs(r)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${neg ? "-" : ""}${s}`;
}

export function won(n: number): string {
  return `${groupDigits(n)}원`;
}

export function pct(n: number): string {
  const sign = n > 0 ? "+" : "";
  return `${sign}${n.toFixed(2)}%`;
}

export function signed(n: number): string {
  const sign = n > 0 ? "+" : "";
  return `${sign}${groupDigits(n)}`;
}

// 등락 방향: 1 상승 / -1 하락 / 0 보합 (한국식: 상승=빨강, 하락=파랑)
export function direction(current: number, base: number): 1 | -1 | 0 {
  if (current > base) return 1;
  if (current < base) return -1;
  return 0;
}

// 큰 금액을 짧게: 12.3억 / 4,560만 / 9,800원
export function compactWon(n: number): string {
  if (n >= 1e8) return `${(n / 1e8).toFixed(n >= 1e10 ? 0 : 1)}억`;
  if (n >= 1e4) return `${groupDigits(n / 1e4)}만`;
  return won(n);
}

// 관객 수: 1,191만 명 / 4,900명
export function people(n: number): string {
  return n >= 1e4 ? `${groupDigits(n / 1e4)}만 명` : `${groupDigits(n)}명`;
}

// 날짜 표시는 한국 날짜로 (거래일·출석이 한국 시간이라, 해외에서 봐도 같은 날짜가 보이게)
export const KST: Intl.DateTimeFormatOptions = { timeZone: "Asia/Seoul" };
