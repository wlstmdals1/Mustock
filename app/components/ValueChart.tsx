"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import {
  Area,
  Bar,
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
  buildIntervalRows,
  buildRows,
  CHART_KINDS,
  DEFAULT_INDICATORS,
  defaultUnit,
  isBarKind,
  MA_COLORS,
  MA_PERIODS,
  minutesOf,
  type ChartKind,
  type Indicators,
  type Interval,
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
  volume?: number;
}

// 봉 모양들: 범위 막대(저가~고가) 영역 안에 직접 그린다
function geometry(props: BarShapeProps) {
  const { x, y, width, height, payload } = props;
  const { open, close, high, low } = payload as Ohlc;
  const ratio = high === low ? 0 : height / (high - low);
  const yOf = (v: number) => y + (high - v) * ratio;
  return { x, y, width, height, open, close, cx: x + width / 2, yOf, up: close >= open };
}

// 거래가 없던 봉: 가격이 그대로라 몸통 대신 가로선 하나
function isIdle(props: BarShapeProps): boolean {
  const { volume, high, low } = props.payload as Ohlc;
  return volume === 0 && high === low;
}

function IdleBar(props: BarShapeProps) {
  const g = geometry(props);
  return <line x1={g.x} x2={g.x + g.width} y1={g.y} y2={g.y} stroke="var(--muted)" strokeWidth={1.25} />;
}

// 캔들: 상승 빨강, 하락 파랑 (몸통 채움)
export function Candle(props: BarShapeProps) {
  if (isIdle(props)) return <IdleBar {...props} />;
  const g = geometry(props);
  const color = g.up ? UP : DOWN;
  const top = g.yOf(Math.max(g.open, g.close));
  const h = Math.max(1, g.yOf(Math.min(g.open, g.close)) - top);
  return (
    <g>
      <line x1={g.cx} x2={g.cx} y1={g.y} y2={g.y + g.height} stroke={color} strokeWidth={1} />
      <rect x={g.x + g.width * 0.1} y={top} width={g.width * 0.8} height={h} fill={color} rx={0.5} />
    </g>
  );
}

