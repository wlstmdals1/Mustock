// 차트·투자 지표용 시계열. 과거 일별 시세는 작품 id 로 시드한 결정적 난수라
// 서버/클라이언트에서 같고, 오늘(마지막) 값만 실시간 시세(Live)를 따른다.

import { daysToListing, KST_MS, mulberry32, type Listing } from "./data.ts";
import type { Live, MinuteBar } from "./market";

export type Range = "live" | "1w" | "1m" | "3m" | "1y";

export const RANGES: { key: Range; label: string; days: number }[] = [
  { key: "live", label: "실시간", days: 0 },
  { key: "1w", label: "1주", days: 7 },
  { key: "1m", label: "1개월", days: 30 },
  { key: "3m", label: "3개월", days: 90 },
  { key: "1y", label: "1년", days: 365 },
];

export interface Point {
  label: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number; // 거래대금(원)
  t?: number; // 일별 시세의 날짜(ms) — 주봉·월봉 묶기에 쓴다
}

function seedOf(s: string): number {
  return [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7);
}

function gauss(rnd: () => number): number {
  return (rnd() + rnd() + rnd() + rnd() - 2) / 2;
}

// 거래를 시작한 뒤 지난 일수 (개봉 2주 전부터 거래, 최대 10년 — 연봉으로 볼 수 있게)
export function tradingDays(l: Listing): number {
  const d = l.info.openDay;
  if (d === undefined) return 365;
  return Math.max(5, Math.min(3650, 14 - d));
}

const DAY = 86400000;

// 오늘 0시 기준 n일 전 (같은 날 안에서는 값이 바뀌지 않도록)
// 한국 시간 0시 (해외에서 봐도 하루가 한국 날짜로 나뉘게)
export function dayStart(daysAgo: number): number {
  return Math.floor((Date.now() + KST_MS) / DAY) * DAY - KST_MS - daysAgo * DAY;
}

