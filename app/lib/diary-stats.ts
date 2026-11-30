// 관람 일지 계산 (순수 함수): 몇 번째 관람인지, 한 해·한 달 요약, 달력 칸.
// 저장·불러오기는 diary.ts, 화면은 app/diary


export type DiaryCategory = "뮤지컬" | "연극" | "영화";

export interface DiaryEntry {
  id: string;
  code: string; // 작품 코드: 공연 mt20id(KOPIS) · 영화 movieCd(KOBIS)
  title: string;
  category: DiaryCategory;
  poster?: string; // KOPIS·TMDB 공식 포스터
  photo?: string; // 예전에 기록 안에 바로 넣은 사진 (data URL). 지금은 큰 사진을 따로(diaryPhotos) 두고 기록에는 thumb 만
  thumb?: string; // 직접 올린 사진의 작은 썸네일 (data URL) — 있으면 포스터보다 먼저 보여 준다
  date: string; // 본 날 "2026-11-16" (한국 날짜)
  time?: string; // 공연·상영 시각 "19:30"
  venue?: string; // 공연장·극장
  seat?: string; // "1층 C구역 12열 5번"
  cast: string[]; // 그날 본 배우
  price?: number; // 티켓값 (원)
  rating?: number; // 별점 1~10 (화면에는 0.5~5개)
  memo?: string;
  tags?: string[]; // 감정 태그 (EMOTION_TAGS 중 최대 3개)
  color?: string; // 내가 고른 색 (DIARY_COLORS 중 하나). 없으면 다이어리 분야 색(DIARY_CATEGORY_COLOR)
  at: number; // 기록한 시각 (같은 날 같은 시각 기록끼리 순서)
}

// 예매한 공연 (아직 보지 않은 날짜): 관람 기록과 따로 둔다 — 회차·결산·통계에 섞이지 않게.
// 그날이 지나면 별점·메모를 채워 관람 기록으로 바꾼다 (diary.ts users/{uid}/diaryPlans)
export interface DiaryPlan {
  id: string;
  code: string;
  title: string;
  category: DiaryCategory;
  poster?: string;
  date: string;
  time?: string;
  venue?: string;
  seat?: string;
  cast: string[];
  price?: number;
  memo?: string;
  at: number;
}

// 오늘부터 며칠 남았는지 (0 = 오늘, 음수 = 지났다)
export function daysUntil(date: string, today: string): number {
  return Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
}

// 홈 맨 위 순서: 날짜가 지났는데 아직 기록하지 않은 예매 먼저(오래된 것부터), 그다음 가까운 날부터
export function sortPlans(plans: DiaryPlan[], today: string): DiaryPlan[] {
  const key = (p: DiaryPlan) => `${p.date}${p.time ?? ""}`;
  const past = plans.filter((p) => p.date < today).sort((a, b) => key(a).localeCompare(key(b)));
  const coming = plans.filter((p) => p.date >= today).sort((a, b) => key(a).localeCompare(key(b)));
  return [...past, ...coming];
}

// 감정 태그 고르는 칩 (최대 3개, firestore.rules 도 같은 목록)
export const EMOTION_TAGS = ["눈물", "소름", "웃참", "심쿵", "먹먹", "벅참", "졸림", "인생작"] as const;
export const TAGS_MAX = 3;

// 내 색 고르기 프리셋: 티켓 금빛과 어울리는 차분한 따뜻한 색 (firestore.rules 도 같은 목록).
// 시세 색(빨강·파랑)과 분야 색(보라·청록·앰버)은 빼서 뜻이 섞이지 않게, 모두 어두운 바탕에서 글자로도 읽히는 밝기
export const DIARY_COLORS = [
  { value: "#e0b75a", label: "금빛" },
  { value: "#e8a87c", label: "살구" },
  { value: "#d4949a", label: "장미" },
  { value: "#b5b26a", label: "올리브" },
  { value: "#8fb39a", label: "세이지" },
  { value: "#c9b79c", label: "모래" },
  { value: "#b08463", label: "밤색" },
] as const;

