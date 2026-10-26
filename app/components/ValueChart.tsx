"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import {
  Area,
  Bar,
  Cell,
  ComposedChart,
  Line,
  ReferenceDot,
  ReferenceLine,
  Tooltip,
  XAxis,
  YAxis,
  type BarShapeProps,
} from "recharts";
import type { Listing } from "@/app/lib/data";
import type { Live } from "@/app/lib/market";
import type { Range } from "@/app/lib/series";
import {
  buildRows,
  CHART_KINDS,
  DEFAULT_INDICATORS,
  defaultUnit,
  isBarKind,
  MA_COLORS,
  MA_PERIODS,
  type ChartKind,
  type Indicators,
  type Row,
  type Unit,
} from "@/app/lib/chart";
import { compactWon, groupDigits } from "@/app/lib/format";

export type { ChartKind } from "@/app/lib/chart";

export const UP = "#ef4444";
export const DOWN = "#3b82f6";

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

// 봉 모양들: 범위 막대(저가~고가) 영역 안에 직접 그린다
function geometry(props: BarShapeProps) {
  const { x, y, width, height, payload } = props;
  const { open, close, high, low } = payload as Ohlc;
  const ratio = high === low ? 0 : height / (high - low);
  const yOf = (v: number) => y + (high - v) * ratio;
  return { x, y, width, height, open, close, cx: x + width / 2, yOf, up: close >= open };
}

// 캔들: 상승 빨강, 하락 파랑 (몸통 채움)
export function Candle(props: BarShapeProps) {
  const g = geometry(props);
  const color = g.up ? UP : DOWN;
  const top = g.yOf(Math.max(g.open, g.close));
  const h = Math.max(1, g.yOf(Math.min(g.open, g.close)) - top);
  return (
    <g>
      <line x1={g.cx} x2={g.cx} y1={g.y} y2={g.y + g.height} stroke={color} strokeWidth={1} />
      <rect x={g.x + g.width * 0.15} y={top} width={g.width * 0.7} height={h} fill={color} rx={1} />
    </g>
  );
}

// 속 빈 캔들: 상승 봉은 테두리만, 하락 봉은 채움
function HollowCandle(props: BarShapeProps) {
  const g = geometry(props);
  const color = g.up ? UP : DOWN;
  const top = g.yOf(Math.max(g.open, g.close));
  const bottom = g.yOf(Math.min(g.open, g.close));
  const h = Math.max(1, bottom - top);
  return (
    <g>
      <line x1={g.cx} x2={g.cx} y1={g.y} y2={top} stroke={color} strokeWidth={1} />
      <line x1={g.cx} x2={g.cx} y1={top + h} y2={g.y + g.height} stroke={color} strokeWidth={1} />
      <rect
        x={g.x + g.width * 0.15}
        y={top}
        width={g.width * 0.7}
        height={h}
        fill={g.up ? "var(--background)" : color}
        stroke={color}
        strokeWidth={1}
        rx={1}
      />
    </g>
  );
}

// OHLC 바: 세로선 = 고가~저가, 왼쪽 눈금 = 시가, 오른쪽 눈금 = 종가
function OhlcBar(props: BarShapeProps) {
  const g = geometry(props);
  const color = g.up ? UP : DOWN;
  const tick = Math.max(2, g.width * 0.35);
  return (
    <g stroke={color} strokeWidth={1.5}>
      <line x1={g.cx} x2={g.cx} y1={g.y} y2={g.y + g.height} />
      <line x1={g.cx - tick} x2={g.cx} y1={g.yOf(g.open)} y2={g.yOf(g.open)} />
      <line x1={g.cx} x2={g.cx + tick} y1={g.yOf(g.close)} y2={g.yOf(g.close)} />
    </g>
  );
}

const SHAPE = { candle: Candle, heikin: Candle, hollow: HollowCandle, ohlc: OhlcBar } as const;

