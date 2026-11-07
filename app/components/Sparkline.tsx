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
  // 어제 마감(base)을 점선으로: 선이 점선 위면 빨강, 아래면 파랑 (색과 위치가 같은 것을 말하게).
  // 범위는 base 쪽으로 오늘 움직인 폭만큼까지만 넓힌다 — 끝까지 넣으면 많이 오른 작품은 선이 납작해졌다. 그보다 멀면 점선 없이
  const dMin = Math.min(...data);
  const dMax = Math.max(...data);
  const pad = dMax - dMin || dMax * 0.01;
  const min = Math.min(dMin, Math.max(base, dMin - pad));
  const max = Math.max(dMax, Math.min(base, dMax + pad));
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
      {base >= min && base <= max && <line x1={0} x2={width} y1={height - ((base - min) / span) * height} y2={height - ((base - min) / span) * height} stroke={FLAT} strokeWidth={1} strokeDasharray="2 3" strokeOpacity={0.6} />}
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
