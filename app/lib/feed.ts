// 뉴스·공시 (모의 데이터) — 뉴스는 작품 정보의 소식을 키워드로 분류하고, 공시는 시세·일정에서 자동 생성한다.
// 아래 '관객 토론' 글의 꼴은 화면을 뺀 뒤(11월 30일) 관리자가 남은 글을 볼 때만 쓴다 (community.ts)

import type { Listing } from "./data";
import type { Live } from "./market";
import type { NewsLink } from "./naver-news";
import type { Notice } from "./data";
import { shockOf } from "./impact";
import { dividendOf } from "./dividends";
import { HIGH_DAYS, highBreak } from "./series";
import { botTrades } from "./bots";

// ── 뉴스·공시 ──────────────────────────────────────────

export type NewsKind = "캐스팅" | "시사회·반응" | "일정" | "흥행" | "관람평" | "공시" | "뉴스";
export type Impact = "호재" | "악재" | "중립";

// 화면에 보이는 이름: 저장 값(공시·호재·악재)은 그대로 두고 증권 말 대신 이렇게 보여 준다
export const IMPACT_LABEL: Record<Impact, string> = { 호재: "좋은 소식", 악재: "아쉬운 소식", 중립: "소식" };
export const kindLabel = (k: NewsKind): string => (k === "공시" ? "공식 발표" : k);

export interface NewsItem {
  id: string;
  kind: NewsKind;
  title: string;
  body?: string;
  impact: Impact;
  hoursAgo: number;
  at?: number; // 실데이터 공시·실제 뉴스의 시각(ms)
  url?: string; // 실제 뉴스: 언론사 원문
  source?: string; // 실제 뉴스: 언론사 주소
  shock?: number; // 공시: 나온 순간 가치에 준 충격 (impact.ts)
  dividend?: number; // 흥행 공시: 보유자에게 준 1주당 배당금 (dividends.ts)
}

function classify(text: string): NewsKind {
  if (/캐스팅|캐스트|라인업|출연/.test(text)) return "캐스팅";
  if (/시사회|반응|관람평|평점|GV|관객과의 대화/.test(text)) return "시사회·반응";
  if (/개봉|개막|공개|일정|연기|투어|종료|마지막|편성|확정|오픈/.test(text)) return "일정";
  return "흥행";
}

// "연기"는 일정이 미뤄질 때만 악재 (배우의 연기·연기력은 아니다)
const POSTPONED = /(?:개봉|개막|공연|상영|일정|시사회|티켓\s*오픈)[^,.…]{0,8}연기|연기\s*(?:결정|됐|돼|된다|되어)/;
// "마지막"은 막을 내릴 때만 ("10월 마지막 주"는 아니다)
const LAST_SHOW = /마지막\s*(?:공연|무대|회차|상영)/;

export function impactOf(text: string): Impact {
  if (/감소|종료|하락|취소|엇갈/.test(text) || POSTPONED.test(text) || LAST_SHOW.test(text)) return "악재";
  if (/매진|돌파|1위|추가|확대|확정|신기록|탈환|재개봉|재상영|앵콜|상위권|오픈/.test(text)) return "호재";
  return "중립";
}