function ChartTooltip({
  active,
  payload,
  bars,
  ind,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: Row }>;
  bars: boolean;
  ind: Indicators;
}) {
  const p = payload?.[0]?.payload;
  if (!active || !p) return null;
  const rows: [string, string, string?][] = bars
    ? [
        ["시가", groupDigits(p.open)],
        ["고가", groupDigits(p.high)],
        ["저가", groupDigits(p.low)],
        ["종가", groupDigits(p.close)],
      ]
    : [["가치", `${groupDigits(p.close)}원`]];
  if (ind.ma)
    for (const n of MA_PERIODS) {
      const v = p[`ma${n}`];
      if (v !== undefined) rows.push([`이동평균 ${n}`, groupDigits(v), MA_COLORS[n]]);
    }
  if (ind.st && (p.stUp ?? p.stDown) !== undefined)
    rows.push([
      p.stUp !== undefined ? "슈퍼트렌드 ▲상승" : "슈퍼트렌드 ▼하락",
      groupDigits((p.stUp ?? p.stDown)!),
      p.stUp !== undefined ? UP : DOWN,
    ]);
  if (ind.bb && p.bbUp !== undefined) rows.push(["볼린저 상·하단", `${groupDigits(p.bbUp)} / ${groupDigits(p.bbLow!)}`]);
  if (p.volume) rows.push(["거래", compactWon(p.volume)]);
  return (
    <div className="rounded-lg border border-foreground/10 bg-background px-3 py-2 text-xs shadow-lg">
      <div className="mb-1 font-semibold">{p.label}</div>
      {rows.map(([k, v, color]) => (
        <div key={k} className="flex justify-between gap-4 tabular-nums">
          <span className="flex items-center gap-1 text-muted">
            {color && <span className="h-0.5 w-2.5 rounded-full" style={{ backgroundColor: color }} />}
            {k}
          </span>
          {v}
        </div>
      ))}
    </div>
  );
}

// 기간 최고·최저 표시
function HiLoLabel({
  viewBox,
  text,
  below,
  anchor,
}: {
  viewBox?: { x?: number; y?: number };
  text: string;
  below: boolean;
  anchor: "start" | "end";
}) {
  const x = viewBox?.x ?? 0;
  const y = viewBox?.y ?? 0;
  return (
    <text
      x={x + (anchor === "start" ? 4 : -4)}
      y={y + (below ? 14 : -6)}
      textAnchor={anchor}
      fontSize={11}
      fontWeight={600}
      fill={below ? DOWN : UP}
    >
      {text}
    </text>
  );
}

// 현재가 꼬리표 (오른쪽 축 안쪽)
function PriceTag({ viewBox, text, color }: { viewBox?: { x?: number; y?: number; width?: number }; text: string; color: string }) {
  const right = (viewBox?.x ?? 0) + (viewBox?.width ?? 0);
  const y = viewBox?.y ?? 0;
  const w = text.length * 6.6 + 10;
  return (
    <g>
      <rect x={right - w} y={y - 9} width={w} height={18} rx={4} fill={color} />
      <text x={right - w / 2} y={y + 4} textAnchor="middle" fontSize={11} fontWeight={700} fill="#fff">
        {text}
      </text>
    </g>
  );
}

const AXIS_W = 60; // 오른쪽 가격 축 너비 (그림 영역 계산용)
const MIN_SPAN = 8; // 최대로 확대했을 때 보이는 봉 수
const ZOOM_STEP = 0.85; // 휠 한 칸에 보이는 봉 수 15% 증감

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

// 확대·축소 상태: 보이는 봉 수(span)와 오른쪽 끝에서 떨어진 봉 수(offset).
// 오른쪽 끝 기준이라 실시간 차트에서 새 봉이 들어와도 화면이 따라간다.
interface View {
  key: string; // 작품·기간·봉 단위가 바뀌면 처음 상태로
  span: number;
  offset: number;
}

// 슈퍼트렌드 추세 전환 신호: 매수 ▲(빨강, 선 아래) / 매도 ▼(파랑, 선 위)
function StSignalDot(props: { cx?: number; cy?: number; payload?: Row }) {
  const { cx, cy, payload } = props;
  if (cx === undefined || cy === undefined || !payload?.stSignal) return <g />;
  const buy = payload.stSignal === "buy";
  const y = buy ? cy + 12 : cy - 12;
  const d = buy
    ? `M${cx},${y - 5} L${cx - 5},${y + 4} L${cx + 5},${y + 4} Z`
    : `M${cx},${y + 5} L${cx - 5},${y - 4} L${cx + 5},${y - 4} Z`;
  return (
    <g>
      <path d={d} fill={buy ? UP : DOWN} />
      <text x={cx} y={buy ? y + 15 : y - 8} textAnchor="middle" fontSize={10} fontWeight={700} fill={buy ? UP : DOWN}>
        {buy ? "매수" : "매도"}
      </text>
    </g>
  );
}

