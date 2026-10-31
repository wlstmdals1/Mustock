// 차트 표시용 데이터 가공: 봉 단위 묶기, 하이킨 아시 변환, 보조지표(이동평균·볼린저 밴드).
// 지표는 화면에 보이는 기간보다 앞의 데이터까지 써서 계산한 뒤 기간만큼 잘라낸다
// (그래야 1개월 차트에서도 60일 이동평균이 처음부터 그려진다).

import { KST_MS, type Listing } from "./data";
import type { Live } from "./market";
import { dailySeries, intradaySeries, minuteSeries, RANGES, type Point, type Range } from "./series";

// ── 차트 모양 ──────────────────────────────────────────

export type ChartKind = "candle" | "hollow" | "heikin" | "ohlc" | "line" | "area" | "baseline" | "step";

export const CHART_KINDS: { key: ChartKind; label: string; desc: string }[] = [
  { key: "candle", label: "캔들", desc: "시가·고가·저가·종가를 한 번에" },
  { key: "hollow", label: "속 빈 캔들", desc: "오른 봉은 속을 비워 흐름을 강조" },
  { key: "heikin", label: "하이킨 아시", desc: "평균을 낸 캔들로 추세를 부드럽게" },
  { key: "ohlc", label: "OHLC 바", desc: "왼쪽 눈금 시가, 오른쪽 눈금 종가" },
  { key: "line", label: "라인", desc: "종가만 이은 선" },
  { key: "area", label: "영역", desc: "선 아래를 채운 마운틴 차트" },
  { key: "baseline", label: "베이스라인", desc: "기준가 위는 빨강, 아래는 파랑" },
  { key: "step", label: "계단", desc: "가격이 바뀐 순간을 계단처럼" },
];

// 봉(캔들) 모양으로 그리는 차트
export function isBarKind(k: ChartKind): boolean {
  return k === "candle" || k === "hollow" || k === "heikin" || k === "ohlc";
}

// ── 봉 단위 ────────────────────────────────────────────

export type Unit = "tick" | "day" | "week" | "month" | "year";

export const UNIT_LABEL: Record<Unit, string> = {
  tick: "분봉",
  day: "일봉",
  week: "주봉",
  month: "월봉",
  year: "연봉",
};

// 작품 차트의 봉 간격: N분봉(최근 이틀) 또는 일·주·월·연봉(거래 시작부터)
export type Interval = "1m" | "3m" | "5m" | "10m" | "15m" | "30m" | "60m" | "day" | "week" | "month" | "year";

export const MINUTE_INTERVALS: { key: Interval; minutes: number }[] = [
  { key: "1m", minutes: 1 },
  { key: "3m", minutes: 3 },
  { key: "5m", minutes: 5 },
  { key: "10m", minutes: 10 },
  { key: "15m", minutes: 15 },
  { key: "30m", minutes: 30 },
  { key: "60m", minutes: 60 },
];

export const CALENDAR_INTERVALS: { key: Interval; label: string }[] = [
  { key: "day", label: "일" },
  { key: "week", label: "주" },
  { key: "month", label: "월" },
  { key: "year", label: "년" },
];

export function minutesOf(i: Interval): number | undefined {
  return MINUTE_INTERVALS.find((m) => m.key === i)?.minutes;
}

export function intervalLabel(i: Interval): string {
  const m = minutesOf(i);
  return m ? `${m}분` : CALENDAR_INTERVALS.find((c) => c.key === i)!.label;
}

export function unitsFor(range: Range): Unit[] {
  if (range === "live") return ["tick"];
  if (range === "1w") return ["day"];
  if (range === "1y") return ["day", "week", "month"];
  return ["day", "week"];
}

export function defaultUnit(range: Range): Unit {
  return range === "live" ? "tick" : range === "1y" ? "week" : "day";
}

const TICKS_PER_BAR = 3; // 실시간: 4초 틱 3개 = 12초 봉

function merge(group: Point[], label: string): Point {
  return {
    label,
    t: group[0].t,
    open: group[0].open,
    close: group[group.length - 1].close,
    high: Math.max(...group.map((p) => p.high)),
    low: Math.min(...group.map((p) => p.low)),
    volume: group.reduce((s, p) => s + p.volume, 0),
  };
}

