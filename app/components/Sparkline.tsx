import { direction } from "@/app/lib/format";

const UP = "#dc2626"; // 상승 빨강
const DOWN = "#2563eb"; // 하락 파랑
const FLAT = "#71717a";

export function Sparkline({
  data,
  base,
  width = 96,
  height = 28,
}: {
  data: number[];
  base: number;
  width?: number;
  height?: number;
}) {
  if (data.length < 2) return <svg width={width} height={height} />;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = max - min || 1;
  const stepX = width / (data.length - 1);
  const pts = data
    .map((v, i) => {
      const x = i * stepX;
      const y = height - ((v - min) / span) * height;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  const last = data[data.length - 1];
  const dir = direction(last, base);
  const color = dir === 1 ? UP : dir === -1 ? DOWN : FLAT;
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden>
      <polyline
        points={pts}
        fill="none"
        stroke={color}
        strokeWidth={1.5}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}
