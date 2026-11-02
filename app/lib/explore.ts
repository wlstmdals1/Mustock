// 작품 탐색 규칙: 테마 큐레이션, 상세 필터, 검색. 화면과 분리된 순수 함수 모음.

import { daysToListing, statusText, type Listing, type Rating } from "./data";
import type { Live } from "./market";

// ── 상태·표시 ──────────────────────────────────────────

// 홈 '개봉·개막 예정'과 같은 기준: 상태가 정해진 실데이터는 상태로, 샘플 작품은 개봉·개막일로
export function isUpcoming(l: Listing): boolean {
  return l.status ? daysToListing(l) !== undefined : (l.info.openDay ?? 0) > 0;
}

// 지금 극장·무대에서 볼 수 있는 작품. 상태가 정해진 실데이터는 그 상태로, 샘플 작품은 개봉·개막일로 판단
const isShowing = (l: Listing) => (l.status ? l.status === "상영 중" : !isUpcoming(l));

// 목록의 작은 상태 글씨: "개봉 D-9" / "상영 종료" / "공연 종료" / "명작" (상영 중·공연 중은 없음)
export function statusLabel(l: Listing): string | undefined {
  const dday = daysToListing(l);
  if (dday !== undefined) return `${l.category === "영화" ? "개봉" : "개막"} D-${dday}`;
  return l.status && l.status !== "상영 중" ? statusText(l) : undefined;
}

// "D-9" / "개봉 41일째" / "개막 6일째" / 1년 넘은 작품은 "2014년 개봉"
export function openLabel(l: Listing): string {
  const d = l.info.openDay;
  if (d === undefined) return "-";
  if (d > 0) return `D-${d}`;
  const verb = l.category === "영화" ? "개봉" : "개막";
  if (d <= -365) return `${new Date(Date.now() + d * 86400000).getFullYear()}년 ${verb}`;
  return `${verb} ${1 - d}일째`;
}

export const RATING_LABEL: Record<Rating, string> = {
  전체: "전체관람가",
  "12세": "12세 이상",
  "15세": "15세 이상",
  "19세": "청소년 관람불가",
};

// 등급 동그라미 배경 (흰 11px 글자가 4.5:1 을 넘도록 등급 색 계열에서 진한 쪽)
export const RATING_COLOR: Record<Rating, string> = {
  전체: "#15803d",
  "12세": "#2563eb",
  "15세": "#b45309",
  "19세": "#dc2626",
};

export function changeRate(live: Live): number {
  return ((live.price - live.prevClose) / live.prevClose) * 100;
}

// ── 테마 큐레이션 ──────────────────────────────────────

export const TEN_MILLION = 10_000_000;

export type ThemeKey =
  | "all"
  | "now"
  | "upcoming"
  | "ended"
  | "classic"
  | "hot-musical"
  | "ten-million"
  | "mania";

export interface Theme {
  key: ThemeKey;
  label: string;
  desc: string;
  match: (l: Listing) => boolean;
}

export const THEMES: Theme[] = [
  { key: "all", label: "전체 작품", desc: "개봉 전부터 막 내린 작품까지 모두", match: () => true },
  {
    key: "now",
    label: "현재 상영·공연작",
    desc: "극장·무대에서 지금 만날 수 있는 작품",
    match: isShowing,
  },
  {
    key: "upcoming",
    label: "개봉·개막 예정작",
    desc: "개봉·개막일에 상장하는 기대작 (그 전엔 거래 불가)",
    match: isUpcoming,
  },
  {
    key: "ended",
    label: "상영·공연 종료작",
    desc: "극장·무대에서 내려와 서서히 차분해지는 작품",
    match: (l) => l.status === "상영 종료",
  },
  {
    key: "classic",
    label: "역대 명작",
    desc: "천만 관객을 넘긴 흥행작, 우량주처럼 안정적",
    match: (l) => l.status === "명작",
  },
  {
    key: "hot-musical",
    label: "화제의 뮤지컬",
    desc: "에디터가 고른 요즘 가장 뜨거운 무대",
    match: (l) => l.category === "뮤지컬" && l.info.tags.includes("화제"),
  },
  {
    key: "ten-million",
    label: "천만 관객 도전작",
    desc: "누적 300만 관객을 넘어 천만을 향해 가는 영화",
    match: (l) =>
      l.category === "영화" &&
      isShowing(l) &&
      (l.info.audience ?? 0) >= 3_000_000 &&
      (l.info.audience ?? 0) < TEN_MILLION,
  },
  {
    key: "mania",
    label: "마니아 연극",
    desc: "재관람 관객이 지키는 대학로 스테디셀러",
    match: (l) => l.category === "연극" && l.info.tags.includes("마니아"),
  },
];

