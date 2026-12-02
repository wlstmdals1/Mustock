// 공시·뉴스·회원 거래가 가치에 주는 영향 (서버·브라우저 공용, 순수 함수).
// 공시·호재/악재 뉴스가 나온 순간 가치가 한 번 뛰거나 떨어지고(충격), 그 효과가 SHOCK_FADE_HOURS 동안 서서히 사라진다.
// 같은 시각이면 누가 계산해도 같은 값이라, 모든 화면에서 같은 가격이 나온다.
//   지금 가치   = 기본 가치 × 지금 남아 있는 공시 효과
//   어제 마감가 = 기본 마감가 × 오늘 0시에 남아 있던 공시 효과  → "어제보다" 등락에 오늘 나온 공시가 보인다

import { daysToListing, type Disclosure, type Listing, type Notice, type TradeFlow } from "./data.ts";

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
  whale: 0, // 회원 거래 소식 (trade-news.ts) — 거래 자체가 이미 회원 거래 효과로 가치를 움직인다
  surge: 0,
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
export function kstDayStart(now: number): number {
  const day = 24 * HOUR;
  return Math.floor((now + 9 * HOUR) / day) * day - 9 * HOUR;
}

// ── 회원 거래 ─────────────────────────────────────────
// 회원이 사면 오르고 팔면 내린다: 발행 지분의 0.1% 를 순매수하면 +1% (발행 10만 주면 100주 → +1%, 시작 잔고를 다 쓰면 대략 이만큼).
// 체결 순간 바로 움직이고, 그 효과가 FLOW_FADE_HOURS 동안 서서히 사라진다.
// 한 건은 FLOW_MAX_QTY 주까지만 세고, 한 회원은 ±5% 까지, 회원 거래 효과는 모두 합쳐 ±15% 까지
// (처음엔 1% → +2%·±3%·±10% 였는데 혼자 사고팔아도 차트에 거의 안 보여 12월 2일 5배로 키웠다)
// (거래 기록은 회원이 직접 쓰므로, 한 사람이 가짜 체결을 쌓아 시세를 끌고 가지 못하게)
export const FLOW_FADE_HOURS = 24;
const FLOW_IMPACT = 10;
const FLOW_MAX_QTY = 2000;
export const FLOW_CAP = 0.15;
export const FLOW_MEMBER_CAP = 0.05;

// 체결 한 건이 그 순간 가치에 주는 충격
export function flowShock(t: TradeFlow, sharesTotal: number): number {
  return ((t.side === "buy" ? 1 : -1) * FLOW_IMPACT * Math.min(t.qty, FLOW_MAX_QTY)) / sharesTotal;
}

// 서버에서 받은 체결과 실시간으로 받은 체결을 합친다 (같은 기록은 한 번만)
export function mergeFlows(a: TradeFlow[] = [], b: TradeFlow[] = []): TradeFlow[] {
  const seen = new Set(a.map((t) => t.id));
  return a.concat(b.filter((t) => !seen.has(t.id)));
}

// at 시점에 회원 거래가 가치에 주는 배율
export function flowFactor(l: Listing, flows: TradeFlow[], at: number): number {
  if (flows.length === 0) return 1; // 틱마다 모든 작품에 불리므로 거래 없는 작품은 바로
  const clamp = (v: number, cap: number) => Math.min(cap, Math.max(-cap, v));
  const byMember = new Map<string, number>();
  for (const t of flows) {
    const age = (at - t.at) / HOUR;
    if (age < 0 || age >= FLOW_FADE_HOURS) continue;
    const who = t.uid ?? t.id;
    byMember.set(who, (byMember.get(who) ?? 0) + flowShock(t, l.sharesTotal) * (1 - age / FLOW_FADE_HOURS));
  }
  let s = 0;
  for (const v of byMember.values()) s += clamp(v, FLOW_MEMBER_CAP);
  return 1 + clamp(s, FLOW_CAP);
}

// 공시·뉴스·회원 거래 효과를 반영한 작품 (상장 전 작품은 거래가 없으니 그대로)
// liveFlows: 서버 목록 이후 실시간으로 받은 회원 체결
export function withNews(l: Listing, notices: Notice[], now = Date.now(), liveFlows: TradeFlow[] = []): Listing {
  if (daysToListing(l) !== undefined) return l;
  const flows = mergeFlows(l.orderFlow, liveFlows);
  const fNow = newsFactor(l, notices, now) * flowFactor(l, flows, now);
  const fPrev = newsFactor(l, notices, kstDayStart(now)) * flowFactor(l, flows, kstDayStart(now));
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

// 오늘 등락을 원인별로 나눈다 ('왜 이 가치?' — "1위인데 왜 떨어지지?"에 답하려고).
// sim.ts 가 가치를 만드는 방식 그대로라 네 몫을 곱하면 정확히 지금 가치 ÷ 어제 마감가가 된다:
//   base  어젯밤 실제 순위로 바뀐 오늘의 기준 (오늘 첫 가치 ÷ 어제 마감가)
//   trend 오늘 순위 방향 (상위권은 하루 동안 오르고, 순위가 낮으면 내린다)
//   news  오늘 나온 공시·뉴스와 회원 거래
//   noise 모의 시장 흔들림 (몇십 분이면 평균으로 돌아온다)
export interface MoveParts {
  total: number; // %
  base: number;
  trend: number;
  news: number;
  noise: number;
}
export function explainMove(p: {
  price: number;
  prevClose: number;
  open: number; // 오늘 첫 가치 (분봉 첫 칸의 시가)
  trendFactor: number; // exp(방향성 × 지난 하루 비율)
  newsNow: number; // 지금 공시·뉴스·회원 거래 배수
  newsDayStart: number; // 오늘 0시의 그 배수
}): MoveParts {
  const total = p.price / p.prevClose;
  const base = p.open / p.prevClose;
  const news = p.newsNow / p.newsDayStart;
  const noise = total / (base * p.trendFactor * news);
  const pc = (f: number) => (f - 1) * 100;
  return { total: pc(total), base: pc(base), trend: pc(p.trendFactor), news: pc(news), noise: pc(noise) };
}
