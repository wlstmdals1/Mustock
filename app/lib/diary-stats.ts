// 관람 일지 계산 (순수 함수): 몇 번째 관람인지, 한 해·한 달 요약, 달력 칸.
// 저장·불러오기는 diary.ts, 화면은 app/diary

import { CATEGORY_COLOR } from "./data.ts";

export type DiaryCategory = "뮤지컬" | "연극" | "영화";

export interface DiaryEntry {
  id: string;
  code: string; // 작품 코드: 공연 mt20id(KOPIS) · 영화 movieCd(KOBIS)
  title: string;
  category: DiaryCategory;
  poster?: string; // KOPIS·TMDB 공식 포스터
  photo?: string; // 직접 올린 사진 (줄여 저장한 data URL) — 있으면 포스터보다 먼저 보여 준다
  date: string; // 본 날 "2026-11-16" (한국 날짜)
  time?: string; // 회차 시각 "19:30"
  venue?: string; // 공연장·극장
  seat?: string; // "1층 C구역 12열 5번"
  cast: string[]; // 그날 본 배우
  price?: number; // 티켓값 (원)
  rating?: number; // 별점 1~10 (화면에는 0.5~5개)
  memo?: string;
  tags?: string[]; // 감정 태그 (EMOTION_TAGS 중 최대 3개)
  color?: string; // 내가 고른 색 (DIARY_COLORS 중 하나). 없으면 분야 기본 색(CATEGORY_COLOR)
  at: number; // 기록한 시각 (같은 날 같은 시각 기록끼리 순서)
}

// 감정 태그 고르는 칩 (최대 3개, firestore.rules 도 같은 목록)
export const EMOTION_TAGS = ["눈물", "소름", "웃참", "심쿵", "먹먹", "벅참", "졸림", "인생작"] as const;
export const TAGS_MAX = 3;

// 내 색 고르기 프리셋 (분야 기본 3색 + 비슷한 채도의 보조 색, firestore.rules 도 같은 목록)
export const DIARY_COLORS = [
  { value: "#9333ea", label: "보라" },
  { value: "#0d9488", label: "청록" },
  { value: "#d97706", label: "앰버" },
  { value: "#db2777", label: "핑크" },
  { value: "#2563eb", label: "파랑" },
  { value: "#16a34a", label: "초록" },
  { value: "#e11d48", label: "로즈" },
  { value: "#64748b", label: "그레이" },
] as const;

// 그날 칸·목록에 쓸 색: 직접 고른 색이 있으면 그 색, 없으면 분야 기본 색
export const entryColor = (e: Pick<DiaryEntry, "category" | "color">): string => e.color ?? CATEGORY_COLOR[e.category];

// 좌석 등급 (자유 입력 글자에서 'VIP'·'R석'처럼 등급+석 꼴만 찾는다 — "C구역"처럼 구역 글자는 등급이 아니라 걸러진다)
const SEAT_GRADE_COLOR: Record<string, string> = { VIP: "#eab308", R: "#9333ea", S: "#0ea5e9", A: "#10b981", B: "#64748b" };
export function seatGrade(seat: string | undefined): { label: string; color: string } | undefined {
  if (!seat) return undefined;
  if (/\bVIP\b/i.test(seat)) return { label: "VIP", color: SEAT_GRADE_COLOR.VIP };
  const m = seat.match(/([SABR])석/);
  return m ? { label: `${m[1]}석`, color: SEAT_GRADE_COLOR[m[1]] } : undefined;
}

// 기념 뱃지: 전체 관람 중 몇 번째인지 기념비적인 수(10회 단위로 촘촘, 큰 수는 듬성듬성)거나, 그해 첫 관람이면
const MILESTONES = [10, 25, 50, 100, 200, 300, 365, 500, 750, 1000, 1500, 2000, 3000];
export function milestoneBadges(entries: DiaryEntry[]): Map<string, string> {
  const badges = new Map<string, string>();
  const sorted = [...entries].sort(byWatched);
  const yearFirst = new Set<string>(); // 이미 '첫 관람' 배지를 준 해
  sorted.forEach((e, i) => {
    const n = i + 1;
    if (MILESTONES.includes(n)) {
      badges.set(e.id, `${n}번째 관람`);
      return;
    }
    const year = e.date.slice(0, 4);
    if (!yearFirst.has(year)) {
      yearFirst.add(year);
      badges.set(e.id, `${year}년 첫 관람`);
    }
  });
  return badges;
}

// 같은 작품: 분야 + 띄어쓰기를 뺀 제목 (지역 순회·시즌이 달라 작품 코드가 달라도 한 작품으로 센다)
export const workKey = (e: Pick<DiaryEntry, "category" | "title">) => `${e.category}|${e.title.replace(/\s+/g, "")}`;

// 본 순서: 날짜 → 회차 시각(없으면 그날 맨 앞) → 기록한 순서
const byWatched = (a: DiaryEntry, b: DiaryEntry) =>
  a.date.localeCompare(b.date) || (a.time ?? "").localeCompare(b.time ?? "") || a.at - b.at;