export function getTheme(key: string | null | undefined): Theme {
  return THEMES.find((t) => t.key === key) ?? THEMES[0];
}

// ── 상세 필터 ──────────────────────────────────────────

export type OpenBucket = "upcoming" | "1m" | "6m" | "old";

export const OPEN_BUCKETS: { key: OpenBucket; label: string }[] = [
  { key: "upcoming", label: "개봉·개막 예정" },
  { key: "1m", label: "최근 1개월" },
  { key: "6m", label: "1~6개월 전" },
  { key: "old", label: "6개월 이상" },
];

function openBucket(l: Listing): OpenBucket | undefined {
  const d = l.info.openDay;
  if (d === undefined) return undefined;
  if (d > 0) return "upcoming";
  if (d >= -30) return "1m";
  if (d >= -180) return "6m";
  return "old";
}

export interface Filters {
  genres: string[];
  cast: string[];
  directors: string[];
  producers: string[];
  open: OpenBucket[];
  ratings: Rating[];
}

export const EMPTY_FILTERS: Filters = {
  genres: [],
  cast: [],
  directors: [],
  producers: [],
  open: [],
  ratings: [],
};

export function activeFilterCount(f: Filters): number {
  return Object.values(f).reduce((n, v: unknown[]) => n + v.length, 0);
}

// 같은 항목 안은 OR(하나라도 해당), 항목끼리는 AND
export function matchFilters(l: Listing, f: Filters): boolean {
  const i = l.info;
  const any = <T,>(sel: T[], has: (v: T) => boolean) => sel.length === 0 || sel.some(has);
  return (
    any(f.genres, (g) => i.genres.includes(g)) &&
    any(f.cast, (c) => i.cast.includes(c)) &&
    any(f.directors, (d) => i.director === d) &&
    any(f.producers, (p) => i.producer === p) &&
    any(f.open, (b) => openBucket(l) === b) &&
    any(f.ratings, (r) => i.rating === r)
  );
}

// 필터 선택지: 현재 작품들에 실제로 있는 값만, 많이 등장하는 순
export function filterOptions(listings: Listing[]) {
  const count = (values: (string | undefined)[]) => {
    const m = new Map<string, number>();
    for (const v of values) if (v && v !== "미정") m.set(v, (m.get(v) ?? 0) + 1);
    return [...m.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "ko"))
      .map(([value, n]) => ({ value, n }));
  };
  return {
    genres: count(listings.flatMap((l) => l.info.genres)),
    cast: count(listings.flatMap((l) => l.info.cast)),
    directors: count(listings.map((l) => l.info.director)),
    producers: count(listings.map((l) => l.info.producer)),
  };
}

// ── 검색 ───────────────────────────────────────────────

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, "");

// 작품명·코드·배우·감독·제작사·장르 중 하나라도 포함하면 일치
export function matchQuery(l: Listing, q: string): boolean {
  const k = norm(q);
  if (!k) return true;
  const i = l.info;
  return [l.title, l.ticker, i.director, i.producer, ...i.cast, ...i.genres].some(
    (s) => s !== undefined && norm(s).includes(k)
  );
}

// 검색 결과 옆에 "왜 걸렸는지" 보여줄 문구 (배우·감독으로 찾았을 때)
export function matchReason(l: Listing, q: string): string | null {
  const k = norm(q);
  if (!k || norm(l.title).includes(k)) return null;
  const actor = l.info.cast.find((c) => norm(c).includes(k));
  if (actor) return `출연 ${actor}`;
  if (l.info.director && norm(l.info.director).includes(k)) return `감독·연출 ${l.info.director}`;
  if (l.info.producer && norm(l.info.producer).includes(k)) return `제작 ${l.info.producer}`;
  return null;
}
