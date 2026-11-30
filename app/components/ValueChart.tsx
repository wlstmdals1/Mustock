"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import type { Listing } from "@/app/lib/data";
import type { Live } from "@/app/lib/market";
import { dayStart, type Range } from "@/app/lib/series";
import {
  buildIntervalRows,
  buildRows,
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
// 현재가 꼬리표 바탕: 흰 11px 글자가 4.5:1 을 넘는 한 단계 진한 색 (봉·선 색 UP·DOWN 으로는 3.7:1)
const TAG_UP = "#dc2626";
const TAG_DOWN = "#2563eb";
// 차트 위 글자(최고·최저, 주문 표시)는 테마마다 대비를 맞춘 글자색 (globals.css --up·--down)
const TEXT_UP = { fill: "var(--up)" };
const TEXT_DOWN = { fill: "var(--down)" };

// Y축 눈금을 1·2·2.5·5 단위의 보기 좋은 값으로 (예: 110,000 / 115,000 / 120,000)
function niceTicks(lo: number, hi: number, count = 4): number[] {
  const raw = Math.max((hi - lo) / count, hi * 0.005, 1);
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  const out: number[] = [];
  for (let v = Math.floor(lo / step) * step; v < hi + step; v += step) out.push(v);
  return out;
}

// 봉 하나: x = 봉 자리 왼쪽, w = 봉 폭, yOf = 가격 → 화면 y
//   캔들·하이킨 아시: 몸통 채움 / 속 빈 캔들: 오른 봉은 테두리만 / OHLC: 왼쪽 눈금 시가, 오른쪽 눈금 종가
//   거래가 없던 봉(값이 그대로): 몸통 대신 가로선 하나
function BarMark({ r, x, w, yOf, kind }: { r: Row; x: number; w: number; yOf: (v: number) => number; kind: ChartKind }) {
  if (r.volume === 0 && r.high === r.low) {
    const y = yOf(r.high);
    return <line x1={x} x2={x + w} y1={y} y2={y} stroke="var(--muted)" strokeWidth={1.25} />;
  }
  const color = r.close >= r.open ? UP : DOWN;
  const cx = x + w / 2;
  const yHigh = yOf(r.high);
  const yLow = yOf(r.low);
  if (kind === "ohlc") {
    const tick = Math.max(2, w * 0.35);
    return (
      <g stroke={color} strokeWidth={1.5}>
        <line x1={cx} x2={cx} y1={yHigh} y2={yLow} />
        <line x1={cx - tick} x2={cx} y1={yOf(r.open)} y2={yOf(r.open)} />
        <line x1={cx} x2={cx + tick} y1={yOf(r.close)} y2={yOf(r.close)} />
      </g>
    );
  }
  const top = yOf(Math.max(r.open, r.close));
  const h = Math.max(1, yOf(Math.min(r.open, r.close)) - top);
  const hollow = kind === "hollow" && r.close >= r.open;
  return (
    <g>
      <line x1={cx} x2={cx} y1={yHigh} y2={yLow} stroke={color} strokeWidth={1} />
      <rect
        x={x + w * 0.1}
        y={top}
        width={w * 0.8}
        height={h}
        fill={hollow ? "var(--background)" : color}
        stroke={hollow ? color : undefined}
        strokeWidth={hollow ? 1 : undefined}
        rx={hollow ? 1 : 0.5}
      />
    </g>
  );
}

const r1 = (v: number) => Math.round(v * 10) / 10;

// 이어진 점들 → 직선 경로. 값이 없는 점에서 끊는다 (gap = false 면 건너뛰고 잇는다)
function linePath(pts: ([number, number] | null)[], gap = true): string {
  let d = "";
  let pen = false;
  for (const p of pts) {
    if (!p) {
      if (gap) pen = false;
      continue;
    }
    d += `${pen ? "L" : "M"}${r1(p[0])},${r1(p[1])}`;
    pen = true;
  }
  return d;
}

// 부드러운 선: 값 사이를 넘어 튀지 않는 곡선 (Recharts·d3 의 monotone 과 같은 방식)
function monotonePath(pts: [number, number][]): string {
  const n = pts.length;
  if (n < 3) return linePath(pts);
  const dx: number[] = [];
  const m: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx[i] = pts[i + 1][0] - pts[i][0];
    m[i] = (pts[i + 1][1] - pts[i][1]) / dx[i];
  }
  const t = [m[0]];
  for (let i = 1; i < n - 1; i++) {
    t[i] = m[i - 1] * m[i] <= 0 ? 0 : (3 * (dx[i - 1] + dx[i])) / ((2 * dx[i] + dx[i - 1]) / m[i - 1] + (dx[i] + 2 * dx[i - 1]) / m[i]);
  }
  t[n - 1] = m[n - 2];
  let d = `M${r1(pts[0][0])},${r1(pts[0][1])}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    d += `C${r1(pts[i][0] + h)},${r1(pts[i][1] + t[i] * h)} ${r1(pts[i + 1][0] - h)},${r1(pts[i + 1][1] - t[i + 1] * h)} ${r1(pts[i + 1][0])},${r1(pts[i + 1][1])}`;
  }
  return d;
}

// 계단: 값이 바뀐 순간 수직으로 (다음 점까지는 수평)
function stepPath(pts: [number, number][]): string {
  return pts.map((p, i) => (i === 0 ? `M${r1(p[0])},${r1(p[1])}` : `H${r1(p[0])}V${r1(p[1])}`)).join("");
}

const AXIS_W = 60; // 오른쪽 가격 축 너비 (그림 영역 계산·현재가 꼬리표)
// 차트 위 글자 둘레에 배경색 테두리: 점선·가격 선·거래량 막대가 지나가도 글자가 읽히게
const HALO = { paintOrder: "stroke", stroke: "var(--background)", strokeWidth: 3, strokeLinejoin: "round" } as const;
const PLOT_TOP = 18; // 위쪽 여백 (최고가 표시가 들어갈 자리)
const X_AXIS_H = 30; // 아래 시각 축 높이
const VOL_RATIO = 0.16; // 거래량 칸 높이 (그림 높이 대비)
const VOL_GAP = 14; // 가격 그림과 거래량 칸 사이 (맨 아래 가격 숫자와 구분선이 들어갈 자리)
const LABEL_GAP = 48; // 시각 축 글자 사이 최소 간격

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
  const tone = change === undefined || change === 0 ? "text-muted" : change > 0 ? "text-up" : "text-down";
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
          {item("시작", groupDigits(p.open))}
          {item("최고", groupDigits(p.high))}
          {item("최저", groupDigits(p.low))}
          {item("마감", groupDigits(p.close))}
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
function StSignalDot({ cx, cy, signal }: { cx: number; cy: number; signal: "buy" | "sell" }) {
  const buy = signal === "buy";
  const y = buy ? cy + 12 : cy - 12;
  const d = buy
    ? `M${cx},${y - 5} L${cx - 5},${y + 4} L${cx + 5},${y + 4} Z`
    : `M${cx},${y + 5} L${cx - 5},${y - 4} L${cx + 5},${y - 4} Z`;
  return (
    <g>
      <path d={d} fill={buy ? UP : DOWN} />
      <text x={cx} y={buy ? y + 15 : y - 8} textAnchor="middle" fontSize={10} fontWeight={700} style={buy ? TEXT_UP : TEXT_DOWN}>
        {buy ? "투자" : "회수"}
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
  simpleTools = false,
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
  simpleTools?: boolean; // 좁은 본문(폰)에서는 확대·축소 버튼을 숨긴다 (두 손가락·휠 확대는 그대로, 버튼은 크게 보기에서)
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
  // 그림 크기: 폭은 늘 재고, 높이는 부모를 채울 때만 잰다
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    const el = plotBox.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      setSize({ w: Math.round(r.width), h: Math.round(r.height) });
    };
    // 첫 크기는 바로 잰다: ResizeObserver 알림이 늦거나 오지 않는 브라우저에서 데이터는 있는데 차트만 빈 칸으로 남았다
    measure();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measure);
      return () => window.removeEventListener("resize", measure);
    }
    const ro = new ResizeObserver(([e]) => setSize({ w: Math.round(e.contentRect.width), h: Math.round(e.contentRect.height) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const plotH = fill ? Math.max(120, size?.h ?? height) : height;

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
  const domain: [number, number] = [ticks[0], ticks[ticks.length - 1]];
  // 현재가 꼬리표(축 위)와 14px 안쪽으로 겹치는 축 숫자는 숨긴다
  const tagGap = ((domain[1] - domain[0]) * 14) / Math.max(1, plotH - 50);
  const axisTicks = compact ? ticks : ticks.filter((t) => Math.abs(t - live.price) > tagGap);
  // 일·주·월 봉의 마지막 칸은 아직 쌓이는 중인 오늘 → 높이 기준에서 빼고, 기준을 넘으면 거래량 칸(아래 1/4) 안에서 자른다
  const maxVol = Math.max(1, ...(intraday || rows.length < 2 ? rows : rows.slice(0, -1)).map((d) => d.volume));
  // 베이스라인: 기준가 위치(0~1)에서 색이 바뀌는 그라데이션
  const split = Math.min(1, Math.max(0, (domain[1] - base) / (domain[1] - domain[0] || 1)));

  const hiIdx = rows.reduce((m, r, i) => (hiOf(r) > hiOf(rows[m]) ? i : m), 0);
  const loIdx = rows.reduce((m, r, i) => (loOf(r) < loOf(rows[m]) ? i : m), 0);
  const anchorOf = (i: number) => (i > rows.length * 0.65 ? "end" : "start");

  const shown = hoverIdx !== null && rows[hoverIdx] ? hoverIdx : rows.length - 1;
  const showInfo = !compact && rows.length > 0;

  // ── 그림 좌표 ── 그림 폭을 봉 수로 나눈 칸마다 봉 하나, 점·봉은 칸 가운데.
  // Recharts 대신 직접 그린다: 4초마다 마지막 봉만 바뀌는데 Recharts 는 축·좌표를 처음부터 다시 계산하고 두 번씩 그려서 무거웠다
  const W = size?.w ?? 0;
  const n = rows.length;
  const plotW = Math.max(1, W - (compact ? 0 : AXIS_W));
  const top = PLOT_TOP;
  const bottom = plotH - (compact ? 0 : X_AXIS_H);
  // 거래량을 보이면 그림 아래쪽을 거래량 칸으로 떼어 두고, 가격은 그 위(priceBottom 까지)에만 그린다
  const volH = showVolume ? Math.round((bottom - top) * VOL_RATIO) : 0;
  const priceBottom = volH ? bottom - volH - VOL_GAP : bottom;
  const band = plotW / Math.max(1, n);
  const barW = Math.min(12, band * 0.8);
  const xOf = (i: number) => (i + 0.5) * band;
  const yOf = (v: number) => top + ((domain[1] - v) / (domain[1] - domain[0] || 1)) * (priceBottom - top);
  const yVol = (v: number) => bottom - (Math.min(v, maxVol) / maxVol) * volH; // 거래량 칸 안에서만
  const inPlot = (y: number) => y >= top - 0.5 && y <= priceBottom + 0.5; // 범위 밖 기준선은 그리지 않는다
  const closes = rows.map((r, i): [number, number] => [xOf(i), yOf(r.close)]);
  const seriesPath = (k: "ma5" | "ma20" | "ma60" | "bbUp" | "bbLow" | "stUp" | "stDown", gap: boolean) =>
    linePath(rows.map((r, i) => (r[k] !== undefined ? [xOf(i), yOf(r[k]!)] : null)), gap);
  const bbIdx = ind.bb ? rows.flatMap((r, i) => (r.bbUp !== undefined && r.bbLow !== undefined ? [i] : [])) : [];
  // 시각 축: 글자가 겹치지 않게 일정 간격으로, 맨 끝(최근) 봉은 늘 보이게
  const charW = 6.6;
  const every = Math.max(1, Math.ceil((Math.max(1, ...rows.map((r) => r.label.length)) * charW + LABEL_GAP) / band));

  // 개봉·개막일이 든 봉 (일·주·월봉, 보이는 범위 안일 때만) · 최종 막까지 남은 날 (아직 오지 않은 날이라 오른쪽 끝에, 최근 봉이 보일 때만)
  const openDay = listing.info.openDay;
  const openT = !intraday && !compact && n > 0 && openDay !== undefined && openDay <= 0 ? dayStart(-openDay) : undefined;
  const openIdx =
    openT !== undefined && openT >= (rows[0].t ?? Infinity) ? rows.findIndex((r, k) => (r.t ?? 0) <= openT && (rows[k + 1]?.t ?? Infinity) > openT) : -1;
  const delistIn = !intraday && !compact && offset === 0 && listing.delistIn !== undefined && listing.delistIn >= 0 ? listing.delistIn : undefined;
  // 날짜 글자 높이: 위쪽 여백 → 가격 칸 아래 → 위에서 한 줄 아래 중 마감 최고·최저 글자와 겹치지 않는 첫 자리
  const LABEL_W = 92; // 마감 최고·최저 글자 폭 어림
  // 마감 최저 글자: 점 아래가 기본, 거래량 칸(가격 칸 아래)에 닿으면 점 위로
  const loBelow = n > 0 ? yOf(loOf(rows[loIdx])) + 14 : 0;
  const loY = n > 0 && loBelow > priceBottom - 2 ? yOf(loOf(rows[loIdx])) - 8 : loBelow;
  const hiloBoxes =
    ind.hilo && n > 0
      ? [
          { x: xOf(hiIdx), y: yOf(hiOf(rows[hiIdx])) - 6, start: anchorOf(hiIdx) === "start" },
          { x: xOf(loIdx), y: loY, start: anchorOf(loIdx) === "start" },
        ].map((h) => ({ y: h.y, x1: h.start ? h.x + 4 : h.x - 4 - LABEL_W, x2: h.start ? h.x + 4 + LABEL_W : h.x - 4 }))
      : [];
  const markY = (x1: number, x2: number) =>
    [top - 5, priceBottom - 6, top + 16].find((y) => !hiloBoxes.some((h) => Math.abs(h.y - y) < 14 && h.x1 < x2 && x1 < h.x2)) ?? top - 5;
  const delistWord = listing.category === "영화" ? "흥행 부진 시 최종 막" : "최종 막";

  function onHover(e: React.MouseEvent<SVGSVGElement>) {
    const x = e.clientX - e.currentTarget.getBoundingClientRect().left;
    const i = x > plotW || n === 0 ? null : clamp(Math.floor(x / band), 0, n - 1);
    setHoverIdx((cur) => (cur === i ? cur : i));
  }

  return (
    <div
      ref={box}
      className={`group/chart relative select-none ${fill ? "flex h-full flex-col" : ""} ${canPan ? "cursor-grab active:cursor-grabbing" : ""}`}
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
            <div className={`shrink-0 items-center gap-1 text-xs transition-opacity ${simpleTools ? "hidden @min-[34rem]:flex" : "flex"} ${zoomed ? "" : "focus-within:opacity-100 pointer-fine:opacity-0 pointer-fine:group-hover/chart:opacity-100"}`}>
              <span className="mr-1 tabular-nums text-muted">
                {span}/{total}개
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
        <svg
          width={W || "100%"}
          height={plotH}
          className="block overflow-visible"
          role="img"
          aria-label={`${listing.title} 가치 차트${openIdx >= 0 ? `, ${rows[openIdx].label} ${listing.category === "영화" ? "개봉" : "개막"}` : ""}${delistIn !== undefined ? `, ${delistWord}까지 ${delistIn}일` : ""}`}
          onMouseMove={onHover}
          onMouseLeave={() => setHoverIdx(null)}
        >
          {W > 0 && n > 0 && (
            <>
              <defs>
                <linearGradient id={`fill-${gid}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={color} stopOpacity={0.22} />
                  <stop offset="100%" stopColor={color} stopOpacity={0} />
                </linearGradient>
                {/* 베이스라인: 그림 영역 기준이라 기준가 높이에서 정확히 색이 바뀐다 */}
                <linearGradient id={`base-fill-${gid}`} gradientUnits="userSpaceOnUse" x1="0" y1={top} x2="0" y2={priceBottom}>
                  <stop offset="0%" stopColor={UP} stopOpacity={0.25} />
                  <stop offset={split} stopColor={UP} stopOpacity={0.04} />
                  <stop offset={split} stopColor={DOWN} stopOpacity={0.04} />
                  <stop offset="100%" stopColor={DOWN} stopOpacity={0.25} />
                </linearGradient>
                <linearGradient id={`base-line-${gid}`} gradientUnits="userSpaceOnUse" x1="0" y1={top} x2="0" y2={priceBottom}>
                  <stop offset={split} stopColor={UP} />
                  <stop offset={split} stopColor={DOWN} />
                </linearGradient>
              </defs>

              {/* 가격 축(오른쪽)·시각 축(아래) */}
              {!compact &&
                axisTicks.map((t) =>
                  inPlot(yOf(t)) ? (
                    <text key={t} x={plotW + 8} y={yOf(t)} dy={4} fontSize={11} fill="var(--muted)">
                      {groupDigits(t)}
                    </text>
                  ) : null
                )}
              {!compact &&
                rows.map((r, i) =>
                  (n - 1 - i) % every === 0 && xOf(i) - (r.label.length * charW) / 2 >= 0 ? (
                    <text key={`x${i}`} x={xOf(i)} y={bottom + 20} textAnchor="middle" fontSize={11} fill="var(--muted)">
                      {r.label}
                    </text>
                  ) : null
                )}

              {openIdx >= 0 && (
                <g aria-hidden>
                  <line x1={xOf(openIdx)} x2={xOf(openIdx)} y1={top} y2={bottom} stroke="var(--foreground)" strokeOpacity={0.35} strokeDasharray="3 4" />
                  <text x={xOf(openIdx) + 5} y={markY(xOf(openIdx), xOf(openIdx) + 40)} fontSize={11} fontWeight={600} fill="var(--muted)" {...HALO}>
                    {listing.category === "영화" ? "개봉" : "개막"}
                  </text>
                </g>
              )}
              {delistIn !== undefined && (
                <g aria-hidden>
                  <line x1={plotW} x2={plotW} y1={top} y2={bottom} stroke="var(--warn)" strokeOpacity={0.7} strokeDasharray="3 4" />
                  <text x={plotW - 5} y={markY(plotW - (delistWord.length + 5) * 11, plotW)} textAnchor="end" fontSize={11} fontWeight={700} fill="var(--warn)" {...HALO}>
                    {delistWord} D-{delistIn}
                  </text>
                </g>
              )}
              {(intraday || kind === "baseline") && inPlot(yOf(base)) && (
                <line x1={0} x2={plotW} y1={yOf(base)} y2={yOf(base)} stroke="var(--muted)" strokeDasharray="4 4" strokeOpacity={0.6} />
              )}

              {/* 거래량 칸: 가격 그림과 구분선으로 나누고 오른쪽 축 자리에 이름표 (막대가 가격 눈금의 일부처럼 보였다) */}
              {showVolume && !compact && (
                <>
                  <line x1={0} x2={plotW} y1={priceBottom + VOL_GAP / 2} y2={priceBottom + VOL_GAP / 2} stroke="var(--foreground)" strokeOpacity={0.1} />
                  <text x={plotW + 8} y={bottom - volH + 11} fontSize={11} fill="var(--muted)">
                    거래량
                  </text>
                </>
              )}
              {showVolume &&
                rows.map((r, i) =>
                  r.volume > 0 ? (
                    <rect key={`v${i}`} x={xOf(i) - barW / 2} y={yVol(r.volume)} width={barW} height={bottom - yVol(r.volume)} fill={r.up ? UP : DOWN} fillOpacity={0.28} />
                  ) : null
                )}

              {bbIdx.length > 1 && (
                <>
                  <path
                    d={`${linePath(bbIdx.map((i) => [xOf(i), yOf(rows[i].bbUp!)]))}${bbIdx
                      .slice()
                      .reverse()
                      .map((i) => `L${r1(xOf(i))},${r1(yOf(rows[i].bbLow!))}`)
                      .join("")}Z`}
                    fill="var(--muted)"
                    fillOpacity={0.1}
                  />
                  <path d={seriesPath("bbUp", true)} fill="none" stroke="var(--muted)" strokeWidth={1} strokeDasharray="3 3" />
                  <path d={seriesPath("bbLow", true)} fill="none" stroke="var(--muted)" strokeWidth={1} strokeDasharray="3 3" />
                </>
              )}

              {bars ? (
                rows.map((r, i) => <BarMark key={i} r={r} x={xOf(i) - barW / 2} w={barW} yOf={yOf} kind={kind} />)
              ) : kind === "area" ? (
                <>
                  <path d={`${monotonePath(closes)}L${r1(closes[n - 1][0])},${priceBottom}L${r1(closes[0][0])},${priceBottom}Z`} fill={`url(#fill-${gid})`} />
                  <path d={monotonePath(closes)} fill="none" stroke={color} strokeWidth={2} />
                </>
              ) : kind === "baseline" ? (
                <>
                  <path
                    d={`${monotonePath(closes)}L${r1(closes[n - 1][0])},${r1(yOf(base))}L${r1(closes[0][0])},${r1(yOf(base))}Z`}
                    fill={`url(#base-fill-${gid})`}
                  />
                  <path d={monotonePath(closes)} fill="none" stroke={`url(#base-line-${gid})`} strokeWidth={2} />
                </>
              ) : (
                <path d={kind === "step" ? stepPath(closes) : monotonePath(closes)} fill="none" stroke={color} strokeWidth={2} />
              )}

              {ind.ma &&
                MA_PERIODS.map((p) => (
                  <path key={p} d={seriesPath(`ma${p}`, false)} fill="none" stroke={MA_COLORS[p]} strokeWidth={1.25} />
                ))}

              {ind.st && (
                <>
                  <path d={seriesPath("stUp", true)} fill="none" stroke={UP} strokeWidth={2} />
                  <path d={seriesPath("stDown", true)} fill="none" stroke={DOWN} strokeWidth={2} />
                  {rows.map((r, i) =>
                    r.stSignal ? <StSignalDot key={`s${i}`} cx={xOf(i)} cy={yOf(r.stUp ?? r.stDown ?? r.close)} signal={r.stSignal} /> : null
                  )}
                </>
              )}

              {ind.hilo && n > 1 && (
                <>
                  <circle cx={xOf(hiIdx)} cy={yOf(hiOf(rows[hiIdx]))} r={2.5} fill={UP} />
                  <text
                    x={xOf(hiIdx) + (anchorOf(hiIdx) === "start" ? 4 : -4)}
                    y={yOf(hiOf(rows[hiIdx])) - 6}
                    textAnchor={anchorOf(hiIdx)}
                    {...HALO}
                    fontSize={11}
                    fontWeight={600}
                    style={TEXT_UP}
                  >
                    {bars || intraday ? "최고" : hiIdx === rows.length - 1 ? "오늘 최고" : "마감 최고"} {groupDigits(hiOf(rows[hiIdx]))}
                  </text>
                  <circle cx={xOf(loIdx)} cy={yOf(loOf(rows[loIdx]))} r={2.5} fill={DOWN} />
                  <text
                    x={xOf(loIdx) + (anchorOf(loIdx) === "start" ? 4 : -4)}
                    y={loY}
                    textAnchor={anchorOf(loIdx)}
                    {...HALO}
                    fontSize={11}
                    fontWeight={600}
                    style={TEXT_DOWN}
                  >
                    {bars || intraday ? "최저" : loIdx === rows.length - 1 ? "오늘 최저" : "마감 최저"} {groupDigits(loOf(rows[loIdx]))}
                  </text>
                </>
              )}

              {/* 마우스가 가리키는 봉: 세로 십자선 (값은 위 정보 줄에), 선 차트는 점도 */}
              {!compact && hoverIdx !== null && rows[hoverIdx] && (
                <>
                  <line x1={xOf(hoverIdx)} x2={xOf(hoverIdx)} y1={top} y2={bottom} stroke="var(--muted)" strokeDasharray="3 3" />
                  {!bars && <circle cx={closes[hoverIdx][0]} cy={closes[hoverIdx][1]} r={4} fill={color} stroke="var(--background)" strokeWidth={2} />}
                </>
              )}

              {/* 현재가: 점선 + 오른쪽 가격 축 위 꼬리표 (봉을 가리지 않게 그림 영역 밖) */}
              {!compact && inPlot(yOf(live.price)) && (
                <>
                  <line x1={0} x2={plotW} y1={yOf(live.price)} y2={yOf(live.price)} stroke={color} strokeOpacity={0.5} strokeDasharray="2 3" />
                  <rect x={plotW + 2} y={yOf(live.price) - 9} width={AXIS_W - 4} height={18} rx={4} fill={live.price >= base ? TAG_UP : TAG_DOWN} />
                  <text x={plotW + 2 + (AXIS_W - 4) / 2} y={yOf(live.price) + 4} textAnchor="middle" fontSize={11} fontWeight={700} fill="#fff">
                    {groupDigits(live.price)}
                  </text>
                </>
              )}
            </>
          )}
        </svg>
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
      className="flex h-8 w-8 items-center justify-center rounded-md border border-foreground/10 bg-background/80 text-muted hover:text-foreground disabled:opacity-30"
    >
      {children}
    </button>
  );
}
