// 시세 표 데이터: 실시간(체결별)·일별. 화면에서 바로 그릴 수 있게 최신순 행으로 만든다.

import { KST_MS, type Listing } from "./data";
import type { Live } from "./market";
import { dailySeries } from "./series";

const TICK_MS = 4000;

export type Dir = 1 | -1 | 0;

export interface TickRow {
  at: number; // 체결 시각(ms)
  price: number; // 체결가
  diff: number; // 전일비 (어제 마감 대비)
  rate: number; // 등락률(%)
  qty: number; // 체결량
  volume: number; // 그 시점까지 오늘 누적 거래량
  dir: Dir; // 직전 체결보다 오름(1)·내림(-1)
  mine: boolean;
}

// 실시간 시세: 최근 체결 최신순.
// 시각이 없는 시드 체결은 첫 실제 체결(없으면 지금)에서 4초씩 거슬러 올라가며 시각을 매긴다.
export function tickRows(live: Live, now: number): TickRow[] {
  const { trades, prevClose } = live;
  const firstTimed = trades.findIndex((t) => t.at !== null);
  const anchor = firstTimed >= 0 ? trades[firstTimed].at! : now;
  const anchorIdx = firstTimed >= 0 ? firstTimed : trades.length;

  let cum = live.volumeQty;
  const rows: TickRow[] = [];
  for (let i = trades.length - 1; i >= 0; i--) {
    const t = trades[i];
    const prev = trades[i - 1];
    rows.push({
      at: t.at ?? anchor - (anchorIdx - i) * TICK_MS,
      price: t.price,
      diff: t.price - prevClose,
      rate: ((t.price - prevClose) / prevClose) * 100,
      qty: t.qty,
      volume: cum,
      dir: !prev || prev.price === t.price ? 0 : t.price > prev.price ? 1 : -1,
      mine: Boolean(t.mine),
    });
    cum -= t.qty;
  }
  return rows;
}

export interface DayRow {
  t: number; // 날짜(ms)
  today: boolean;
  open: number;
  high: number;
  low: number;
  close: number; // 종가 (오늘은 현재가)
  diff: number; // 전일비
  rate: number; // 등락률(%)
  volume: number; // 거래량(주)
}

// 일별 시세: 거래를 시작한 날부터 오늘까지 최신순 (오늘은 실시간 값)
export function dayRows(l: Listing, live: Live): DayRow[] {
  const days = dailySeries(l, live, 365);
  return days
    .map((d, i) => {
      const prevClose = i === 0 ? d.open : days[i - 1].close;
      const today = i === days.length - 1;
      return {
        t: d.t ?? 0,
        today,
        open: d.open,
        high: d.high,
        low: d.low,
        close: d.close,
        diff: d.close - prevClose,
        rate: ((d.close - prevClose) / prevClose) * 100,
        // 과거 거래대금은 종가로 나눠 주식 수로, 오늘은 실제 누적 거래량
        volume: today ? live.volumeQty : Math.round(d.volume / d.close),
      };
    })
    .reverse();
}

// 체결 시각 HH:MM:SS (한국 시간). 4초마다 체결 수십 줄을 다시 그리므로 toLocaleTimeString(부를 때마다 형식 객체를 새로 만든다) 대신 직접
export function timeText(at: number): string {
  const d = new Date(at + KST_MS);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${two(d.getUTCHours())}:${two(d.getUTCMinutes())}:${two(d.getUTCSeconds())}`;
}

// 날짜 YYYY.MM.DD (한국 날짜)
export function dateText(t: number): string {
  const d = new Date(t + KST_MS);
  return `${d.getUTCFullYear()}.${String(d.getUTCMonth() + 1).padStart(2, "0")}.${String(d.getUTCDate()).padStart(2, "0")}`;
}