function dayLabel(daysAgo: number): string {
  const d = new Date(dayStart(daysAgo) + KST_MS);
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()}`;
}

// 과거 일별 캔들: 어제 종가가 prevClose 로 끝나도록 뒤에서 앞으로 생성 (상장 전 작품은 없음)
function pastDaily(l: Listing): Omit<Point, "label">[] {
  if (daysToListing(l) !== undefined) return [];
  const n = tradingDays(l);
  const rnd = mulberry32(seedOf(l.id) ^ 0x5eed);
  const vol = l.sigma * 2.2;
  const pop = (l.info.booking ?? 1) + 1;
  const closes = [l.prevClose];
  for (let i = 1; i < n; i++) closes.unshift(closes[0] / (1 + gauss(rnd) * vol));
  return closes.map((close, i) => {
    const open = i === 0 ? close * (1 + gauss(rnd) * vol) : closes[i - 1] * (1 + gauss(rnd) * vol * 0.3);
    const ret = Math.abs(close / open - 1);
    return {
      open: Math.round(open),
      close: Math.round(close),
      high: Math.round(Math.max(open, close) * (1 + rnd() * vol * 0.6)),
      low: Math.round(Math.min(open, close) * (1 - rnd() * vol * 0.6)),
      volume: Math.round(l.basePrice * pop * 300 * (0.5 + rnd()) * (1 + ret * 25)),
    };
  });
}

// 일별 시세 (마지막 = 오늘, 실시간 반영)
export function dailySeries(l: Listing, live: Live, days: number): Point[] {
  const past = pastDaily(l);
  // 오늘 봉: 오늘 0시부터의 분봉으로 (분봉이 없으면 최근 틱으로)
  const bars = live.minutes ?? [];
  const today: Omit<Point, "label"> = bars.length
    ? {
        open: bars[0].open,
        close: live.price,
        high: Math.max(live.price, ...bars.map((b) => b.high)),
        low: Math.min(live.price, ...bars.map((b) => b.low)),
        volume: live.volume,
      }
    : {
        open: live.history[0] ?? live.prevClose,
        close: live.price,
        high: Math.max(live.price, ...live.history),
        low: Math.min(live.price, ...live.history),
        volume: live.volume,
      };
  const all = [...past, today];
  const shown = all.slice(-Math.min(days, all.length));
  return shown.map((p, i) => ({
    ...p,
    label: dayLabel(shown.length - 1 - i),
    t: dayStart(shown.length - 1 - i),
  }));
}

// 신고가: 오늘 가치가 지난 HIGH_DAYS 일(오늘 빼고) 최고가를 넘었으면 처음 넘은 시각·오늘 최고가·이전 최고가.
// 차트와 같은 일봉(dailySeries)으로 보니 차트에서 보이는 최고가와 같은 기준. 거래한 지 HIGH_DAYS 일이 안 되면 신고가라 하지 않는다.
// 오늘 가치는 브라우저마다 같은 계산이라 누가 봐도 같다 (서버는 오늘 가치를 모른다 — 서버 소식 목록에는 넣지 않는다, news.ts)
export const HIGH_DAYS = 30;
export function highBreak(l: Listing, live: Live): { at: number; high: number; prev: number } | undefined {
  const days = dailySeries(l, live, HIGH_DAYS + 1);
  if (days.length < HIGH_DAYS + 1) return undefined;
  const prev = Math.max(...days.slice(0, -1).map((p) => p.high));
  const high = days[days.length - 1].high;
  if (high <= prev) return undefined;
  const cross = (live.minutes ?? []).find((b) => b.high > prev);
  return { at: cross?.t ?? live.since ?? 0, high, prev };
}

// 오늘 실시간 틱 (4초 간격): 라인 차트용
export function intradaySeries(live: Live): Point[] {
  const n = live.history.length;
  return live.history.map((v, i) => {
    const sec = (n - 1 - i) * 4;
    return {
      label: sec === 0 ? "지금" : sec < 60 ? `${sec}초 전` : `${Math.floor(sec / 60)}분 ${sec % 60}초 전`,
      open: v,
      high: v,
      low: v,
      close: v,
      volume: 0,
    };
  });
}

// ── 분봉 ───────────────────────────────────────────────

const MINUTE = 60000;
const MINUTE_DAYS = 2; // 분봉은 최근 이틀치

// 오늘 0시(since) 이전의 1분 봉: 작품 id 로 시드한 모의 값 (오늘 분봉은 sim.ts 가 모든 화면에 같게 계산한다).
// 어제 마감가(prevClose)로 이어지도록 뒤에서 앞으로 만들고, 그 근처로 조금씩 되돌아오게 해서 이틀 동안 크게 벗어나지 않는다.
// 분마다 일정 확률로 거래가 없는 분(거래대금 0, 가격 그대로)이 섞인다.
function pastMinutes(l: Listing, since: number): MinuteBar[] {
  const end = Math.floor(since / MINUTE) * MINUTE;
  const count = MINUTE_DAYS * 24 * 60;
  if (daysToListing(l) !== undefined) {
    // 상장 전: 거래가 없으니 상장 예정가 그대로
    return Array.from({ length: count }, (_, i) => {
      const p = l.basePrice;
      return { t: end - (count - i) * MINUTE, open: p, high: p, low: p, close: p, volume: 0 };
    });
  }
  const rnd = mulberry32(seedOf(l.id) ^ Math.floor(end / MINUTE));
  const vol = l.sigma * 0.35;
  const pop = (l.info.booking ?? 1) + 1;
  const quiet = Math.max(0.05, 0.35 - pop * 0.02); // 인기 작품일수록 거래 없는 분이 적다
  const out: MinuteBar[] = [];
  let close = l.prevClose;
  for (let i = 1; i <= count; i++) {
    const t = end - i * MINUTE;
    if (rnd() < quiet) {
      out.push({ t, open: close, high: close, low: close, close, volume: 0 });
      continue;
    }
    // 뒤로 만들고 있으므로, 기준가보다 높으면 이전 값(시가)을 더 낮춰야 기준가 쪽으로 되돌아온다
    const ret = gauss(rnd) * vol + 0.002 * Math.log(close / l.prevClose);
    const open = close / (1 + ret);
    out.push({
      t,
      open: Math.round(open),
      close: Math.round(close),
      high: Math.round(Math.max(open, close) * (1 + rnd() * vol * 0.4)),
      low: Math.round(Math.min(open, close) * (1 - rnd() * vol * 0.4)),
      volume: Math.round(close * pop * 40 * (0.4 + rnd())),
    });
    close = open;
  }
  return out.reverse();
}

// 시각은 한국 시간으로 (거래일·출석·예측이 모두 한국 시간이라, 해외에서 봐도 같은 시각이 보이게)
const kstDay = (t: number) => Math.floor((t + KST_MS) / 86400000);

// today = 오늘 (kstDay) — 봉마다 새로 만들지 않게 부르는 쪽에서 한 번
function minuteLabel(t: number, today: number): string {
  const d = new Date(t + KST_MS);
  const hm = `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
  // 오늘이 아닌 날은 날짜를 붙인다 (이틀치라 같은 시각이 두 번 나온다)
  return kstDay(t) === today ? hm : `${d.getUTCMonth() + 1}/${d.getUTCDate()} ${hm}`;
}

// 지난 모의 분봉은 작품·시작 시각이 같으면 늘 같다 → 4초마다 차트를 다시 그릴 때 새로 만들지 않는다
const pastCache = new WeakMap<Listing, { since: number; bars: MinuteBar[] }>();
function pastMinutesCached(l: Listing, since: number): MinuteBar[] {
  const hit = pastCache.get(l);
  if (hit?.since === since) return hit.bars;
  const bars = pastMinutes(l, since);
  pastCache.set(l, { since, bars });
  return bars;
}