// 최근에 본 것부터
export function sortRecent(entries: DiaryEntry[]): DiaryEntry[] {
  return [...entries].sort((a, b) => byWatched(b, a));
}

// 기록 id → 그 작품을 몇 번째로 봤는지 (1부터). 회전문 관객의 'n회차'
export function watchRounds(entries: DiaryEntry[]): Map<string, number> {
  const seen = new Map<string, number>();
  const rounds = new Map<string, number>();
  for (const e of [...entries].sort(byWatched)) {
    const n = (seen.get(workKey(e)) ?? 0) + 1;
    seen.set(workKey(e), n);
    rounds.set(e.id, n);
  }
  return rounds;
}

export interface DiarySummary {
  count: number;
  byCategory: Record<DiaryCategory, number>;
  spent: number; // 티켓값 합계 (적은 것만)
  works: number; // 서로 다른 작품 수
  topWork?: { title: string; count: number }; // 가장 많이 본 작품 (2번 이상일 때만)
}

// prefix: "2026" = 그해, "2026-11" = 그달, "" = 전체
export function summarize(entries: DiaryEntry[], prefix: string): DiarySummary {
  const list = entries.filter((e) => e.date.startsWith(prefix));
  const byCategory: Record<DiaryCategory, number> = { 뮤지컬: 0, 연극: 0, 영화: 0 };
  const perWork = new Map<string, { title: string; count: number }>();
  let spent = 0;
  for (const e of list) {
    byCategory[e.category]++;
    spent += e.price ?? 0;
    const k = workKey(e);
    const w = perWork.get(k) ?? { title: e.title, count: 0 };
    w.count++;
    perWork.set(k, w);
  }
  const top = [...perWork.values()].sort((a, b) => b.count - a.count)[0];
  return { count: list.length, byCategory, spent, works: perWork.size, topWork: top && top.count >= 2 ? top : undefined };
}

// 달력: 그달 1일이 있는 주의 일요일부터 6주(42칸). 그달이 아닌 날은 null
export function monthCells(year: number, month: number): (string | null)[] {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const lead = first.getUTCDay();
  const weeks = Math.ceil((lead + days) / 7);
  return Array.from({ length: weeks * 7 }, (_, i) => {
    const d = i - lead + 1;
    return d >= 1 && d <= days ? `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}` : null;
  });
}

// 날짜별 기록 (달력 칸에 포스터를 올린다)
export function byDate(entries: DiaryEntry[]): Map<string, DiaryEntry[]> {
  const map = new Map<string, DiaryEntry[]>();
  for (const e of [...entries].sort(byWatched)) {
    const list = map.get(e.date) ?? [];
    list.push(e);
    map.set(e.date, list);
  }
  return map;
}

// 별점 10단계 → 꽉 찬 별·반쪽 별 개수와 읽어 줄 문장 (화면은 별 아이콘 5개)
export function stars(rating: number): { full: number; half: boolean; label: string } {
  const r = Math.max(1, Math.min(10, Math.round(rating)));
  return { full: Math.floor(r / 2), half: r % 2 === 1, label: `별점 ${r / 2}점` };
}

export interface WorkGroup {
  key: string;
  title: string;
  category: DiaryCategory;
  poster?: string; // 가장 최근 기록의 포스터
  count: number;
  first: string; // 처음 본 날
  last: string; // 마지막으로 본 날
  cast: { name: string; count: number }[]; // 본 배우와 그 배우로 본 횟수 (많은 순)
  entries: DiaryEntry[]; // 최근 순
}

// 작품별 모아 보기: 많이 본 작품부터 (같으면 최근에 본 작품부터)
export function perWork(entries: DiaryEntry[]): WorkGroup[] {
  const groups = new Map<string, DiaryEntry[]>();
  for (const e of entries) groups.set(workKey(e), [...(groups.get(workKey(e)) ?? []), e]);
  return [...groups]
    .map(([key, list]) => {
      const recent = sortRecent(list);
      const cast = new Map<string, number>();
      for (const e of list) for (const name of e.cast) cast.set(name, (cast.get(name) ?? 0) + 1);
      return {
        key,
        title: recent[0].title,
        category: recent[0].category,
        poster: recent.find((e) => e.poster)?.poster,
        count: list.length,
        first: recent[recent.length - 1].date,
        last: recent[0].date,
        cast: [...cast].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "ko")),
        entries: recent,
      };
    })
    .sort((a, b) => b.count - a.count || b.last.localeCompare(a.last));
}

// ── 연말 결산 ──

