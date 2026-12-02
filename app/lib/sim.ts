// 모든 화면이 같은 순간에 같은 시세를 보도록 만드는 시세 계산 (순수 함수).
//
//   4초 틱마다  가치 = 기준 가치 × e^x
//   - 기준 가치: 서버가 정한 가치 × 공시·뉴스·회원 거래 효과(impact.ts) × 하루 방향(흥행 순위)
//   - x: 평균(0)으로 되돌아오는 흔들림. 틱마다 뽑는 값이 "작품 + 틱 번호"로 정해져서 누가 언제 계산해도 같다
// 오늘 0시(한국 시간)에 x = 0 에서 시작해 지금까지의 틱을 다시 계산하므로, 늦게 들어온 화면도 같은 가격·체결·분봉을 본다.

import { daysToListing, type Listing, type Notice, type TradeFlow } from "./data.ts";
import { flowFactor, kstDayStart, mergeFlows, newsFactor } from "./impact.ts";
import type { Live, MinuteBar, Trade } from "./market";

export const TICK_MS = 4000;
export const MAX_HISTORY = 90; // 틱 차트에 남길 최근 틱
export const MAX_TRADES = 60; // 실시간 체결에 보여 줄 최근 체결
export const HEAT_ALPHA = 0.2; // 최근 약 5틱(20초)에 무게를 둔 거래 열기
const MINUTE = 60000;
const DAY = 86400000;

const REVERT = 0.002; // 틱마다 평균으로 되돌아가는 비율 (반감기 약 23분) — 하루 종일 한쪽으로 쏠리지 않는다
// 틱당 흔들림 = 분야 변동성 × 이만큼. 하루 최고~최저 폭이 영화 약 2.6%·뮤지컬 2.9%·연극 4.2% —
// 지난 일봉(series.ts pastDaily)의 하루 폭(2.2·2.6·4.0%)과 비슷하게 (예전 0.15 는 하루 18~31% 로, 실제 하루 한 번 바뀌는 순위에 비해 너무 출렁였다)
const NOISE = 0.02;
const EVENT_P = 0.02; // 가끔 캐스팅·관람평 이슈로 ±0.2% 안팎 점프
const EVENT_SIZE = 0.004;
const QTY_MOVE = 900; // 크게 움직인 틱일수록 거래가 많다 (흔들림을 줄인 만큼 키워서 거래량은 예전 수준 그대로)
// 흥행 순위가 정한 방향성(bias) → 하루 동안 움직이는 방향 (1위 ≈ +3%, 10위 ≈ -3%)
export const DRIFT_PER_BIAS = 0.03 / 0.0018;
const QTY_SCALE = 0.25; // 틱당 체결 수량 규모

// 상한가·하한가: 어제 마감 대비 ±30%에서 멈춘다 (안전장치 — 평소 하루 폭은 ±3~10%). 호가도 이 안에서만 놓인다 (market.tsx bookFor)
export const LIMIT_PCT = 0.3;
export function limitBand(prevClose: number): { lo: number; hi: number } {
  return { lo: Math.ceil(prevClose * (1 - LIMIT_PCT)), hi: Math.floor(prevClose * (1 + LIMIT_PCT)) };
}
const capped = (p: number, b: { lo?: number; hi?: number }) => (b.hi !== undefined && p > b.hi ? b.hi : b.lo !== undefined && p < b.lo ? b.lo : p);

export function seedOf(id: string): number {
  return [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7);
}

// "작품 + 틱 번호 + 몇 번째 값" → 32비트 정수 (같은 입력이면 늘 같은 값)
export function hash(seed: number, n: number, k: number): number {
  let a = (seed ^ Math.imul(n, 0x9e3779b1) ^ Math.imul(k + 1, 0x85ebca6b)) | 0;
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return (t ^ (t >>> 14)) >>> 0;
}
// 32비트 하나를 반씩 나눠 0~1 값 두 개로 쓴다 (하루치 틱을 다시 계산할 때 빠르게)
const lo = (h: number) => (h & 0xffff) / 65536;
const hi = (h: number) => (h >>> 16) / 65536;

// 인기도: 예매율(%)이 높을수록 거래가 많다
function popularity(l: Listing): number {
  return (l.info.booking ?? 1) + 1;
}

// n 번째 틱: 흔들림 x 를 한 칸 움직이고, 그 틱에 체결된 수량
// 인기 작품일수록, 가격이 크게 움직일수록 거래가 많고, 가끔(4%) 화제로 거래가 몰린다
function step(l: Listing, seed: number, n: number, x: number): { x: number; qty: number } {
  const a = hash(seed, n, 0);
  const b = hash(seed, n, 1);
  const c = hash(seed, n, 2);
  const d = hash(seed, n, 3);
  const g = (lo(a) + hi(a) + lo(b) - 1.5) * 2; // 근사 정규분포
  const event = hi(b) < EVENT_P ? (lo(c) - 0.5) * EVENT_SIZE : 0;
  const nx = x * (1 - REVERT) + g * l.sigma * NOISE + event;
  const buzz = hi(c) < 0.04 ? 5 + lo(d) * 10 : 1;
  const qty = Math.max(1, Math.round(popularity(l) * QTY_SCALE * (0.4 + hi(d)) * (1 + Math.abs(nx - x) * QTY_MOVE) * buzz));
  return { x: nx, qty };
}

