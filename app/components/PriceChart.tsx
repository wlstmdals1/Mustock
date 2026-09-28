"use client";

import { useMarket } from "@/app/lib/market";
import { direction } from "@/app/lib/format";

const UP = "#dc2626";
const DOWN = "#2563eb";
const FLAT = "#71717a";

export function PriceChart({ id }: { id: string }) {
  const { lives } = useMarket();
  const live = lives[id];
  const data = live.history;
  const W = 640;
  const H = 220;
  const pad = 8;

  if (data.length < 2) return <div className="h-[220px]" />;

  const min = Math.min(...data, live.prevClose);
  const max = Math.max(...data, live.prevClose);
  const span = max - min || 1;
  const stepX = (W - pad * 2) / (data.length - 1);
  const y = (v: number) => pad + (H - pad * 2) * (1 - (v - min) / span);
  const x = (i: number) => pad + i * stepX;

  const pts = data.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const last = data[data.length - 1];
  const dir = direction(last, live.prevClose);
  const color = dir === 1 ? UP : dir === -1 ? DOWN : FLAT;
  const baseY = y(live.prevClose);

  // 면적 채우기 경로
  const areaD = `M ${x(0)},${y(data[0])} ${data
    .map((v, i) => `L ${x(i).toFixed(1)},${y(v).toFixed(1)}`)
    .join(" ")} L ${x(data.length - 1)},${H - pad} L ${x(0)},${H - pad} Z`;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full"
      role="img"
      aria-label="주가 차트"
    >
      <defs>
        <linearGradient id={`grad-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.18" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {/* 전일종가 기준선 */}
      <line
        x1={pad}
        y1={baseY}
        x2={W - pad}
        y2={baseY}
        stroke={FLAT}
        strokeWidth={1}
        strokeDasharray="4 4"
        opacity={0.5}
      />
      <path d={areaD} fill={`url(#grad-${id})`} />
      <polyline
        points={pts}
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <circle cx={x(data.length - 1)} cy={y(last)} r={3.5} fill={color} />
    </svg>
  );
}
