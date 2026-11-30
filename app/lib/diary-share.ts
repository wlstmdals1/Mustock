// 기록 한 장 티켓 그림 · 작품별 회전문 도장판 그림에 싣는 값 (순수 함수).
// 화면이 필요한 것만 골라 서버(app/api/diary/recap-image?kind=ticket|stamps)에 보내고, 서버는 그 값을 다시 다듬어 그림을 그린다.
// 일지 원본은 보내지 않는다. 좌석·한 줄 메모는 본인이 켰을 때만

import { cleanInt, cleanText, POSTER_URL } from "./diary-recap.ts";
import { hasBannedWord } from "./feed-filter.ts";
import { EMOTION_TAGS, TAGS_MAX, type CastCombo, type DiaryCategory, type DiaryEntry, type WorkGroup } from "./diary-stats.ts";

const CATEGORIES: DiaryCategory[] = ["뮤지컬", "연극", "영화"];
const category = (v: unknown): DiaryCategory | null => (CATEGORIES.includes(v as DiaryCategory) ? (v as DiaryCategory) : null);
const poster = (v: unknown) => (typeof v === "string" && POSTER_URL.test(v) ? v : undefined);
const opt = (v: unknown, max: number) => cleanText(v).slice(0, max) || undefined;
const squash = (s: string) => s.replace(/\s+/g, "");

// ── 기록 한 장 ──

export const TICKET_CAST = 8;
export const TICKET_MEMO = 80;

export interface TicketCard {
  name?: string;
  title: string;
  category: DiaryCategory;
  venue?: string;
  date: string; // "2026-11-30"
  time?: string; // "19:30"
  round: number; // 같은 작품 몇 번째 관람
  badge?: string; // "통산 100번째" 같은 기념 도장
  cast: string[];
  seat?: string;
  rating?: number; // 1~10 (별 0.5~5개)
  tags: string[];
  memo?: string;
  poster?: string;
  no?: number; // 티켓북 몇 번째 장 (처음 본 공연이 1) — 그림 앨범 판의 'No. n'
}

export function toTicketCard(
  e: DiaryEntry,
  round: number,
  badge: string | undefined,
  opts: { name?: string; seat: boolean; memo: boolean; no?: number }
): TicketCard {
  return {
    name: opts.name,
    title: e.title,
    category: e.category,
    venue: e.venue,
    date: e.date,
    time: e.time,
    round,
    badge,
    cast: e.cast.slice(0, TICKET_CAST),
    seat: opts.seat ? e.seat : undefined,
    rating: e.rating,
    tags: e.tags ?? [],
    memo: opts.memo && e.memo ? e.memo.slice(0, TICKET_MEMO) : undefined,
    poster: e.poster,
    no: opts.no,
  };
}

// 서버: 화면이 보낸 값을 믿지 않고 다듬는다 (형식이 틀리면 null)
export function cleanTicketCard(raw: unknown): TicketCard | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const title = cleanText(o.title).slice(0, 60);
  const cat = category(o.category);
  const date = typeof o.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(o.date) ? o.date : "";
  const round = cleanInt(o.round, 100000);
  if (!title || !cat || !date || !round) return null;
  const rating = cleanInt(o.rating, 10);
  return {
    name: opt(o.name, 12),
    title,
    category: cat,
    venue: opt(o.venue, 40),
    date,
    time: typeof o.time === "string" && /^\d{2}:\d{2}$/.test(o.time) ? o.time : undefined,
    round,
    badge: opt(o.badge, 20),
    cast: (Array.isArray(o.cast) ? o.cast : []).map((c) => cleanText(c).slice(0, 20)).filter(Boolean).slice(0, TICKET_CAST),
    seat: opt(o.seat, 40),
    rating: rating || undefined,
    tags: (Array.isArray(o.tags) ? o.tags : []).filter((t): t is string => EMOTION_TAGS.includes(t as (typeof EMOTION_TAGS)[number])).slice(0, TAGS_MAX),
    memo: opt(o.memo, TICKET_MEMO),
    poster: poster(o.poster),
    no: cleanInt(o.no, 100000) || undefined,
  };
}

// ── 회전문 도장판 ──