// 날짜 기준으로 주(월요일 시작)·월·연 단위로 묶는다 (한국 날짜 기준 — 해외에서 봐도 같은 봉)
function groupByCalendar(points: Point[], unit: "week" | "month" | "year"): Point[] {
  const keyOf = (t: number) => {
    const d = new Date(t + KST_MS);
    if (unit === "year") return `${d.getUTCFullYear()}`;
    if (unit === "month") return `${d.getUTCFullYear()}-${d.getUTCMonth()}`;
    // 그 주 월요일의 날짜 번호
    return String(Math.floor((t + KST_MS) / 86400000) - ((d.getUTCDay() + 6) % 7));
  };
  const out: Point[] = [];
  let group: Point[] = [];
  for (const p of points) {
    if (group.length && keyOf(group[0].t!) !== keyOf(p.t!)) {
      out.push(merge(group, labelFor(group[0].t!, unit)));
      group = [];
    }
    group.push(p);
  }
  if (group.length) out.push(merge(group, labelFor(group[0].t!, unit)));
  return out;
}

function labelFor(t: number, unit: "week" | "month" | "year"): string {
  const d = new Date(t + KST_MS);
  if (unit === "year") return `${d.getUTCFullYear()}년`;
  return unit === "month" ? `${String(d.getUTCFullYear()).slice(2)}.${d.getUTCMonth() + 1}월` : `${d.getUTCMonth() + 1}/${d.getUTCDate()}주`;
}

function aggregate(points: Point[], unit: Unit): Point[] {
  if (unit === "day") return points;
  if (unit === "week" || unit === "month" || unit === "year") return groupByCalendar(points, unit);
  // 실시간: 시가 = 직전 봉의 종가로 이어 붙인다
  const out: Point[] = [];
  const start = points.length % TICKS_PER_BAR;
  for (let i = start; i < points.length; i += TICKS_PER_BAR) {
    const group = points.slice(i, i + TICKS_PER_BAR);
    const bar = merge(group, group[group.length - 1].label);
    const prevClose = out.length ? out[out.length - 1].close : points[Math.max(0, start - 1)].close;
    bar.open = prevClose;
    bar.high = Math.max(bar.high, prevClose);
    bar.low = Math.min(bar.low, prevClose);
    out.push(bar);
  }
  return out;
}

// 하이킨 아시: 종가 = 네 값 평균, 시가 = 직전 봉 (시가+종가)/2
function heikinAshi(points: Point[]): Point[] {
  const out: Point[] = [];
  for (const p of points) {
    const close = (p.open + p.high + p.low + p.close) / 4;
    const prev = out[out.length - 1];
    const open = prev ? (prev.open + prev.close) / 2 : (p.open + p.close) / 2;
    out.push({
      ...p,
      open: Math.round(open),
      close: Math.round(close),
      high: Math.max(p.high, Math.round(open), Math.round(close)),
      low: Math.min(p.low, Math.round(open), Math.round(close)),
    });
  }
  return out;
}

// ── 보조지표 ───────────────────────────────────────────

export const MA_PERIODS = [5, 20, 60] as const;
export const MA_COLORS: Record<(typeof MA_PERIODS)[number], string> = {
  5: "#22c55e",
  20: "#f97316",
  60: "#a855f7",
};

export interface Indicators {
  ma: boolean; // 이동평균선 5·20·60
  bb: boolean; // 볼린저 밴드 (20, 2)
  volume: boolean; // 거래량(거래대금) 막대
  hilo: boolean; // 기간 최고·최저 표시
  st: boolean; // 슈퍼트렌드 (ATR 10, 배수 3)
}

export const DEFAULT_INDICATORS: Indicators = { ma: true, bb: false, volume: true, hilo: true, st: false };

export const SUPERTREND = { period: 10, multiplier: 3 } as const;

export interface Row extends Point {
  up: boolean; // 봉 색: 종가 ≥ 시가
  ma5?: number;
  ma20?: number;
  ma60?: number;
  bbUp?: number;
  bbMid?: number;
  bbLow?: number;
  bbBand?: [number, number]; // 볼린저 밴드 채우기용 [하단, 상단]
  stUp?: number; // 슈퍼트렌드 상승 추세선 (가격 아래 지지선)
  stDown?: number; // 슈퍼트렌드 하락 추세선 (가격 위 저항선)
  stSignal?: "buy" | "sell"; // 추세가 바뀐 봉
}

