import { direction, pct, signed } from "@/app/lib/format";

// 등락 색 클래스 (한국식: 상승=빨강, 하락=파랑, 보합=회색)
export function changeClass(current: number, base: number): string {
  const d = direction(current, base);
  return d === 1
    ? "text-red-600"
    : d === -1
    ? "text-blue-600"
    : "text-muted";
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
