// 차트·투자 지표용 시계열. 과거 일별 시세는 작품 id 로 시드한 결정적 난수라
// 서버/클라이언트에서 같고, 오늘(마지막) 값만 실시간 시세(Live)를 따른다.

import { mulberry32, type Listing } from "./data";
import type { Live } from "./market";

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

// 거래를 시작한 뒤 지난 일수 (개봉 2주 전부터 거래, 최대 1년)
export function tradingDays(l: Listing): number {
  const d = l.info.openDay;
  if (d === undefined) return 365;
  return Math.max(5, Math.min(365, 14 - d));
}

const DAY = 86400000;

// 오늘 0시 기준 n일 전 (같은 날 안에서는 값이 바뀌지 않도록)
function dayStart(daysAgo: number): number {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime() - daysAgo * DAY;
}

function dayLabel(daysAgo: number): string {
  const d = new Date(dayStart(daysAgo));
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

// 과거 일별 캔들: 어제 종가가 prevClose 로 끝나도록 뒤에서 앞으로 생성
function pastDaily(l: Listing): Omit<Point, "label">[] {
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
  const today: Omit<Point, "label"> = {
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