export function newsFor(l: Listing, live: Live): NewsItem[] {
  const items: NewsItem[] = l.info.news.map((title, i) => ({
    id: `n${i}`,
    kind: classify(title),
    title,
    impact: impactOf(title),
    hoursAgo: 2 + i * 7,
  }));

  if (l.info.insight) {
    items.push({
      id: "review",
      kind: "관람평",
      title: "관람평 요약: 최근 가치에 영향을 준 반응",
      body: l.info.insight,
      impact: l.basePrice >= l.prevClose ? "호재" : "악재",
      hoursAgo: 1,
    });
  }

  // ── 실데이터 공시 (박스오피스·상장 상태) ──
  for (const d of l.disclosures ?? []) {
    items.push({
      id: `d-${d.id}`,
      kind: "공시",
      // 저장해 둔 예전 작품 데이터의 공시 제목에는 "[공시] " 머리표와 "종목"이 남아 있다 (다음 갱신 전까지) — 보여 줄 때 정리
      title: d.title.replace(/^\[공시\]\s*/, "").replace("종목 지정", "작품 지정").replace("상장 폐지", "최종 막"),
      body: d.body?.replace(/상장 폐지돼요/g, "최종 막이 내려요").replace(/상장 폐지/g, "최종 막"),
      impact: d.impact,
      hoursAgo: Math.max(0, Math.floor((Date.now() - d.at) / 3600000)),
      at: d.at,
      shock: shockOf(d),
      dividend: dividendOf(d)?.perShare,
    });
  }

  // ── 자동 공시 ──
  const rate = ((live.price - live.prevClose) / live.prevClose) * 100;
  if (Math.abs(rate) >= 3) {
    items.push({
      id: "d-vol",
      kind: "공시",
      title: `흥행 등락 ${rate > 0 ? "+" : ""}${rate.toFixed(1)}% · 변동성 확대 안내`,
      body: "오늘 가치가 크게 움직이고 있어요. 투자 전 관람평과 일정을 함께 확인하세요.",
      impact: rate > 0 ? "호재" : "악재",
      hoursAgo: 0,
    });
  }
  // 신고가 돌파: 오늘 가치가 최근 30일 최고가를 넘었다 (서버 소식 목록에서는 뺀다 — news.ts EXCLUDE)
  // 봇 큰손: 오늘 한 번에 500만 원 넘게 사고판 봇 거래 최근 2건 (모의 시장의 봇 — 가치에는 영향 없음, bots.ts)
  const bigBots = botTrades(l.id, live.minutes ?? [], live.since ?? 0, Infinity)
    .filter((t) => t.qty * t.price >= 5_000_000)
    .slice(-2);
  for (const t of bigBots) {
    const buy = t.side === "buy";
    items.push({
      id: `bot-${t.at}`,
      kind: "흥행",
      title: `봇 큰손 ${buy ? "매수" : "매도"} · 한 번에 ${t.qty.toLocaleString("ko-KR")}주`,
      body: `'${t.bot}'이 한 번에 ${t.qty.toLocaleString("ko-KR")}주(약 ${Math.round((t.qty * t.price) / 10_000).toLocaleString("ko-KR")}만 원)를 ${buy ? "샀어요" : "팔았어요"}. 모의 시장의 봇 거래라 실제 회원 거래가 아니고, 가치에는 영향이 없어요.`,
      impact: "중립",
      hoursAgo: Math.max(0, Math.floor((Date.now() - t.at) / 3600000)),
      at: t.at,
    });
  }
  const hb = highBreak(l, live);
  if (hb) {
    items.push({
      id: "d-high",
      kind: "공시",
      title: `${HIGH_DAYS}일 신고가 돌파`,
      body: `오늘 ${hb.high.toLocaleString("ko-KR")}원까지 올라 최근 ${HIGH_DAYS}일 최고가(${hb.prev.toLocaleString("ko-KR")}원)를 넘었어요.`,
      impact: "호재",
      hoursAgo: Math.max(0, Math.floor((Date.now() - hb.at) / 3600000)),
      at: hb.at,
    });
  }
  const d = l.info.openDay;
  if (d !== undefined && d > 0 && !l.disclosures) {
    items.push({
      id: "d-open",
      kind: "공시",
      title: `${l.category === "영화" ? "개봉" : "개막"} 예정일 안내 (D‑${d})`,
      body: "개봉·개막 전 작품은 기대감만으로 가치가 움직여요. 일정이 미뤄지면 크게 하락할 수 있어요.",
      impact: "중립",
      hoursAgo: 30,
    });
  }
  if (l.info.budget) {
    items.push({
      id: "d-budget",
      kind: "공시",
      title: `제작비 추정치 ${l.info.budget.toLocaleString("ko-KR")}억 원 반영`,
      body: "‘투자 지표’의 손익분기·수익률 예상에 쓰이는 값이에요.",
      impact: "중립",
      hoursAgo: 72,
    });
  }
  return items.sort((a, b) => a.hoursAgo - b.hoursAgo || (b.at ?? 0) - (a.at ?? 0));
}

// 네이버에서 찾은 실제 기사 → 소식 목록 항목 (호재·악재는 제목 키워드로)
export function newsLinkItems(links: NewsLink[]): NewsItem[] {
  return links.map((n) => {
    const impact = impactOf(n.title);
    return {
      id: `r-${n.id}`,
      kind: "뉴스",
      title: n.title,
      body: n.summary,
      impact,
      hoursAgo: Math.max(0, Math.floor((Date.now() - n.at) / 3600000)),
      at: n.at,
      url: n.url,
      source: n.source,
      // 제목에 작품명이 있는 기사만 가치에 반영된다 (live.ts attachNewsImpacts 와 같은 기준)
      shock: n.headline ? shockOf({ id: n.id, at: n.at, title: n.title, impact }, "news") : undefined,
    };
  });
}

// 관리자가 쓴 공시 → 소식 목록 항목
export function noticeItems(notices: Notice[]): NewsItem[] {
  return notices.map((n) => ({
    id: `a-${n.id}`,
    kind: "공시",
    title: n.title.replace(/^\[공시\]\s*/, ""), // 종류(공식 발표)가 따로 보여서 제목 머리표는 뺀다
    body: n.body,
    impact: n.impact,
    hoursAgo: Math.max(0, Math.floor((Date.now() - n.at) / 3600000)),
    at: n.at,
    source: "운영자",
    shock: shockOf(n, "admin"),
  }));
}

export function agoText(hours: number): string {
  if (hours < 1) return "방금";
  if (hours < 24) return `${hours}시간 전`;
  return `${Math.floor(hours / 24)}일 전`;
}

// ── 관객 토론 (예전 글의 꼴) ──────────────────────────────

export type Stance = "up" | "down" | null;

export interface Post {
  id: string;
  uid?: string; // 회원 글 (없으면 모의 투자자 글)
  author: string;
  holding: number; // 글쓴이 보유 수량 (0 = 미보유)
  stance: Stance;
  text: string;
  title?: string; // 글쓴이 대표 칭호 (글을 쓸 때 기준)
  likes: number;
  at: number; // 작성 시각(ms)
}

export function timeAgo(at: number, now: number): string {
  const s = Math.max(0, Math.floor((now - at) / 1000));
  if (s < 10) return "방금";
  if (s < 60) return `${s}초 전`;
  if (s < 3600) return `${Math.floor(s / 60)}분 전`;
  if (s < 86400) return `${Math.floor(s / 3600)}시간 전`;
  return `${Math.floor(s / 86400)}일 전`;
}