// 작품 가치 흐름 차트: 8가지 모양 + 이동평균·볼린저 밴드·슈퍼트렌드·거래량·최고/최저
// 마우스 휠로 확대·축소, 드래그로 이동, 더블클릭으로 원래대로
export function ValueChart({
  listing,
  live,
  range,
  unit,
  kind = "candle",
  indicators = DEFAULT_INDICATORS,
  height = 320,
  compact = false,
  zoomable = !compact,
}: {
  listing: Listing;
  live: Live;
  range: Range;
  unit?: Unit;
  kind?: ChartKind;
  indicators?: Indicators;
  height?: number;
  compact?: boolean; // 멀티 차트용: 축·지표 숨김
  zoomable?: boolean;
}) {
  const gid = useId().replace(/:/g, "");
  const u = unit ?? defaultUnit(range);
  const { rows: all, initialSpan } = useMemo(
    () => buildRows(listing, live, range, u, kind),
    [listing, live, range, u, kind]
  );
  const ind: Indicators = compact
    ? { ma: false, bb: false, volume: false, hilo: false, st: false }
    : indicators;
  const intraday = range === "live";
  const bars = isBarKind(kind);
  const showVolume = ind.volume && !intraday;

  // ── 확대·축소 ──
  const viewKey = `${listing.id}|${range}|${u}`;
  const [view, setView] = useState<View | null>(null);
  const total = all.length;
  const minSpan = Math.min(total, MIN_SPAN);
  const cur = view?.key === viewKey ? view : { key: viewKey, span: initialSpan, offset: 0 };
  const span = clamp(cur.span, minSpan, total);
  const offset = clamp(cur.offset, 0, total - span);
  const first = total - offset - span;
  const rows = all.slice(first, first + span);
  const zoomed = span !== initialSpan || offset !== 0;

  const box = useRef<HTMLDivElement>(null);
  const metrics = useRef({ total, span, offset, minSpan, viewKey });
  useEffect(() => {
    metrics.current = { total, span, offset, minSpan, viewKey };
  });

  // 보이는 봉 수를 바꾸되, 화면의 f 위치(0=왼쪽, 1=오른쪽)에 있던 봉은 그 자리에 둔다
  const zoomAt = useCallback((nextSpan: number, f: number): boolean => {
    const m = metrics.current;
    const next = clamp(Math.round(nextSpan), m.minSpan, m.total);
    if (next === m.span) return false;
    const start = m.total - m.offset - m.span;
    const anchor = start + f * m.span;
    const nStart = clamp(Math.round(anchor - f * next), 0, m.total - next);
    setView({ key: m.viewKey, span: next, offset: m.total - nStart - next });
    return true;
  }, []);

  // 한 단계 확대(-1)·축소(+1): 휠과 같은 비율, 최소 1봉씩
  const zoomStep = useCallback(
    (dir: 1 | -1, f: number): boolean => {
      const s = metrics.current.span;
      let next = Math.round(dir < 0 ? s * ZOOM_STEP : s / ZOOM_STEP);
      if (next === s) next += dir;
      return zoomAt(next, f);
    },
    [zoomAt]
  );

  // React 의 onWheel 은 passive 라 기본 스크롤을 막을 수 없어 직접 등록한다
  useEffect(() => {
    const el = box.current;
    if (!el || !zoomable) return;
    const onWheel = (e: WheelEvent) => {
      if (e.deltaY === 0) return;
      const rect = el.getBoundingClientRect();
      const f = clamp((e.clientX - rect.left) / Math.max(1, rect.width - AXIS_W), 0, 1);
      // 더 확대·축소할 수 없으면 페이지가 그대로 스크롤되게 둔다
      if (zoomStep(e.deltaY < 0 ? -1 : 1, f)) e.preventDefault();
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomable, zoomStep]);

  // 드래그로 이동: 오른쪽으로 끌면 과거 쪽이 보인다
  const drag = useRef<{ x: number; offset: number } | null>(null);
  const canPan = zoomable && span < total;
  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (!canPan || e.button !== 0) return;
    drag.current = { x: e.clientX, offset };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || !box.current) return;
    const plotW = Math.max(1, box.current.getBoundingClientRect().width - AXIS_W);
    const moved = Math.round(((e.clientX - d.x) / plotW) * span);
    const next = clamp(d.offset + moved, 0, total - span);
    if (next !== offset) setView({ key: viewKey, span, offset: next });
  }
  function onPointerUp() {
    drag.current = null;
  }

  // 기준가: 실시간은 어제 마감, 일별은 보이는 첫 봉의 시가
  const base = intraday ? live.prevClose : rows[0]?.open ?? live.prevClose;
  const color = live.price >= base ? UP : DOWN;

  // 봉 차트는 고가·저가, 선 차트는 그려진 선(종가)을 기준으로 축 범위와 최고·최저를 잡는다
  const hiOf = (r: Row) => (bars ? r.high : r.close);
  const loOf = (r: Row) => (bars ? r.low : r.close);

  const extra = [
    ...(intraday || kind === "baseline" ? [base] : []),
    ...(ind.bb ? rows.flatMap((r) => (r.bbUp !== undefined ? [r.bbUp, r.bbLow!] : [])) : []),
    ...(ind.ma ? rows.flatMap((r) => MA_PERIODS.map((n) => r[`ma${n}`]).filter((v): v is number => v !== undefined)) : []),
    ...(ind.st ? rows.flatMap((r) => [r.stUp, r.stDown].filter((v): v is number => v !== undefined)) : []),
  ];
  const lo = Math.min(...rows.map(loOf), ...extra);
  const hi = Math.max(...rows.map(hiOf), ...extra);
  const ticks = niceTicks(lo, hi);
  const domain: [number, number] = [ticks[0], ticks[ticks.length - 1]];
  const maxVol = Math.max(1, ...rows.map((d) => d.volume));
  // 베이스라인: 기준가 위치(0~1)에서 색이 바뀌는 그라데이션
  const split = Math.min(1, Math.max(0, (domain[1] - base) / (domain[1] - domain[0] || 1)));

  const hiIdx = rows.reduce((m, r, i) => (hiOf(r) > hiOf(rows[m]) ? i : m), 0);
  const loIdx = rows.reduce((m, r, i) => (loOf(r) < loOf(rows[m]) ? i : m), 0);
  const anchorOf = (i: number) => (i > rows.length * 0.65 ? "end" : "start");

  return (
    <div
      ref={box}
      className={`relative select-none ${canPan ? "cursor-grab active:cursor-grabbing" : ""}`}
      style={{ touchAction: "pan-y" }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onDoubleClick={() => zoomable && setView(null)}
    >
      {zoomable && rows.length > 0 && (
        <div
          className="absolute left-1 top-0 z-10 flex items-center gap-1 text-xs"
          onPointerDown={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
        >
          <ZoomButton label="축소" onClick={() => zoomStep(1, 1)} disabled={span >= total}>
            <Minus className="h-3.5 w-3.5" />
          </ZoomButton>
          <ZoomButton label="확대" onClick={() => zoomStep(-1, 1)} disabled={span <= minSpan}>
            <Plus className="h-3.5 w-3.5" />
          </ZoomButton>
          {zoomed && (
            <ZoomButton label="원래대로" onClick={() => setView(null)}>
              <RotateCcw className="h-3.5 w-3.5" />
            </ZoomButton>
          )}
          <span className="ml-1 rounded bg-background/70 px-1 tabular-nums text-muted">
            {span}/{total}봉
          </span>
        </div>
      )}
      <ComposedChart
      responsive
      style={{ width: "100%", height }}
      data={rows}
      margin={{ top: 18, right: 0, bottom: 0, left: 0 }}
    >
      <defs>
        <linearGradient id={`fill-${gid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.22} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
        <linearGradient id={`base-fill-${gid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={UP} stopOpacity={0.25} />
          <stop offset={split} stopColor={UP} stopOpacity={0.04} />
          <stop offset={split} stopColor={DOWN} stopOpacity={0.04} />
          <stop offset="100%" stopColor={DOWN} stopOpacity={0.25} />
        </linearGradient>
        <linearGradient id={`base-line-${gid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset={split} stopColor={UP} />
          <stop offset={split} stopColor={DOWN} />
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
        domain={domain}
        ticks={ticks}
        hide={compact}
        tick={{ fontSize: 11, fill: "var(--muted)" }}
        tickFormatter={(v: number) => groupDigits(v)}
        tickLine={false}
        axisLine={false}
        width={60}
      />
      {/* 거래량은 아래쪽 1/4 만 쓰도록 축 범위를 4배로 */}
      <YAxis yAxisId="vol" hide domain={[0, maxVol * 4]} />
      {!compact && (
        <Tooltip
          content={<ChartTooltip bars={bars} ind={ind} />}
          cursor={{ stroke: "var(--muted)", strokeDasharray: "3 3" }}
        />
      )}

      {(intraday || kind === "baseline") && (
        <ReferenceLine yAxisId="price" y={base} stroke="var(--muted)" strokeDasharray="4 4" strokeOpacity={0.6} />
      )}

      {showVolume && (
        <Bar yAxisId="vol" dataKey="volume" isAnimationActive={false} maxBarSize={14}>
          {rows.map((r, i) => (
            <Cell key={i} fill={r.up ? UP : DOWN} fillOpacity={0.28} />
          ))}
        </Bar>
      )}

      {ind.bb && (
        <>
          <Area yAxisId="price" dataKey="bbBand" stroke="none" fill="var(--muted)" fillOpacity={0.1} isAnimationActive={false} activeDot={false} />
          <Line yAxisId="price" dataKey="bbUp" stroke="var(--muted)" strokeWidth={1} strokeDasharray="3 3" dot={false} activeDot={false} isAnimationActive={false} />
          <Line yAxisId="price" dataKey="bbLow" stroke="var(--muted)" strokeWidth={1} strokeDasharray="3 3" dot={false} activeDot={false} isAnimationActive={false} />
        </>
      )}

      {bars ? (
        <Bar
          yAxisId="price"
          dataKey={(d: Row) => [d.low, d.high]}
          shape={SHAPE[kind as keyof typeof SHAPE]}
          maxBarSize={16}
          isAnimationActive={false}
        />
      ) : kind === "area" ? (
        <Area yAxisId="price" type="monotone" dataKey="close" stroke={color} strokeWidth={2} fill={`url(#fill-${gid})`} dot={false} activeDot={{ r: 4 }} isAnimationActive={false} />
      ) : kind === "baseline" ? (
        <Area
          yAxisId="price"
          type="monotone"
          dataKey="close"
          baseValue={base}
          stroke={`url(#base-line-${gid})`}
          strokeWidth={2}
          fill={`url(#base-fill-${gid})`}
          dot={false}
          activeDot={{ r: 4 }}
          isAnimationActive={false}
        />
      ) : (
        <Line
          yAxisId="price"
          type={kind === "step" ? "stepAfter" : "monotone"}
          dataKey="close"
          stroke={color}
          strokeWidth={2}
          dot={false}
          activeDot={{ r: 4 }}
          isAnimationActive={false}
        />
      )}

      {ind.ma &&
        MA_PERIODS.map((n) => (
          <Line
            key={n}
            yAxisId="price"
            dataKey={`ma${n}`}
            stroke={MA_COLORS[n]}
            strokeWidth={1.25}
            dot={false}
            activeDot={false}
            isAnimationActive={false}
            connectNulls
          />
        ))}

      {ind.st && (
        <>
          <Line yAxisId="price" dataKey="stUp" stroke={UP} strokeWidth={2} dot={StSignalDot} activeDot={false} isAnimationActive={false} />
          <Line yAxisId="price" dataKey="stDown" stroke={DOWN} strokeWidth={2} dot={StSignalDot} activeDot={false} isAnimationActive={false} />
        </>
      )}

      {ind.hilo && rows.length > 1 && (
        <>
          <ReferenceDot
            yAxisId="price"
            x={rows[hiIdx].label}
            y={hiOf(rows[hiIdx])}
            r={2.5}
            fill={UP}
            stroke="none"
            label={<HiLoLabel text={`최고 ${groupDigits(hiOf(rows[hiIdx]))}`} below={false} anchor={anchorOf(hiIdx)} />}
          />
          <ReferenceDot
            yAxisId="price"
            x={rows[loIdx].label}
            y={loOf(rows[loIdx])}
            r={2.5}
            fill={DOWN}
            stroke="none"
            label={<HiLoLabel text={`최저 ${groupDigits(loOf(rows[loIdx]))}`} below anchor={anchorOf(loIdx)} />}
          />
        </>
      )}

      {!compact && (
        <ReferenceLine
          yAxisId="price"
          y={live.price}
          stroke={color}
          strokeOpacity={0.5}
          strokeDasharray="2 3"
          label={<PriceTag text={groupDigits(live.price)} color={color} />}
        />
      )}
    </ComposedChart>
    </div>
  );
}

function ZoomButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className="flex h-6 w-6 items-center justify-center rounded-md border border-foreground/10 bg-background/80 text-muted hover:text-foreground disabled:opacity-30"
    >
      {children}
    </button>
  );
}

export function kindLabel(k: ChartKind): string {
  return CHART_KINDS.find((c) => c.key === k)?.label ?? k;
}