// 시세를 계산할 때 필요한 것: 공시·뉴스·회원 거래 (모두 같은 데이터를 받으므로 화면마다 같다)
export interface SimInputs {
  notices: Notice[];
  flows: (id: string) => TradeFlow[]; // 실시간으로 받은 회원 체결 (작품의 orderFlow 와 합쳐 쓴다)
}

// t 시점의 기준 가치 (l 은 서버에서 받은 그대로의 작품)
export function anchorAt(l: Listing, inputs: SimInputs, t: number): number {
  const drift = (l.bias ?? 0) * DRIFT_PER_BIAS * ((t - kstDayStart(t)) / DAY);
  return (
    l.basePrice *
    newsFactor(l, inputs.notices, t) *
    flowFactor(l, mergeFlows(l.orderFlow, inputs.flows(l.id)), t) *
    Math.exp(drift)
  );
}

export interface SimState {
  n: number; // 마지막으로 계산한 틱 번호
  x: number; // 그 틱의 흔들림
  lo?: number; // 하한가·상한가 (어제 마감 대비 ±30%, simulateToday 가 정한다)
  hi?: number;
}

// 오늘 0시부터 지금까지 다시 계산한 시세 (prevClose 는 공시 효과를 반영한 어제 마감가)
export function simulateToday(l: Listing, prevClose: number, inputs: SimInputs, now: number): { live: Live; state: SimState } {
  const day0 = kstDayStart(now);
  const n0 = Math.ceil(day0 / TICK_MS);
  const n1 = Math.floor(now / TICK_MS);
  const flat = (p: number): Live => ({ price: p, prevClose, history: [p], volume: 0, volumeQty: 0, heat: 0, trades: [], since: day0, minutes: [] });
  if (daysToListing(l) !== undefined) return { live: flat(Math.round(l.basePrice)), state: { n: n1, x: 0 } };

  const seed = seedOf(l.id);
  const minutes: MinuteBar[] = [];
  const history: number[] = [];
  const trades: Trade[] = [];
  let x = 0;
  let volume = 0;
  let volumeQty = 0;
  let heat = 0;
  // 지난 틱의 기준 가치는 분마다 한 번 계산 (가격 자체는 지금 틱에서 정확히 계산한다)
  let anchorMinute = -1;
  let anchor = 0;
  const band = limitBand(prevClose);
  let price = capped(Math.round(anchorAt(l, inputs, day0)), band);
  for (let n = n0; n <= n1; n++) {
    const t = n * TICK_MS;
    const minute = Math.floor(t / MINUTE) * MINUTE;
    if (n === n1) anchor = anchorAt(l, inputs, t);
    else if (minute !== anchorMinute) {
      anchorMinute = minute;
      anchor = anchorAt(l, inputs, minute);
    }
    const s = step(l, seed, n, x);
    x = s.x;
    const prev = price;
    price = capped(Math.round(anchor * Math.exp(x)), band);
    const turnover = price * s.qty;
    volume += turnover;
    volumeQty += s.qty;
    heat = heat * (1 - HEAT_ALPHA) + turnover * HEAT_ALPHA;
    const bar = minutes[minutes.length - 1];
    if (bar?.t === minute) {
      if (price > bar.high) bar.high = price;
      if (price < bar.low) bar.low = price;
      bar.close = price;
      bar.volume += turnover;
    } else {
      minutes.push({ t: minute, open: prev, high: Math.max(prev, price), low: Math.min(prev, price), close: price, volume: turnover });
    }
    if (n > n1 - MAX_HISTORY) history.push(price);
    if (n > n1 - MAX_TRADES) trades.push({ price, qty: s.qty, at: t });
  }
  return {
    live: { price, prevClose, history: history.length ? history : [price], volume, volumeQty, heat, trades, since: day0, minutes },
    state: { n: n1, x, ...band },
  };
}

// 한 틱 더: n 번째 틱의 흔들림·가격·체결을 계산하고 state 를 그 틱으로 옮긴다
export function advance(l: Listing, state: SimState, n: number, inputs: SimInputs): { price: number; qty: number; at: number } {
  const s = step(l, seedOf(l.id), n, state.x);
  state.n = n;
  state.x = s.x;
  const at = n * TICK_MS;
  return { price: capped(Math.round(anchorAt(l, inputs, at) * Math.exp(s.x)), state), qty: s.qty, at };
}

// 지금 틱의 가격을 다시 계산 (회원 체결·공시가 막 들어왔을 때 다음 틱을 기다리지 않고)
export function priceNow(l: Listing, state: SimState, inputs: SimInputs, now: number): number {
  return capped(Math.round(anchorAt(l, inputs, now) * Math.exp(state.x)), state);
}
