// 서버 전용: 작품 소식 기사. RSS·기사 페이지·사이트맵이 같은 목록을 쓴다.
// - 소식마다 고유 주소(/news/{id})를 갖는다 (RSS 항목 링크가 겹치지 않도록)
// - 발행 시각은 고정: 시드 작품은 기준 시각, 실데이터 작품은 그날 집계 시각에서 '몇 시간 전'
//   (요청할 때마다·날마다 발행일이 바뀌면 검색 엔진이 같은 글을 새 글로 오인한다)

import { ALL_LISTINGS, kstToday, type Listing, type Notice } from "./data";
import type { Live } from "./market";
import { newsFor, type Impact, type NewsKind } from "./feed";
import { currentListings } from "./live";
import { loadNotices } from "./notices-server";
import { PHASE_PRODUCTION_BUILD } from "next/constants";

export interface Article {
  id: string; // {작품 id}-{소식 id}
  listing?: Listing; // 없으면 모든 작품 공시(사이트 공지)
  kind: NewsKind;
  impact: Impact;
  title: string;
  body: string;
  publishedAt: Date;
}

// 시드 작품 소식의 기준 발행 시각 (KST)
const SEED_PUBLISHED = Date.parse("2026-10-26T09:00:00+09:00");

// 실데이터(박스오피스)는 매일 갱신되므로 오늘 09:00 KST 기준
function todayKst9(): number {
  const now = kstToday();
  return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()); // KST 날짜의 09:00 = UTC 00:00
}

// 기사로 내보내는 소식: 작품 소식, 관람평 요약, 개봉·개막 예정 공시, 박스오피스·상장 공시
// (변동성 공시는 시세에 따라 매 순간 바뀌고, 제작비 공시는 작품마다 같은 문구라 뺀다.
//  상장 예정·상장 폐지 예고는 D-day 가 매일 바뀌는 안내라 기사로는 내보내지 않는다)
const EXCLUDE = new Set(["d-vol", "d-budget", "d-prelist", "d-delist-warn"]);

// 작품마다 발행 시각을 0~47시간 엇갈려 피드에 여러 작품·종류의 소식이 섞이게 한다
function staggerHours(id: string): number {
  return Math.abs([...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 17)) % 48;
}

// 관람평 기사 제목: 요약의 첫 문장 (작품마다 다른 제목이 되도록)
function reviewTitle(insight: string | undefined, fallback: string): string {
  const first = insight?.split(/(?<=[.!?요])\s/)[0]?.replace(/[.\s]+$/, "");
  if (!first) return fallback;
  return first.length > 48 ? `${first.slice(0, 47)}…` : first;
}

function bodyFor(l: Listing, kind: NewsKind, body: string | undefined): string {
  if (body) return body;
  const what = l.category === "영화" ? "영화" : `${l.category} 공연`;
  const context = l.info.insight ?? l.synopsis;
  return `${what} ‘${l.title}’ 관련 ${kind} 소식이에요. ${context}`;
}

// 관리자 공시 → 기사. 지금 거래하지 않는 작품의 공시는 뺀다 (작품 화면으로 이어지지 않아서)
function noticeArticles(notices: Notice[], listings: Listing[]): Article[] {
  return notices.flatMap((n) => {
    const listing = n.listingId === ALL_LISTINGS ? undefined : listings.find((l) => l.id === n.listingId);
    if (n.listingId !== ALL_LISTINGS && !listing) return [];
    return [
      {
        id: `notice-${n.id}`,
        listing,
        kind: "공시" as const,
        impact: n.impact,
        title: n.title.replace(/^\[공시\]\s*/, ""), // 종류 표시(공식 발표)가 따로 있어서 제목 머리표는 뺀다
        body: n.body ?? n.title,
        publishedAt: new Date(n.at),
      },
    ];
  });
}

export function articlesFor(listings: Listing[], notices: Notice[] = []): Article[] {
  const liveAnchor = todayKst9();
  const fromListings = listings
    .flatMap((l) => {
      // 기사 내용은 시세와 무관하게 고정되도록 기준가로 만든다
      const live: Live = {
        price: l.basePrice,
        prevClose: l.prevClose,
        history: l.history,
        volume: 0,
        volumeQty: 0,
        heat: 0,
        trades: [],
      };
      const anchor = (l.source ? liveAnchor : SEED_PUBLISHED) - staggerHours(l.id) * 3600_000;
      return newsFor(l, live)
        .filter((n) => !EXCLUDE.has(n.id))
        .map((n) => ({
          id: `${l.id}-${n.id}`,
          listing: l,
          kind: n.kind,
          impact: n.impact,
          title: n.kind === "관람평" ? `관람평 요약 · ${reviewTitle(n.body, "최근 가치에 영향을 준 반응")}` : n.title,
          body: bodyFor(l, n.kind, n.body),
          publishedAt: new Date(n.at ?? anchor - n.hoursAgo * 3600_000),
        }));
    });
  return [...noticeArticles(notices, listings), ...fromListings].sort(
    (a, b) => b.publishedAt.getTime() - a.publishedAt.getTime() || a.id.localeCompare(b.id)
  );
}

// 기사 주소: 관리자 공지는 공지사항 상세, 나머지는 소식 기사
export function articlePath(a: Pick<Article, "id">): string {
  return a.id.startsWith("notice-") ? `/notices/${a.id.slice("notice-".length)}` : `/news/${a.id}`;
}

export async function getArticles(): Promise<Article[]> {
  const [{ listings }, notices] = await Promise.all([currentListings(), loadNotices()]);
  // 빌드 중에는 외부 API 를 부르지 않아 시드 작품(지금 거래하지 않는 극한직업·기생충 등)만 있다 → 그 소식은 내보내지 않는다.
  // 배포 직후 첫 방문이 보는 미리 그린 페이지에 지난 날짜의 엉뚱한 작품 소식이 깔리던 것 (첫 방문이 새로 그리기를 시작한다)
  if (process.env.NEXT_PHASE === PHASE_PRODUCTION_BUILD) return articlesFor([], notices);
  return articlesFor(listings, notices);
}

export async function getArticle(id: string): Promise<Article | undefined> {
  return (await getArticles()).find((a) => a.id === id);
}

// 기사 날짜 표시 (한국 시간)
export function articleDate(d: Date): string {
  return d.toLocaleString("ko-KR", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export const IMPACT_CLASS: Record<Impact, string> = {
  호재: "bg-red-600/10 text-up",
  악재: "bg-blue-600/10 text-down",
  중립: "bg-foreground/10 text-muted",
};