// 예전 색 → 가장 가까운 새 색 (이미 고른 색이 사라지지 않게 읽을 때 바꿔 보여 주고, 고쳐 저장하면 새 색으로 남는다)
const LEGACY_COLORS: Record<string, string> = {
  "#9333ea": "#d4949a",
  "#0d9488": "#8fb39a",
  "#d97706": "#e0b75a",
  "#db2777": "#d4949a",
  "#2563eb": "#8fb39a",
  "#16a34a": "#b5b26a",
  "#e11d48": "#e8a87c",
  "#64748b": "#c9b79c",
};
export function diaryColor(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  const c = LEGACY_COLORS[v] ?? v;
  return DIARY_COLORS.some((x) => x.value === c) ? c : undefined;
}

// 다이어리의 분야 색: 증권의 분야 색(보라·청록·앰버) 대신 티켓 금빛과 어울리는 같은 계열 (DIARY_COLORS 안에서, 금빛은 강조색이라 뺀다).
// 포스터 대신 그리는 칸·분야 점·요약·공유 그림이 모두 이 색
export const DIARY_CATEGORY_COLOR: Record<DiaryCategory, string> = { 뮤지컬: "#d4949a", 연극: "#8fb39a", 영화: "#e8a87c" };

// 그날 칸·목록에 쓸 색: 직접 고른 색이 있으면 그 색, 없으면 다이어리 분야 색
export const entryColor = (e: Pick<DiaryEntry, "category" | "color">): string => e.color ?? DIARY_CATEGORY_COLOR[e.category];

// 회전문 도장판 한 칸의 단계: 0 못 봄 · 1 한두 번(금빛 고리) · 2 세네 번(꽉 찬 금빛) · 3 다섯 번 이상(꽉 찬 금빛 + 바깥 고리 + 별)
export const stampTier = (count: number): 0 | 1 | 2 | 3 => (count >= 5 ? 3 : count >= 3 ? 2 : count >= 1 ? 1 : 0);

// 좌석 등급 (자유 입력 글자에서 'VIP'·'R석'처럼 등급+석 꼴만 찾는다 — "C구역"처럼 구역 글자는 등급이 아니라 걸러진다)
// 색은 포스터 카드 등급과 같은 말: A석 회색 · S석 은색 · R석 붉은 막 · VIP석 금빛
const SEAT_GRADE_COLOR: Record<string, string> = { VIP: "#e0b75a", R: "#f0a0a0", S: "#d4d4d8", A: "#a1a1aa", B: "#a1a1aa" };
export function seatGrade(seat: string | undefined): { label: string; color: string } | undefined {
  if (!seat) return undefined;
  if (/\bVIP\b/i.test(seat)) return { label: "VIP", color: SEAT_GRADE_COLOR.VIP };
  const m = seat.match(/([SABR])석/);
  return m ? { label: `${m[1]}석`, color: SEAT_GRADE_COLOR[m[1]] } : undefined;
}

