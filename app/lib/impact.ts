// 공시·뉴스가 가치에 주는 영향 (서버·브라우저 공용, 순수 함수).
// 공시·호재/악재 뉴스가 나온 순간 가치가 한 번 뛰거나 떨어지고(충격), 그 효과가 SHOCK_FADE_HOURS 동안 서서히 사라진다.
// 같은 시각이면 누가 계산해도 같은 값이라, 모든 화면에서 같은 가격이 나온다.
//   지금 가치   = 기본 가치 × 지금 남아 있는 공시 효과
//   어제 마감가 = 기본 마감가 × 오늘 0시에 남아 있던 공시 효과  → "어제보다" 등락에 오늘 나온 공시가 보인다

import { daysToListing, type Disclosure, type Listing, type Notice } from "./data";

export const SHOCK_FADE_HOURS = 72;
const HOUR = 3600000;

// 자동 공시 종류별 충격 (공시 id 앞부분 → disclosures.ts). 없으면 호재 +2%, 악재 -2%
const KIND_SHOCK: Record<string, number> = {
  top: 0.05, // 박스오피스 1위 등극
  in: 0.03, // 10위권 진입
  aud: 0.02, // 누적 관객 돌파
  out: -0.03, // 10위권 이탈
  ended: -0.04, // 상영·공연 종료 지정
  "delist-warn": -0.03, // 상장 폐지 예고
  closing: -0.02, // 폐막 예정 안내
  // 상태 안내라 가치에 영향 없음 (매일 다시 나오는 공시도 있다)
  listed: 0,
  prelist: 0,
  kept: 0,
};
// 관리자 공시: 호재 +3%, 악재 -3%
const ADMIN_SHOCK = 0.03;
// 실제 뉴스(제목 키워드로 호재·악재 분류): 기사 하나에 ±2%, 기사가 몰려도 뉴스 효과는 모두 합쳐 ±6% 까지
export const NEWS_SHOCK = 0.02;
export const NEWS_CAP = 0.06;

export type ShockSource = "auto" | "admin" | "news";

export function shockOf(d: Disclosure, source: ShockSource = "auto"): number {
  const sign = d.impact === "호재" ? 1 : d.impact === "악재" ? -1 : 0;
  if (source === "admin") return sign * ADMIN_SHOCK;
  if (source === "news") return sign * NEWS_SHOCK;
  return KIND_SHOCK[d.id] ?? KIND_SHOCK[d.id.split("-")[0]] ?? sign * 0.02;
}

// at 시점에 남아 있는 충격 (나온 직후 100% → SHOCK_FADE_HOURS 뒤 0%)
export function shockLeft(d: Disclosure, at: number, source: ShockSource = "auto"): number {
  const age = (at - d.at) / HOUR;
  if (age < 0 || age >= SHOCK_FADE_HOURS) return 0;
  return shockOf(d, source) * (1 - age / SHOCK_FADE_HOURS);
}

// 이 작품의 공시·뉴스가 at 시점에 가치에 주는 배율
export function newsFactor(l: Listing, notices: Notice[], at: number): number {
  let f = 1;
  for (const d of l.disclosures ?? []) f *= 1 + shockLeft(d, at);
  for (const n of notices) if (n.listingId === l.id) f *= 1 + shockLeft(n, at, "admin");
  let news = 1;
  for (const d of l.newsImpacts ?? []) news *= 1 + shockLeft(d, at, "news");
  return f * Math.min(1 + NEWS_CAP, Math.max(1 - NEWS_CAP, news));
}

// 오늘(한국 시간) 0시
function kstDayStart(now: number): number {
  const day = 24 * HOUR;
  return Math.floor((now + 9 * HOUR) / day) * day - 9 * HOUR;
}

// 공시 효과를 반영한 작품 (상장 전 작품은 거래가 없으니 그대로)
export function withNews(l: Listing, notices: Notice[], now = Date.now()): Listing {
  if (daysToListing(l) !== undefined) return l;
  const fNow = newsFactor(l, notices, now);
  const fPrev = newsFactor(l, notices, kstDayStart(now));
  if (fNow === 1 && fPrev === 1) return l;
  const basePrice = Math.round(l.basePrice * fNow);
  return {
    ...l,
    basePrice,
    prevClose: Math.round(l.prevClose * fPrev),
    // 오늘 흐름은 어제 기준으로 옮기고, 마지막에 지금 가치를 이어 붙인다
    history: l.history.map((p) => Math.round(p * fPrev)).concat(basePrice),
  };
}