// 도장판 칸: 출연진(KOPIS) 순서대로 내가 그 배우를 몇 번 봤는지 (0 = 아직 못 봄).
// 출연진에 없는 배우(직접 적은 이름 등)도 봤으면 뒤에 붙인다. 출연진을 모르면(영화·직접 입력) 본 배우만, 많이 본 순
export function stampBoard(fullCast: string[], entries: DiaryEntry[]): { name: string; count: number }[] {
  const seen = new Map<string, { name: string; count: number }>();
  for (const e of entries)
    for (const name of new Set(e.cast)) {
      const k = squash(name);
      const s = seen.get(k) ?? { name, count: 0 };
      s.count++;
      seen.set(k, s);
    }
  const board: { name: string; count: number }[] = [];
  const used = new Set<string>();
  for (const name of fullCast) {
    const k = squash(name);
    if (!k || used.has(k)) continue;
    used.add(k);
    board.push({ name, count: seen.get(k)?.count ?? 0 });
  }
  const extra = [...seen].filter(([k]) => !used.has(k)).map(([, s]) => s);
  extra.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "ko"));
  return [...board, ...extra];
}

export const STAMP_MAX = 25; // 그림 한 장에 들어가는 칸 (5×5)

export interface StampCard {
  name?: string;
  title: string;
  category: DiaryCategory;
  count: number; // 관람 횟수
  first: string;
  last: string;
  stamps: { name: string; count: number }[]; // STAMP_MAX 칸까지
  total: number; // 출연진 수 (모르면 0)
  seen: number; // 그중 본 배우 수
  more: number; // 칸에 못 넣은 배우 수
  combo?: { names: string[]; count: number }; // 가장 많이 본 조합 (2번 이상일 때만)
  poster?: string;
}

export function toStampCard(w: WorkGroup, fullCast: string[], combos: CastCombo[], name?: string): StampCard {
  const board = stampBoard(fullCast, w.entries);
  // 칸이 모자라면 본 배우를 먼저 넣고 남은 칸을 못 본 배우로 (순서는 그대로)
  let room = Math.max(0, STAMP_MAX - board.filter((s) => s.count > 0).length);
  const stamps = board.filter((s) => s.count > 0 || room-- > 0).slice(0, STAMP_MAX);
  const inCast = new Set(fullCast.map(squash));
  const top = combos[0];
  return {
    name,
    title: w.title,
    category: w.category,
    count: w.count,
    first: w.first,
    last: w.last,
    stamps,
    total: inCast.size,
    seen: board.filter((s) => s.count > 0 && inCast.has(squash(s.name))).length,
    more: board.length - stamps.length,
    combo: top && top.count >= 2 && top.names.length >= 2 ? { names: top.names.slice(0, 4), count: top.count } : undefined,
    poster: w.poster,
  };
}

export function cleanStampCard(raw: unknown): StampCard | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const title = cleanText(o.title).slice(0, 60);
  const cat = category(o.category);
  const day = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "");
  const stamps = (Array.isArray(o.stamps) ? o.stamps : [])
    .map((s) => (s && typeof s === "object" ? { name: cleanText((s as { name?: unknown }).name).slice(0, 20), count: cleanInt((s as { count?: unknown }).count, 100000) } : null))
    .filter((s): s is { name: string; count: number } => Boolean(s?.name))
    .slice(0, STAMP_MAX);
  const count = cleanInt(o.count, 100000);
  if (!title || !cat || !count || !stamps.length) return null;
  const combo = (o.combo ?? null) as { names?: unknown; count?: unknown } | null;
  const comboNames = (Array.isArray(combo?.names) ? combo.names : []).map((n) => cleanText(n).slice(0, 20)).filter(Boolean).slice(0, 4);
  const comboCount = cleanInt(combo?.count, 100000);
  return {
    name: opt(o.name, 12),
    title,
    category: cat,
    count,
    first: day(o.first),
    last: day(o.last),
    stamps,
    total: cleanInt(o.total, 1000),
    seen: cleanInt(o.seen, 1000),
    more: cleanInt(o.more, 1000),
    combo: comboNames.length >= 2 && comboCount >= 2 ? { names: comboNames, count: comboCount } : undefined,
    poster: poster(o.poster),
  };
}

// ── 같이 본 친구에게 보내는 링크 ──
// /diary?record=제목&kind=&category=&code= (뮤즈증권 '일지에 기록'과 같은 주소)에 with=1 과 날짜·시각·공연장·캐스트를 더한다.
// 받은 사람이 열면(로그인 뒤) 그 값이 채워진 기록 창이 열린다. 서버에 아무것도 저장하지 않는다.
// 좌석·별점·메모·감정·회차는 넣지 않는다 (같이 봐도 좌석과 감상은 사람마다 다르고, 내 일지 내용이라)

export interface SharedRecord {
  date: string;
  time?: string;
  venue?: string;
  cast: string[];
}
export interface RecordParams {
  q: string; // 제목
  kind: "show" | "movie";
  category?: DiaryCategory;
  code?: string;
  shared?: SharedRecord; // 친구가 보낸 링크면
}