// 기념 도장 (기록 하나에 하나, 본 순서대로 센다). 겹치면 위에 있는 것:
//   전체 관람 중 기념비적인 수(10회 단위로 촘촘, 큰 수는 듬성듬성) '통산 100번째' (꼬리표의 작품 회차와 헷갈리지 않게 '통산')
//   같은 작품 5·10·20…회차 '회전문 기념' (숫자는 꼬리표가 이미 크게 보여 줘서 되풀이하지 않는다) · 같은 배우를 본 횟수 '옥주현 5번째'
//   처음 보는 분야 '첫 연극' (맨 처음 기록은 빼고 — 그건 '그해 첫 관람') · 그해 첫 관람
const MILESTONES = [10, 25, 50, 100, 200, 300, 365, 500, 750, 1000, 1500, 2000, 3000];
const STEP_MILESTONES = [5, 10, 20, 30, 50, 100, 150, 200];
const short = (name: string) => (name.length > 5 ? `${name.slice(0, 4)}…` : name); // 도장 칸이 좁다
export function milestoneBadges(entries: DiaryEntry[]): Map<string, string> {
  const badges = new Map<string, string>();
  const years = new Set<string>();
  const categories = new Set<DiaryCategory>();
  const works = new Map<string, number>();
  const actors = new Map<string, number>();
  [...entries].sort(byWatched).forEach((e, i) => {
    const n = i + 1;
    const round = (works.get(workKey(e)) ?? 0) + 1;
    works.set(workKey(e), round);
    // 같은 날 여러 배우가 기념 수에 닿으면 더 많이 본 배우
    let actor: { name: string; count: number } | undefined;
    for (const name of new Set(e.cast)) {
      const k = name.replace(/\s+/g, "");
      const c = (actors.get(k) ?? 0) + 1;
      actors.set(k, c);
      if (STEP_MILESTONES.includes(c) && (!actor || c > actor.count)) actor = { name, count: c };
    }
    const newCategory = i > 0 && !categories.has(e.category);
    categories.add(e.category);
    const year = e.date.slice(0, 4);
    const newYear = !years.has(year);
    years.add(year);
    const badge = MILESTONES.includes(n)
      ? `통산 ${n}번째`
      : STEP_MILESTONES.includes(round)
        ? "회전문 기념"
        : actor
          ? `${short(actor.name)} ${actor.count}번째`
          : newCategory
            ? `첫 ${e.category}`
            : newYear
              ? `${year}년 첫 관람`
              : undefined;
    if (badge) badges.set(e.id, badge);
  });
  return badges;
}

// 일지 검색: 작품 이름·배우·공연장·좌석·메모에 검색어가 들어간 기록 (띄어쓰기·대소문자 무시, 낱말이 여럿이면 모두 들어간 것만). 최근 본 순
export function searchEntries(entries: DiaryEntry[], query: string): DiaryEntry[] {
  const squash = (t: string) => t.toLowerCase().replace(/\s+/g, "");
  const words = query.split(/\s+/).map(squash).filter(Boolean);
  if (!words.length) return [];
  return sortRecent(entries.filter((e) => {
    const hay = squash([e.title, ...e.cast, e.venue ?? "", e.seat ?? "", e.memo ?? ""].join("|"));
    return words.every((w) => hay.includes(w));
  }));
}

// '1년 전 오늘': 지난해들의 같은 날 본 기록 (최근 해부터). 윤년이 아닌 해 2월 28일에는 2월 29일 기록도
export function onThisDay(entries: DiaryEntry[], today: string): { years: number; entry: DiaryEntry }[] {
  const year = Number(today.slice(0, 4));
  const md = today.slice(5);
  const leap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  const days = md === "02-28" && !leap(year) ? ["02-28", "02-29"] : [md];
  return sortRecent(entries.filter((e) => Number(e.date.slice(0, 4)) < year && days.includes(e.date.slice(5)))).map((entry) => ({
    years: year - Number(entry.date.slice(0, 4)),
    entry,
  }));
}