// 슈퍼트렌드: ATR(평균 진폭)로 띠를 만들고, 종가가 띠를 뚫으면 추세를 뒤집는다
function addSupertrend(rows: Row[]) {
  const { period, multiplier } = SUPERTREND;
  let atr = 0;
  let upper = 0;
  let lower = 0;
  let upTrend = true;
  rows.forEach((r, i) => {
    const prev = rows[i - 1];
    const tr = prev
      ? Math.max(r.high - r.low, Math.abs(r.high - prev.close), Math.abs(r.low - prev.close))
      : r.high - r.low;
    // 윌더 방식 평균: 처음 period 개는 단순 평균, 이후 지수 평활
    atr = i < period ? (atr * i + tr) / (i + 1) : (atr * (period - 1) + tr) / period;
    const mid = (r.high + r.low) / 2;
    const basicUpper = mid + multiplier * atr;
    const basicLower = mid - multiplier * atr;
    if (!prev) {
      upper = basicUpper;
      lower = basicLower;
      return; // 첫 봉은 기준만 잡는다
    }
    upper = basicUpper < upper || prev.close > upper ? basicUpper : upper;
    lower = basicLower > lower || prev.close < lower ? basicLower : lower;
    const wasUp = upTrend;
    if (upTrend && r.close < lower) upTrend = false;
    else if (!upTrend && r.close > upper) upTrend = true;
    if (i < period) return; // ATR 이 안정될 때까지 그리지 않는다
    if (upTrend) r.stUp = Math.round(lower);
    else r.stDown = Math.round(upper);
    if (wasUp !== upTrend) r.stSignal = upTrend ? "buy" : "sell";
  });
}

function withIndicators(points: Point[]): Row[] {
  const closes = points.map((p) => p.close);
  // 누적합으로 구간 평균 (분봉은 수천 개라 봉마다 다시 더하지 않게)
  const sums = [0];
  for (const c of closes) sums.push(sums[sums.length - 1] + c);
  const avg = (from: number, to: number) => (sums[to] - sums[from]) / (to - from);
  return points.map((p, i) => {
    const row: Row = { ...p, up: p.close >= p.open };
    for (const n of MA_PERIODS) {
      if (i + 1 >= n) row[`ma${n}`] = Math.round(avg(i + 1 - n, i + 1));
    }
    if (i + 1 >= 20) {
      const mid = avg(i - 19, i + 1);
      let v = 0;
      for (let k = i - 19; k <= i; k++) v += (closes[k] - mid) ** 2;
      const sd = Math.sqrt(v / 20);
      row.bbMid = Math.round(mid);
      row.bbUp = Math.round(mid + 2 * sd);
      row.bbLow = Math.round(mid - 2 * sd);
      row.bbBand = [row.bbLow, row.bbUp];
    }
    return row;
  });
}

export interface ChartRows {
  rows: Row[]; // 지표까지 계산한 전체 봉 (확대·축소로 앞쪽까지 볼 수 있다)
  initialSpan: number; // 처음 화면에 보여줄 봉 수 (선택한 기간)
}

// 화면에 그릴 행: 봉 단위로 묶고 → (하이킨 아시면 변환) → 지표 계산 → 기간에 해당하는 봉 수
export function buildRows(l: Listing, live: Live, range: Range, unit: Unit, kind: ChartKind): ChartRows {
  const raw = range === "live" ? intradaySeries(live) : dailySeries(l, live, 100000);
  const bars = isBarKind(kind) || range !== "live" ? aggregate(raw, unit) : raw;
  const shaped = kind === "heikin" ? heikinAshi(bars) : bars;
  const rows = withIndicators(shaped);
  addSupertrend(rows);
  if (range === "live") return { rows, initialSpan: rows.length };
  const days = RANGES.find((r) => r.key === range)!.days;
  const cutoff = (rows[rows.length - 1].t ?? 0) - (days - 1) * 86400000;
  // 주봉·월봉은 기간 시작일이 속한 봉부터 보여준다
  const first = rows.findIndex((r, i) => (rows[i + 1]?.t ?? Infinity) > cutoff);
  return { rows, initialSpan: rows.length - Math.max(0, first) };
}

// 처음 화면에 보이는 봉 수 (1분봉이면 최근 1시간, 더 앞은 축소·드래그로).
// 4초마다 차트 전체를 다시 그리므로 봉이 많을수록 느린 기기에서 끊긴다 (120 → 60)
const VISIBLE_BARS = 60;

// 봉 간격으로 그릴 행: N분봉은 최근 이틀, 일·주·월·연봉은 거래 시작부터
export function buildIntervalRows(l: Listing, live: Live, interval: Interval, kind: ChartKind): ChartRows {
  const minutes = minutesOf(interval);
  const bars = minutes
    ? minuteSeries(l, live, minutes)
    : aggregate(dailySeries(l, live, 100000), interval as "day" | "week" | "month" | "year");
  const shaped = kind === "heikin" ? heikinAshi(bars) : bars;
  const rows = withIndicators(shaped);
  addSupertrend(rows);
  return { rows, initialSpan: Math.min(rows.length, VISIBLE_BARS) };
}