const VENUE_MAX = 60; // diary.ts VENUE_MAX·CAST_MAX 와 같은 값
const CAST_MAX = 30;

export function shareRecordPath(e: Pick<DiaryEntry, "title" | "category" | "code" | "date" | "time" | "venue" | "cast">): string {
  const p = new URLSearchParams({ record: e.title, kind: e.category === "영화" ? "movie" : "show", category: e.category });
  if (e.code) p.set("code", e.code);
  p.set("with", "1");
  p.set("date", e.date);
  if (e.time) p.set("time", e.time);
  if (e.venue) p.set("venue", e.venue);
  for (const c of e.cast.slice(0, CAST_MAX)) p.append("cast", c);
  return `/diary?${p}`;
}

// 친구 링크 값이 광고·피싱 문구로 쓰이지 않게: 링크 꼴이나 금지어가 있으면 친구 값을 통째로 버린다
// (주소만 바꾸면 누구나 만들 수 있는 값이 우리 주소의 미리보기·안내에 그대로 실리므로)
const LINKISH = /https?:|www\.|\b[a-z0-9-]+\.(com|net|org|kr|io|ly|me|co|xyz|link|site|shop|app|gg|to)\b|t\.me\//i;
const spammy = (text: string) => LINKISH.test(text) || hasBannedWord(text);

// 공유 그림(결산·티켓·도장판)에 들어갈 글자에 금지어나 링크가 있는지: 그림은 밖으로 퍼지고 우리 주소(mustock.kr)가 찍혀 있다.
// 다듬은 그림 값 안의 모든 글자(이름·제목·공연장·배우·좌석·메모·도장 문구…)를 본다. 포스터 주소(KOPIS·TMDB)는 링크라 뺀다
export function unsafeShareText(card: unknown): boolean {
  const walk = (v: unknown, key = ""): boolean =>
    typeof v === "string"
      ? !/^posters?$/.test(key) && spammy(v)
      : Array.isArray(v)
        ? v.some((x) => walk(x, key))
        : Boolean(v) && typeof v === "object" && Object.entries(v as Record<string, unknown>).some(([k, x]) => walk(x, k));
  return walk(card);
}

// 주소의 ?record= 를 읽는다 (없거나 제목이 비면 null). 친구 링크 값은 형식이 맞고 링크·금지어가 없는 것만
export function readRecordParams(p: URLSearchParams): RecordParams | null {
  const q = p.get("record")?.trim().slice(0, 50);
  if (!q) return null;
  const cat = category(p.get("category"));
  const raw = p.get("code") ?? "";
  const code = /^[A-Za-z0-9]{1,20}$/.test(raw) ? raw : undefined;
  const date = p.get("date") ?? "";
  const time = p.get("time") ?? "";
  const shared: SharedRecord | undefined =
    p.get("with") === "1" && /^\d{4}-\d{2}-\d{2}$/.test(date)
      ? {
          date,
          ...(/^\d{2}:\d{2}$/.test(time) && { time }),
          ...(cleanText(p.get("venue")) && { venue: cleanText(p.get("venue")).slice(0, VENUE_MAX) }),
          cast: [...new Set(p.getAll("cast").map((c) => cleanText(c).slice(0, 30)).filter(Boolean))].slice(0, CAST_MAX),
        }
      : undefined;
  const clean = shared && ![q, shared.venue ?? "", ...shared.cast].some(spammy) ? shared : undefined;
  return { q, kind: p.get("kind") === "movie" ? "movie" : "show", ...(cat && { category: cat }), ...(code && { code }), ...(clean && { shared: clean }) };
}

// 친구 링크 미리보기 (카카오톡·메시지 앱이 읽는 제목·설명): 받은 사람이 무엇이 왔는지 열기 전에 알게
export function friendLinkMeta(s: RecordParams): { title: string; description: string } | null {
  if (!s.shared) return null;
  const [, m, d] = s.shared.date.split("-");
  const when = [`${Number(m)}월 ${Number(d)}일`, s.shared.time].filter(Boolean).join(" ");
  const cast = s.shared.cast.length > 3 ? `${s.shared.cast.slice(0, 3).join("·")} 외` : s.shared.cast.join("·");
  return {
    title: `같이 본 ${s.q} 기록이 왔어요 | 뮤즈다이어리`,
    description: `${[when, s.shared.venue, cast].filter(Boolean).join(" · ")}. 열면 이 공연이 채워진 기록 창이 열려요. 내 좌석과 별점만 더해 내 관람 일지에 남겨요.`,
  };
}