// 기록 창 자동완성: 지난 기록에서 쓴 공연장·좌석·배우 (같은 작품·같은 공연장에서 쓴 것 먼저, 그다음 많이 쓴 순)
export interface EntrySuggestions {
  venues: string[];
  seats: string[];
  cast: string[];
  sameWork: boolean; // 같은 작품을 본 기록이 있어 그 작품 배우가 앞에 왔는지
}
export function entrySuggestions(
  entries: DiaryEntry[],
  now: { title: string; category: DiaryCategory; venue?: string },
  max = { venues: 20, seats: 20, cast: 12 }
): EntrySuggestions {
  const byFreq = (values: (string | undefined)[]) => {
    const n = new Map<string, number>();
    for (const v of values) {
      const t = v?.trim();
      if (t) n.set(t, (n.get(t) ?? 0) + 1);
    }
    return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "ko")).map(([v]) => v);
  };
  const first = (preferred: string[], rest: string[], limit: number) => [...new Set([...preferred, ...rest])].slice(0, limit);
  const key = now.title.trim() ? workKey(now) : null;
  const same = key ? entries.filter((e) => workKey(e) === key) : [];
  const venue = now.venue?.trim();
  const atVenue = venue ? entries.filter((e) => e.venue?.trim() === venue) : [];
  return {
    venues: first(byFreq(same.map((e) => e.venue)), byFreq(entries.map((e) => e.venue)), max.venues),
    seats: first(byFreq(atVenue.map((e) => e.seat)), byFreq(entries.map((e) => e.seat)), max.seats),
    cast: first(byFreq(same.flatMap((e) => e.cast)), byFreq(entries.flatMap((e) => e.cast)), max.cast),
    sameWork: same.some((e) => e.cast.length > 0),
  };
}

// 기록 창 포스터 자동으로 찾기 (외부 요청 없이): 같은 작품의 지난 기록 포스터 먼저, 없으면 뮤즈증권 작품 목록(이미 받아 둔 것)의 포스터
export function findPoster(
  entries: Pick<DiaryEntry, "title" | "category" | "poster" | "date" | "time" | "at">[],
  listings: { title: string; category: DiaryCategory; poster?: string }[],
  now: { title: string; category: DiaryCategory }
): { url: string; from: "past" | "stock" } | undefined {
  if (!now.title.trim()) return undefined;
  const key = workKey(now);
  const past = entries
    .filter((e) => e.poster && workKey(e) === key)
    .sort((a, b) => b.date.localeCompare(a.date) || (b.time ?? "").localeCompare(a.time ?? "") || b.at - a.at)[0];
  if (past?.poster) return { url: past.poster, from: "past" };
  const listed = listings.find((l) => l.poster && workKey(l) === key);
  return listed?.poster ? { url: listed.poster, from: "stock" } : undefined;
}

// 같은 작품: 분야 + 띄어쓰기를 뺀 제목 (지역 순회·시즌이 달라 작품 코드가 달라도 한 작품으로 센다)
export const workKey = (e: Pick<DiaryEntry, "category" | "title">) => `${e.category}|${e.title.replace(/\s+/g, "")}`;

// ── 시즌 도전: 이번 계절·올해의 정해진 목표를 기록에서 바로 센다 (따로 저장하지 않는다) ──
export type Season = "봄" | "여름" | "가을" | "겨울";
export interface Challenge {
  id: string;
  title: string; // 칸 이름 ("3편", "세 분야 모두")
  goal: number;
  progress: number; // goal 을 넘지 않게
  done: boolean;
}
export interface Challenges {
  season: Season;
  seasonEnd: string; // 이번 계절 마지막 날 "2026-11-30"
  year: number;
  seasonal: Challenge[];
  yearly: Challenge[];
}

// 계절: 봄 3~5월 · 여름 6~8월 · 가을 9~11월 · 겨울 12~다음 해 2월
export function seasonOf(date: string): { season: Season; start: string; end: string } {
  const [y, m] = date.split("-").map(Number);
  if (m >= 3 && m <= 5) return { season: "봄", start: `${y}-03-01`, end: `${y}-05-31` };
  if (m >= 6 && m <= 8) return { season: "여름", start: `${y}-06-01`, end: `${y}-08-31` };
  if (m >= 9 && m <= 11) return { season: "가을", start: `${y}-09-01`, end: `${y}-11-30` };
  const sy = m === 12 ? y : y - 1;
  const febEnd = new Date(Date.UTC(sy + 1, 2, 0)).getUTCDate(); // 윤년이면 29
  return { season: "겨울", start: `${sy}-12-01`, end: `${sy + 1}-02-${febEnd}` };
}