// N분 봉 (최근 이틀치): 시작 전은 모의 분봉, 시작 뒤는 실제 틱으로 만든 분봉.
// 틱이 없던 분은 직전 종가 그대로 거래대금 0 인 봉으로 채운 뒤 N분씩 묶는다 (시각 기준으로 정렬)
export function minuteSeries(l: Listing, live: Live, step: number): Point[] {
  const since = live.since ?? Date.now();
  const real = live.minutes ?? [];
  const today = kstDay(Date.now());
  const bars = pastMinutesCached(l, since).concat(real);
  const byT = new Map(bars.map((b) => [b.t, b]));
  const first = bars[0].t;
  const last = Math.floor(Date.now() / MINUTE) * MINUTE;
  const size = step * MINUTE;
  const out: Point[] = [];
  let prevClose = bars[0].open;
  let cur: Point | null = null;
  for (let t = first; t <= last; t += MINUTE) {
    const b = byT.get(t) ?? { t, open: prevClose, high: prevClose, low: prevClose, close: prevClose, volume: 0 };
    prevClose = b.close;
    const start = Math.floor(t / size) * size;
    if (cur && cur.t === start) {
      cur.high = Math.max(cur.high, b.high);
      cur.low = Math.min(cur.low, b.low);
      cur.close = b.close;
      cur.volume += b.volume;
    } else {
      cur = { label: minuteLabel(start, today), t: start, open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume };
      out.push(cur);
    }
  }
  return out;
}

export function seriesFor(l: Listing, live: Live, range: Range): Point[] {
  if (range === "live") return intradaySeries(live);
  return dailySeries(l, live, RANGES.find((r) => r.key === range)!.days);
}

// ── 투자 지표 ──────────────────────────────────────────

// 최근 14일 예매율 추이 (마지막 = 현재 예매율)
export function bookingTrend(l: Listing, days = 14): { label: string; value: number }[] {
  const now = l.info.booking ?? 0;
  const rnd = mulberry32(seedOf(l.id) ^ 0xb00c);
  // 관람평 흐름(시작가 vs 어제 마감)이 좋으면 최근 오름세
  const slope = (l.basePrice >= l.prevClose ? 1 : -1) * 0.03;
  const out = [now];
  for (let i = 1; i < days; i++) out.unshift(Math.max(0.1, out[0] / (1 + slope + (rnd() - 0.5) * 0.12)));
  return out.map((v, i) => ({ label: dayLabel(days - 1 - i), value: Math.round(v * 10) / 10 }));
}

// 관람객 평점 (10점 만점, 모의): 예매율이 높을수록 약간 높게
export function audienceScore(l: Listing): number {
  const r = mulberry32(seedOf(l.id) ^ 0x5c0e)();
  return Math.min(9.8, Math.round((7.4 + r * 1.6 + Math.min(1, (l.info.booking ?? 0) / 15) * 0.6) * 10) / 10);
}

// 관객 1명당 제작사 몫(원): 관람료에서 극장·배급 몫을 뺀 근사값
const SHARE_PER_TICKET = 4300;

export interface Outlook {
  budget?: number; // 제작비(억 원)
  breakEven?: number; // 손익분기 관객 수
  projected?: number; // 최종 관객 예상
  projectedRevenue?: number; // 최종 매출 예상(억 원)
  roi?: number; // 제작비 대비 수익률 예상(%)
}

// 제작비 대비 수익률 예상치 (모의 추정)
export function outlook(l: Listing): Outlook {
  const { budget, audience, booking = 0, openDay = 0, revenue } = l.info;
  if (!budget) return {};
  const breakEven = Math.round((budget * 1e8) / SHARE_PER_TICKET);
  if (l.category === "영화" && audience === undefined && revenue === undefined) {
    return { budget, breakEven }; // 개봉 전
  }
  if (l.category === "영화" && audience !== undefined) {
    // 남은 상영 기간이 길고 예매율이 높을수록 관객이 더 든다 (추가 관객은 최대 +50%)
    const remaining = Math.max(0, 1 - -openDay / 120);
    const projected = Math.round(audience * (1 + Math.min(0.5, (booking / 100) * remaining * 2)));
    return {
      budget,
      breakEven,
      projected,
      projectedRevenue: Math.round((projected * 9500) / 1e8),
      roi: Math.round(((projected * SHARE_PER_TICKET) / (budget * 1e8) - 1) * 100),
    };
  }
  if (revenue !== undefined) {
    // 공연·OTT: 누적 매출의 절반을 제작사 몫으로, 남은 기간 매출을 예매율로 추정
    const projectedRevenue = Math.round(revenue * (1 + booking / 20));
    return {
      budget,
      projectedRevenue,
      roi: Math.round(((projectedRevenue * 0.5) / budget - 1) * 100),
    };
  }
  return { budget };
}