// 속 빈 캔들: 상승 봉은 테두리만, 하락 봉은 채움
function HollowCandle(props: BarShapeProps) {
  if (isIdle(props)) return <IdleBar {...props} />;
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
        x={g.x + g.width * 0.1}
        y={top}
        width={g.width * 0.8}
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
  if (isIdle(props)) return <IdleBar {...props} />;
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

// 거래대금 막대: 봉 색(상승 빨강·하락 파랑)을 그 봉의 값에서 바로 (봉마다 Cell 을 따로 두지 않아 4초마다 다시 그릴 때 가볍다)
function VolumeBar(props: BarShapeProps) {
  const { x, y, width, height, payload } = props;
  if (!(height > 0)) return <g />;
  return <rect x={x} y={y} width={width} height={height} fill={(payload as Row).up ? UP : DOWN} fillOpacity={0.28} />;
}

const AXIS_W = 60; // 오른쪽 가격 축 너비 (그림 영역 계산·현재가 꼬리표)

// 차트 위 정보 줄 (토스증권처럼): 떠 있는 상자로 봉을 가리지 않도록 차트 밖에 표시한다.
// 마우스가 가리키는 봉, 없으면 가장 최근 봉의 값을 보여준다.
function InfoBar({
  p,
  prev,
  bars,
  ind,
  hovering,
}: {
  p: Row;
  prev?: Row;
  bars: boolean;
  ind: Indicators;
  hovering: boolean;
}) {
  const change = prev ? ((p.close - prev.close) / prev.close) * 100 : undefined;
  const tone = change === undefined || change === 0 ? "text-muted" : change > 0 ? "text-red-600" : "text-blue-600";
  const item = (k: string, v: string, color?: string) => (
    <span key={k} className="flex items-center gap-1 whitespace-nowrap">
      {color && <span className="h-0.5 w-2.5 rounded-full" style={{ backgroundColor: color }} />}
      <span className="text-muted">{k}</span>
      <span className="font-medium tabular-nums">{v}</span>
    </span>
  );
  // 가리키는 봉이 바뀌어도 항목 수가 같도록 값이 없으면 "-" (줄 수가 바뀌면 차트 높이가 출렁인다)
  const extras: React.ReactNode[] = [];
  if (ind.ma)
    for (const n of MA_PERIODS) {
      const v = p[`ma${n}`];
      extras.push(item(`${n}`, v !== undefined ? groupDigits(v) : "-", MA_COLORS[n]));
    }
  const st = p.stUp ?? p.stDown;
  if (ind.st && st !== undefined)
    extras.push(item(p.stUp !== undefined ? "ST▲" : "ST▼", groupDigits(st), p.stUp !== undefined ? UP : DOWN));
  if (ind.bb && p.bbUp !== undefined) extras.push(item("BB", `${groupDigits(p.bbLow!)}~${groupDigits(p.bbUp)}`));
  if (ind.volume) extras.push(item("거래", p.volume ? compactWon(p.volume) : "-"));

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-0.5 text-xs" aria-live="off">
      <span className={`whitespace-nowrap font-semibold ${hovering ? "" : "text-muted"}`}>
        {hovering ? p.label : `${p.label} · 최근`}
      </span>
      {bars ? (
        <>
          {item("시", groupDigits(p.open))}
          {item("고", groupDigits(p.high))}
          {item("저", groupDigits(p.low))}
          {item("종", groupDigits(p.close))}
        </>
      ) : (
        item("가치", `${groupDigits(p.close)}원`)
      )}
      <span className={`whitespace-nowrap font-medium tabular-nums ${tone}`}>
        {change === undefined ? "-" : `${change > 0 ? "+" : ""}${change.toFixed(2)}%`}
      </span>
      {extras}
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

// 현재가 꼬리표: 봉을 가리지 않도록 그림 영역 밖, 오른쪽 가격 축 위에 붙인다
function PriceTag({ viewBox, text, color }: { viewBox?: { x?: number; y?: number; width?: number }; text: string; color: string }) {
  const right = (viewBox?.x ?? 0) + (viewBox?.width ?? 0);
  const y = viewBox?.y ?? 0;
  const w = AXIS_W - 4;
  return (
    <g>
      <rect x={right + 2} y={y - 9} width={w} height={18} rx={4} fill={color} />
      <text x={right + 2 + w / 2} y={y + 4} textAnchor="middle" fontSize={11} fontWeight={700} fill="#fff">
        {text}
      </text>
    </g>
  );
}

const MIN_SPAN = 8; // 최대로 확대했을 때 보이는 봉 수
const ZOOM_STEP = 0.85; // 휠 한 칸에 보이는 봉 수 15% 증감

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

// Recharts 는 축·시리즈 설정이 새 객체·새 함수면 바뀐 것으로 보고 축·좌표를 처음부터 다시 계산한다
// (4초마다 시세가 바뀔 때 차트 계산이 약 30% 늘었다) → 바뀌지 않는 설정은 여기 한 번만 만들고,
// 값으로 바뀌는 배열(축 범위·눈금)은 내용이 같으면 같은 배열을 쓴다 (useSame)
const MARGIN = { top: 18, right: 0, bottom: 0, left: 0 };
const AXIS_TICK = { fontSize: 11, fill: "var(--muted)" };
const TOOLTIP_CURSOR = { stroke: "var(--muted)", strokeDasharray: "3 3" };
const ACTIVE_DOT = { r: 4 };
const noTooltip = () => null;
const priceTick = (v: number) => groupDigits(v);
const lowHigh = (d: Row) => [d.low, d.high];
function useSame<T>(value: T[]): T[] {
  const key = JSON.stringify(value);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- 내용(key)이 같으면 처음 배열을 그대로
  return useMemo(() => value, [key]);
}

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
  interval,
  kind = "candle",
  indicators = DEFAULT_INDICATORS,
  height = 320,
  compact = false,
  zoomable = !compact,
  fill = false,
}: {
  listing: Listing;
  live: Live;
  range: Range;
  unit?: Unit;
  interval?: Interval; // 주면 range·unit 대신 봉 간격(N분봉·일·주·월·연봉)으로 그린다
  kind?: ChartKind;
  indicators?: Indicators;
  height?: number;
  compact?: boolean; // 멀티 차트용: 축·지표 숨김
  zoomable?: boolean;
  fill?: boolean; // 부모 높이를 다 채움: 위 정보 줄을 뺀 나머지 높이를 재서 차트가 쓴다 (height 는 첫 렌더 값)
}) {
  const gid = useId().replace(/:/g, "");
  const u = unit ?? defaultUnit(range);
  const { rows: all, initialSpan } = useMemo(
    () => (interval ? buildIntervalRows(listing, live, interval, kind) : buildRows(listing, live, range, u, kind)),
    [listing, live, range, u, interval, kind]
  );
  const ind: Indicators = compact
    ? { ma: false, bb: false, volume: false, hilo: false, st: false }
    : indicators;
  // 하루 안의 봉(실시간·N분봉): 어제 마감 가치를 기준선으로
  const intraday = interval ? minutesOf(interval) !== undefined : range === "live";
  const bars = isBarKind(kind);
  const showVolume = ind.volume && (interval !== undefined || !intraday); // 실시간 틱에는 거래대금이 없다

  // ── 확대·축소 ──
  const viewKey = `${listing.id}|${interval ?? `${range}|${u}`}`;
  const [view, setView] = useState<View | null>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const total = all.length;
  const minSpan = Math.min(total, MIN_SPAN);
  const cur = view?.key === viewKey ? view : { key: viewKey, span: initialSpan, offset: 0 };
  const span = clamp(cur.span, minSpan, total);
  const offset = clamp(cur.offset, 0, total - span);
  const first = total - offset - span;
  const rows = all.slice(first, first + span);
  const zoomed = span !== initialSpan || offset !== 0;

  const box = useRef<HTMLDivElement>(null);
  const plotBox = useRef<HTMLDivElement>(null);
  const [fillH, setFillH] = useState<number | null>(null);
  useEffect(() => {
    const el = plotBox.current;
    if (!fill || !el) return;
    const ro = new ResizeObserver(([e]) => setFillH(Math.round(e.contentRect.height)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [fill]);
  const plotH = fill ? Math.max(120, fillH ?? height) : height;

  // 정보 줄은 가리키는 봉마다 길이가 조금씩 달라 줄 수가 바뀔 수 있다 → 지금까지 가장 높았던 높이를 유지해
  // 차트 높이가 마우스를 따라 출렁이지 않게 한다. 폭이 바뀌면(창 크기·사이드 탭) 처음부터 다시 잰다
  const infoBox = useRef<HTMLDivElement>(null);
  const [infoMin, setInfoMin] = useState(0);
  useEffect(() => {
    const el = infoBox.current;
    if (!el) return;
    let width = 0;
    const ro = new ResizeObserver(([e]) => {
      const w = Math.round(e.contentRect.width);
      const h = Math.ceil(e.borderBoxSize?.[0]?.blockSize ?? e.contentRect.height);
      if (w !== width) {
        width = w;
        setInfoMin(0);
      } else {
        setInfoMin((m) => Math.max(m, h));
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [viewKey]);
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
  const domain = useSame([ticks[0], ticks[ticks.length - 1]]) as [number, number];
  // 현재가 꼬리표(축 위)와 14px 안쪽으로 겹치는 축 숫자는 숨긴다
  const tagGap = ((domain[1] - domain[0]) * 14) / Math.max(1, plotH - 50);
  const axisTicks = useSame(compact ? ticks : ticks.filter((t) => Math.abs(t - live.price) > tagGap));
  const maxVol = Math.max(1, ...rows.map((d) => d.volume));
  const volDomain = useSame([0, maxVol * 4]);
  // 베이스라인: 기준가 위치(0~1)에서 색이 바뀌는 그라데이션
  const split = Math.min(1, Math.max(0, (domain[1] - base) / (domain[1] - domain[0] || 1)));

  const hiIdx = rows.reduce((m, r, i) => (hiOf(r) > hiOf(rows[m]) ? i : m), 0);
  const loIdx = rows.reduce((m, r, i) => (loOf(r) < loOf(rows[m]) ? i : m), 0);
  const anchorOf = (i: number) => (i > rows.length * 0.65 ? "end" : "start");

  const shown = hoverIdx !== null && rows[hoverIdx] ? hoverIdx : rows.length - 1;
  const showInfo = !compact && rows.length > 0;

  return (
    <div
      ref={box}
      className={`relative select-none ${fill ? "flex h-full flex-col" : ""} ${canPan ? "cursor-grab active:cursor-grabbing" : ""}`}
      style={{ touchAction: "pan-y" }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onDoubleClick={() => zoomable && setView(null)}
    >
      {(showInfo || zoomable) && (
        <div
          ref={infoBox}
          style={{ minHeight: infoMin || undefined }}
          className="mb-1 flex min-h-6 shrink-0 items-start justify-between gap-3"
          onPointerDown={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
        >
          {showInfo ? (
            <InfoBar p={rows[shown]} prev={rows[shown - 1]} bars={bars} ind={ind} hovering={hoverIdx !== null} />
          ) : (
            <span />
          )}
          {zoomable && rows.length > 0 && (
            <div className="flex shrink-0 items-center gap-1 text-xs">
              <span className="mr-1 tabular-nums text-muted">
                {span}/{total}봉
              </span>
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
            </div>
          )}
        </div>
      )}
      <div ref={plotBox} className={fill ? "min-h-0 flex-1 overflow-hidden" : undefined}>
      <ComposedChart
      responsive
      style={{ width: "100%", height: plotH }}
      data={rows}
      margin={MARGIN}
      onMouseMove={(state) => {
        const i = state.activeTooltipIndex;
        const n = i === undefined || i === null ? null : Number(i);
        setHoverIdx((cur) => (cur === n || (n !== null && Number.isNaN(n)) ? cur : n));
      }}
      onMouseLeave={() => setHoverIdx(null)}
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
        tick={AXIS_TICK}
        tickLine={false}
        axisLine={false}
        minTickGap={48}
      />
      <YAxis
        yAxisId="price"
        orientation="right"
        domain={domain}
        ticks={axisTicks}
        hide={compact}
        tick={AXIS_TICK}
        tickFormatter={priceTick}
        tickLine={false}
        axisLine={false}
        width={60}
      />
      {/* 거래량은 아래쪽 1/4 만 쓰도록 축 범위를 4배로 */}
      <YAxis yAxisId="vol" hide domain={volDomain} />
      {!compact && (
        // 값은 위 정보 줄에 보여주므로 차트 위에는 세로 십자선만
        <Tooltip content={noTooltip} cursor={TOOLTIP_CURSOR} isAnimationActive={false} />
      )}

      {(intraday || kind === "baseline") && (
        <ReferenceLine yAxisId="price" y={base} stroke="var(--muted)" strokeDasharray="4 4" strokeOpacity={0.6} />
      )}

      {showVolume && (
        <Bar yAxisId="vol" dataKey="volume" shape={VolumeBar} isAnimationActive={false} maxBarSize={12} />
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
          dataKey={lowHigh}
          shape={SHAPE[kind as keyof typeof SHAPE]}
          maxBarSize={12}
          isAnimationActive={false}
        />
      ) : kind === "area" ? (
        <Area yAxisId="price" type="monotone" dataKey="close" stroke={color} strokeWidth={2} fill={`url(#fill-${gid})`} dot={false} activeDot={ACTIVE_DOT} isAnimationActive={false} />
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
          activeDot={ACTIVE_DOT}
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
          activeDot={ACTIVE_DOT}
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
