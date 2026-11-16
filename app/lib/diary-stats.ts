// 관람 일지 계산 (순수 함수): 몇 번째 관람인지, 한 해·한 달 요약, 달력 칸.
// 저장·불러오기는 diary.ts, 화면은 app/diary

export type DiaryCategory = "뮤지컬" | "연극" | "영화";

export interface DiaryEntry {
  id: string;
  code: string; // 작품 코드: 공연 mt20id(KOPIS) · 영화 movieCd(KOBIS)
  title: string;
  category: DiaryCategory;
  poster?: string;
  date: string; // 본 날 "2026-11-16" (한국 날짜)
  time?: string; // 회차 시각 "19:30"
  venue?: string; // 공연장·극장
  seat?: string; // "1층 C구역 12열 5번"
  cast: string[]; // 그날 본 배우
  price?: number; // 티켓값 (원)
  rating?: number; // 별점 1~10 (화면에는 0.5~5개)
  memo?: string;
  at: number; // 기록한 시각 (같은 날 같은 시각 기록끼리 순서)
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
