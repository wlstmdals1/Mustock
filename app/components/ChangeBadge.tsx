import { direction, pct, signed } from "@/app/lib/format";

// 등락 색 클래스 (한국식: 상승=빨강, 하락=파랑, 보합=회색). 색은 globals.css 의 --up·--down (테마마다 대비를 맞춘 값)
export function changeClass(current: number, base: number): string {
  return signClass(direction(current, base));
}

// 부호로 고르는 등락 색: 수익률·손익처럼 이미 차이를 계산한 값 (0 은 보합).
// 0.00% 로 반올림돼 보이는 아주 작은 값도 보합 — 화면의 '+0.00%'가 빨갛게 칠해지지 않게
export function signClass(v: number): string {
  return v >= 0.005 ? "text-up" : v <= -0.005 ? "text-down" : "text-muted";
}

export function arrow(current: number, base: number): string {
  const d = direction(current, base);
  return d === 1 ? "▲" : d === -1 ? "▼" : "―";
}

export function ChangeBadge({
  current,
  base,
  showAbs = false,
}: {
  current: number;
  base: number;
  showAbs?: boolean;
}) {
  const diff = current - base;
  const rate = base ? (diff / base) * 100 : 0;
  return (
    <span className={`tabular-nums font-medium ${changeClass(current, base)}`}>
      {arrow(current, base)} {showAbs ? `${signed(diff)} ` : ""}
      {pct(rate)}
    </span>
  );
}
