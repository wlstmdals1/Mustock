"use client";

import { useId, useMemo } from "react";
import {
  Area,
  Bar,
  ComposedChart,
  ReferenceLine,
  Tooltip,
  XAxis,
  YAxis,
  type BarShapeProps,
} from "recharts";
import type { Listing } from "@/app/lib/data";
import type { Live } from "@/app/lib/market";
import { seriesFor, type Point, type Range } from "@/app/lib/series";
import { compactWon, groupDigits } from "@/app/lib/format";

export const UP = "#ef4444";
export const DOWN = "#3b82f6";

export type ChartKind = "line" | "candle";

// Y축 눈금을 1·2·2.5·5 단위의 보기 좋은 값으로 (예: 110,000 / 115,000 / 120,000)
export function niceTicks(lo: number, hi: number, count = 4): number[] {
  const raw = Math.max((hi - lo) / count, hi * 0.005, 1);
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  const out: number[] = [];
  for (let v = Math.floor(lo / step) * step; v < hi + step; v += step) out.push(v);
  return out;
}

interface Ohlc {
  open: number;
  high: number;
  low: number;
  close: number;
}

// 캔들 하나: 범위 막대(저가~고가) 영역 안에 꼬리와 몸통을 직접 그린다
export function Candle(props: BarShapeProps) {
  const { x, y, width, height, payload } = props;
  const { open, close, high, low } = payload as Ohlc;
  const color = close >= open ? UP : DOWN;
  const ratio = high === low ? 0 : height / (high - low);
  const yOf = (v: number) => y + (high - v) * ratio;
  const bodyTop = yOf(Math.max(open, close));
  const bodyH = Math.max(1, Math.abs(open - close) * ratio);
  const cx = x + width / 2;
  return (
    <g>
      <line x1={cx} x2={cx} y1={y} y2={y + height} stroke={color} strokeWidth={1} />
      <rect x={x + width * 0.15} y={bodyTop} width={width * 0.7} height={bodyH} fill={color} rx={1} />
    </g>
  );
}

function ChartTooltip({
  active,
  payload,
  kind,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: Point }>;
  kind: ChartKind;
}) {
  const p = payload?.[0]?.payload;
  if (!active || !p) return null;
  const rows: [string, string][] =
    kind === "candle"
      ? [
          ["시가", groupDigits(p.open)],
          ["고가", groupDigits(p.high)],
          ["저가", groupDigits(p.low)],
          ["종가", groupDigits(p.close)],
        ]
      : [["가치", `${groupDigits(p.close)}원`]];
  if (p.volume) rows.push(["거래", compactWon(p.volume)]);
  return (
    <div className="rounded-lg border border-foreground/10 bg-background px-3 py-2 text-xs shadow-lg">
      <div className="mb-1 font-semibold">{p.label}</div>
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-4 tabular-nums">
          <span className="text-muted">{k}</span>
          {v}
        </div>
      ))}
    </div>
  );
}

// 작품 가치 흐름 차트: 실시간(틱) 또는 일별(라인/캔들) + 거래대금 막대
export function ValueChart({
  listing,
  live,
  range,
  kind = "line",
  height = 320,
  compact = false,
}: {
  listing: Listing;
  live: Live;
  range: Range;
  kind?: ChartKind;
  height?: number;
  compact?: boolean; // 멀티 차트용: 축 라벨·거래대금 숨김
}) {
  const gid = useId().replace(/:/g, "");
  const data = useMemo(() => seriesFor(listing, live, range), [listing, live, range]);
  const intraday = range === "live";
  const asCandle = kind === "candle" && !intraday;
  const showVolume = !compact && !intraday;

  // 실시간은 어제 마감, 일별은 기간 첫날 대비로 색을 정한다
  const base = intraday ? live.prevClose : data[0]?.open ?? live.prevClose;
  const color = live.price >= base ? UP : DOWN;

  const lo = Math.min(...data.map((d) => d.low), ...(intraday ? [live.prevClose] : []));
  const hi = Math.max(...data.map((d) => d.high), ...(intraday ? [live.prevClose] : []));
  const ticks = niceTicks(lo, hi);
  const maxVol = Math.max(1, ...data.map((d) => d.volume));

  return (
    <ComposedChart
      responsive
      style={{ width: "100%", height }}
      data={data}
      margin={{ top: 8, right: 0, bottom: 0, left: 0 }}
    >
      <defs>
        <linearGradient id={`fill-${gid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.2} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      <XAxis
        dataKey="label"
        hide={compact}
        tick={{ fontSize: 11, fill: "var(--muted)" }}
        tickLine={false}
        axisLine={false}
        minTickGap={48}
      />
      <YAxis
        yAxisId="price"
        orientation="right"
        domain={[ticks[0], ticks[ticks.length - 1]]}
        ticks={ticks}
        hide={compact}
        tick={{ fontSize: 11, fill: "var(--muted)" }}
        tickFormatter={(v: number) => groupDigits(v)}
        tickLine={false}
        axisLine={false}
        width={60}
      />
      {/* 거래대금은 아래쪽 1/4 만 쓰도록 축 범위를 4배로 */}
      <YAxis yAxisId="vol" hide domain={[0, maxVol * 4]} />
      {!compact && (
        <Tooltip
          content={<ChartTooltip kind={asCandle ? "candle" : "line"} />}
          cursor={{ stroke: "var(--muted)", strokeDasharray: "3 3" }}
        />
      )}
      {intraday && (
        <ReferenceLine
          yAxisId="price"
          y={live.prevClose}
          stroke="var(--muted)"
          strokeDasharray="4 4"
          strokeOpacity={0.6}
        />
      )}
      {showVolume && (
        <Bar yAxisId="vol" dataKey="volume" isAnimationActive={false} fill="var(--muted)" fillOpacity={0.25} />
      )}
      {asCandle ? (
        <Bar
          yAxisId="price"
          dataKey={(d: Point) => [d.low, d.high]}
          shape={Candle}
          isAnimationActive={false}
        />
      ) : (
        <Area
          yAxisId="price"
          type="monotone"
          dataKey="close"
          stroke={color}
          strokeWidth={2}
          fill={`url(#fill-${gid})`}
          dot={false}
          activeDot={{ r: 4 }}
          isAnimationActive={false}
        />
      )}
    </ComposedChart>
  );
}