export interface YearRecap {
  year: number;
  count: number; // 관람 횟수
  works: number; // 서로 다른 작품 수
  repeatWorks: number; // 2번 이상 본 작품 수
  byCategory: Record<DiaryCategory, number>;
  months: number[]; // 1~12월 관람 횟수
  busiestMonth?: { month: number; count: number };
  topWork?: { title: string; category: DiaryCategory; poster?: string; count: number };
  topActor?: { name: string; count: number; works: string[] }; // 가장 많이 만난 배우 (본 작품들)
  actors: number; // 만난 배우 수
  topVenue?: { name: string; count: number };
  spent: number; // 티켓값 합계
  priced: number; // 티켓값을 적은 기록 수
  bestRated?: { title: string; category: DiaryCategory; rating: number; poster?: string };
  first?: DiaryEntry; // 그해 처음 본 작품
  last?: DiaryEntry; // 그해 마지막으로 본 작품
  posters: string[]; // 포스터 (많이 본 작품부터, 작품마다 하나, 9장까지)
}

// 많은 순, 같으면 먼저 나온(최근) 것
const topOf = <T,>(counts: Map<string, { count: number; v: T }>) =>
  [...counts.values()].reduce<{ count: number; v: T } | undefined>((best, c) => (!best || c.count > best.count ? c : best), undefined);

export function yearRecap(all: DiaryEntry[], year: number): YearRecap {
  const list = sortRecent(all.filter((e) => e.date.startsWith(`${year}-`)));
  const s = summarize(list, "");
  const works = perWork(list);
  const months = Array.from({ length: 12 }, () => 0);
  const actors = new Map<string, { count: number; v: { name: string; works: Set<string> } }>();
  const venues = new Map<string, { count: number; v: string }>();
  let priced = 0;
  for (const e of list) {
    months[Number(e.date.slice(5, 7)) - 1]++;
    if (e.price !== undefined) priced++;
    for (const name of new Set(e.cast)) {
      const a = actors.get(name) ?? { count: 0, v: { name, works: new Set<string>() } };
      a.count++;
      a.v.works.add(e.title);
      actors.set(name, a);
    }
    const venue = e.venue?.trim();
    if (venue) venues.set(venue, { count: (venues.get(venue)?.count ?? 0) + 1, v: venue });
  }
  const peak = Math.max(...months);
  const actor = topOf(actors);
  const venue = topOf(venues);
  const rated = list.filter((e) => e.rating !== undefined).reduce<DiaryEntry | undefined>((b, e) => (!b || e.rating! > b.rating! ? e : b), undefined);
  const top = works[0];
  return {
    year,
    count: list.length,
    works: works.length,
    repeatWorks: works.filter((w) => w.count >= 2).length,
    byCategory: s.byCategory,
    months,
    busiestMonth: peak > 0 ? { month: months.indexOf(peak) + 1, count: peak } : undefined,
    topWork: top && { title: top.title, category: top.category, poster: top.poster, count: top.count },
    topActor: actor && { name: actor.v.name, count: actor.count, works: [...actor.v.works] },
    actors: actors.size,
    topVenue: venue && { name: venue.v, count: venue.count },
    spent: s.spent,
    priced,
    bestRated: rated && { title: rated.title, category: rated.category, rating: rated.rating!, poster: rated.poster },
    first: list[list.length - 1],
    last: list[0],
    posters: works.flatMap((w) => (w.poster ? [w.poster] : [])).slice(0, 9),
  };
}

// 결산을 보여 줄 해: 1~2월에는 지난해 기록이 있으면 지난해 (연초에 지난해를 돌아본다), 아니면 올해
export function recapYear(entries: DiaryEntry[], today: string): number {
  const y = Number(today.slice(0, 4));
  const m = Number(today.slice(5, 7));
  return m <= 2 && entries.some((e) => e.date.startsWith(`${y - 1}-`)) ? y - 1 : y;
}

// ── 회전문: 캐스트 조합 · 아직 못 본 캐스트 ──

export interface CastCombo {
  names: string[]; // 그날 본 배우들 (가나다순)
  count: number;
  last: string; // 이 조합으로 마지막으로 본 날
}

// 한 작품의 기록들 → 같은 배우 조합끼리 묶어 많이 본 조합부터 (배우를 안 남긴 기록은 뺀다)
export function castCombos(entries: DiaryEntry[]): CastCombo[] {
  const map = new Map<string, CastCombo>();
  for (const e of entries) {
    const names = [...new Set(e.cast)].sort((a, b) => a.localeCompare(b, "ko"));
    if (!names.length) continue;
    const k = names.join("|");
    const c = map.get(k) ?? { names, count: 0, last: e.date };
    c.count++;
    if (e.date > c.last) c.last = e.date;
    map.set(k, c);
  }
  return [...map.values()].sort((a, b) => b.count - a.count || b.last.localeCompare(a.last));
}

// 출연진 전체 중 아직 한 번도 못 본 배우 (출연진 순서 그대로)
export function unseenCast(fullCast: string[], entries: DiaryEntry[]): string[] {
  const seen = new Set(entries.flatMap((e) => e.cast.map((n) => n.replace(/\s+/g, ""))));
  return [...new Set(fullCast)].filter((n) => !seen.has(n.replace(/\s+/g, "")));
}