export function challenges(entries: DiaryEntry[], today: string): Challenges {
  const s = seasonOf(today);
  const year = Number(today.slice(0, 4));
  const inSeason = entries.filter((e) => e.date >= s.start && e.date <= today);
  const inYear = entries.filter((e) => e.date.startsWith(`${year}-`) && e.date <= today);
  const kinds = (list: DiaryEntry[]) => new Set(list.map((e) => e.category)).size;
  const mostSame = (list: DiaryEntry[]) => {
    const n = new Map<string, number>();
    for (const e of list) n.set(workKey(e), (n.get(workKey(e)) ?? 0) + 1);
    return Math.max(0, ...n.values());
  };
  const places = new Set(inYear.map((e) => e.venue?.replace(/\s+/g, "")).filter(Boolean)).size;
  const c = (id: string, title: string, goal: number, n: number): Challenge => ({ id, title, goal, progress: Math.min(n, goal), done: n >= goal });
  return {
    season: s.season,
    seasonEnd: s.end,
    year,
    seasonal: [c("season-3", "3편", 3, inSeason.length), c("season-kinds", "두 분야", 2, kinds(inSeason)), c("season-again", "같은 작품 2번", 2, mostSame(inSeason))],
    yearly: [c("year-12", "12편", 12, inYear.length), c("year-kinds", "세 분야 모두", 3, kinds(inYear)), c("year-places", "공연장 5곳", 5, places)],
  };
}

// 본 순서: 날짜 → 회차 시각(없으면 그날 맨 앞) → 기록한 순서
const byWatched = (a: DiaryEntry, b: DiaryEntry) =>
  a.date.localeCompare(b.date) || (a.time ?? "").localeCompare(b.time ?? "") || a.at - b.at;

// 새 기록의 기본 날짜: 한국 시간 새벽 3시 전이면 어제 (밤 공연·심야 영화를 자정 넘어 기록하는 경우가 많다)
export function defaultEntryDate(today: string, now = Date.now()): string {
  if (new Date(now + 9 * 3_600_000).getUTCHours() >= 3) return today;
  const [y, m, d] = today.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10);
}

// 최근에 본 것부터
export function sortRecent(entries: DiaryEntry[]): DiaryEntry[] {
  return [...entries].sort((a, b) => byWatched(b, a));
}

// 티켓북 몇 번째 장인지 (처음 본 공연이 1) — 티켓북 화면과 공유 그림의 'No. n'
export function bookNo(entries: DiaryEntry[], id: string): number | undefined {
  const i = sortRecent(entries).findIndex((e) => e.id === id);
  return i < 0 ? undefined : entries.length - i;
}

// 포스터가 없는 작품의 손그림 포스터 고르기 (화면 parts.tsx Poster · 공유 그림 share-image.tsx 가 같은 그림을 쓴다).
// 같은 작품은 늘 같은 모습: 띄어쓰기를 뺀 제목으로 분야마다 그림 2장 × 좌우 뒤집기
export const POSTER_ART_KIND = { 뮤지컬: "musical", 연극: "play", 영화: "movie" } as const;
export function posterArt(e: Pick<DiaryEntry, "title" | "category">): { name: `${(typeof POSTER_ART_KIND)[DiaryCategory]}-${"a" | "b"}`; flip: boolean } {
  let h = 0;
  for (const ch of e.title.replace(/\s+/g, "")) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return { name: `${POSTER_ART_KIND[e.category]}-${h & 1 ? "b" : "a"}`, flip: Boolean(h & 2) };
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
  busiestMonth?: { months: number[]; count: number }; // 가장 많이 본 달 (같은 편수면 모두, 1~12)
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
    busiestMonth: peak > 0 ? { months: months.flatMap((n, i) => (n === peak ? [i + 1] : [])), count: peak } : undefined,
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
