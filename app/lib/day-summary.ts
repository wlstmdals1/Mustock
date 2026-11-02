// 오늘 하루 가치 흐름 요약 (순수 함수): 오늘(한국 시간 0시부터) 분봉으로 최고·최저와 그 때, 한 줄 설명.
// 작품 화면 머리글의 문장, 1일 범위 막대(머리글·폰 '왜 이 가치?'·내 계좌)가 같은 값을 쓴다

import type { MinuteBar } from "./market.tsx";
import { kstDayStart } from "./impact.ts";

export const QUIET_PCT = 0.5; // 하루 폭(최고 - 최저)이 어제 마감가의 0.5% 안이면 '조용한 날'
const HOUR = 3600000;

export interface DaySummary {
  high: number;
  low: number;
  text: string;
}

function partOfDay(t: number): string {
  const h = new Date(t + 9 * HOUR).getUTCHours();
  return h < 6 ? "새벽" : h < 12 ? "오전" : h < 18 ? "오후" : "저녁";
}

function rate(p: number, base: number): string {
  const r = Math.round(((p - base) / base) * 1000) / 10;
  return `${r > 0 ? "+" : ""}${(r || 0).toFixed(1)}%`;
}

// minutes: 오래된 것 → 최신. 자정을 넘긴 화면에는 어제 분봉도 남아 있어서 마지막 분봉의 날짜로 오늘을 자른다
export function daySummary(minutes: MinuteBar[], price: number, prevClose: number): DaySummary | undefined {
  const last = minutes[minutes.length - 1];
  if (!last || !prevClose) return undefined;
  const day0 = kstDayStart(last.t);
  let [high, low, highAt, lowAt] = [price, price, last.t, last.t];
  for (const m of minutes) {
    if (m.t < day0) continue;
    if (m.high > high) [high, highAt] = [m.high, m.t];
    if (m.low < low) [low, lowAt] = [m.low, m.t];
  }
  // 지금 등락률은 바로 위 가격 줄에 있으니 빼고 짧게 — 사이드 탭을 펼쳐 좁아진 머리글에서도 한 줄에 들어가게
  const hi = `${partOfDay(highAt)} 최고 ${rate(high, prevClose)}`;
  const lo = `${partOfDay(lowAt)} 최저 ${rate(low, prevClose)}`;
  const text =
    ((high - low) / prevClose) * 100 < QUIET_PCT
      ? "오늘은 큰 움직임이 없어요"
      : price >= high
        ? `오늘 ${lo} → 지금이 최고`
        : price <= low
          ? `오늘 ${hi} → 지금이 최저`
          : `오늘 ${highAt <= lowAt ? `${hi} → ${lo}` : `${lo} → ${hi}`}`;
  return { high, low, text };
}
