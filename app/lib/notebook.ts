// 한 달 다이어리 (순수 함수, 서버·브라우저 공용): 관람 기록을 달마다 다이어리 한 권으로 묶는다.
// 다이어리는 따로 저장하지 않는다 — 기록 날짜로 정해진다 (그 달 기록·예매가 그 달 다이어리). 저장하는 것은 다이어리에 붙인 스티커와 꾸민 제목뿐
// (users/{uid}/diaryNotebooks/{YYYY-MM}, diary.ts useNotebooks · firestore.rules)
import { DIARY_COLORS, workKey, type DiaryCategory, type DiaryEntry, type DiaryPlan } from "./diary-stats.ts";

// 스티커 종류 (그림은 app/diary/stickers.tsx). 저장된 값은 이 목록에 있는 것만 받는다
export const STICKER_KINDS = ["star", "heart", "bravo", "encore", "best", "again", "mask", "note", "crown", "flower"] as const;
export type StickerKind = (typeof STICKER_KINDS)[number];
export const STICKERS_MAX = 80; // 다이어리 한 권에 붙일 수 있는 스티커 (firestore.rules 와 같은 값)

// 붙인 스티커 하나: 어느 장(p: "cal" 달력 장 · 기록 id · "back" 뒷장)의 어디에(x·y: 장 크기의 %), 얼마나 기울여(r: 도)
export interface PlacedSticker {
  k: StickerKind;
  p: string;
  x: number;
  y: number;
  r: number;
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

// 저장된 값(믿을 수 없는 값)을 화면이 쓸 모양으로: 모르는 종류·이상한 값은 버리고, 범위를 넘으면 안으로
export function cleanStickers(raw: unknown): PlacedSticker[] {
  if (!Array.isArray(raw)) return [];
  const out: PlacedSticker[] = [];
  for (const s of raw.slice(0, STICKERS_MAX)) {
    if (!s || typeof s !== "object") continue;
    const { k, p, x, y, r } = s as Record<string, unknown>;
    if (!STICKER_KINDS.includes(k as StickerKind) || typeof p !== "string" || !p || p.length > 40) continue;
    if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y)) continue;
    out.push({ k: k as StickerKind, p, x: Math.round(clamp(x, 0, 100)), y: Math.round(clamp(y, 0, 100)), r: Math.round(clamp(typeof r === "number" && Number.isFinite(r) ? r : 0, -30, 30)) });
  }
  return out;
}

export interface NotebookShelfItem {
  ym: string; // "2026-12"
  count: number; // 그 달 관람 기록 수
  plans: number; // 그 달 예매 수
}

// 책장: 기록이나 예매가 있는 달 + 이번 달 (최근 달부터). 이번 달 다이어리는 비어 있어도 늘 있다 — 한 달이 지나면 새 다이어리가 생긴다
export function notebookShelf(entries: Pick<DiaryEntry, "date">[], plans: Pick<DiaryPlan, "date">[], today: string): NotebookShelfItem[] {
  const map = new Map<string, NotebookShelfItem>();
  const get = (ym: string) => map.get(ym) ?? map.set(ym, { ym, count: 0, plans: 0 }).get(ym)!;
  get(today.slice(0, 7));
  for (const e of entries) if (/^\d{4}-\d{2}/.test(e.date)) get(e.date.slice(0, 7)).count++;
  for (const p of plans) if (/^\d{4}-\d{2}/.test(p.date)) get(p.date.slice(0, 7)).plans++;
  return [...map.values()].sort((a, b) => b.ym.localeCompare(a.ym));
}

// 그 달 다이어리의 기록 장: 본 순서대로 (같은 날은 시각, 그다음 남긴 순서)
export function notebookEntries<T extends Pick<DiaryEntry, "date" | "time" | "at">>(entries: T[], ym: string): T[] {
  return entries
    .filter((e) => e.date.startsWith(ym))
    .sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? "").localeCompare(b.time ?? "") || a.at - b.at);
}

// 그 달 다이어리에 새로 쓸 때 처음 날짜: 이번 달이면 평소처럼(오늘·밤늦게는 어제는 화면이 정한다), 지난·다음 달이면 그 달 1일
export const notebookDefaultDate = (ym: string, todayDefault: string) => (todayDefault.startsWith(ym) ? todayDefault : `${ym}-01`);

// ── 다이어리 제목 꾸미기 ── (같은 문서 users/{uid}/diaryNotebooks/{YYYY-MM} 의 title·titleStyle·titleColor, firestore.rules 와 같은 한도·목록)
export const TITLE_MAX = 20;
export const TITLE_STYLES = ["plain", "serif", "hand", "tape", "stamp"] as const; // 기본 · 명조(고운바탕) · 손글씨(나눔손글씨 펜) · 마스킹 테이프 라벨 · 도장
export type TitleStyle = (typeof TITLE_STYLES)[number];
// 책장의 책 색 (firestore.rules 와 같은 목록). 어두운 책장에서도 밝게 보이는 색
export const BOOK_COLORS = [
  { value: "#c9604f", label: "다홍" },
  { value: "#e8a87c", label: "살구" },
  { value: "#e0b75a", label: "금빛" },
  { value: "#f0dfb4", label: "크림" },
  { value: "#b5b26a", label: "올리브" },
  { value: "#8fb39a", label: "세이지" },
  { value: "#5f9e94", label: "청록" },
  { value: "#7fa7c9", label: "하늘" },
  { value: "#a493cf", label: "라벤더" },
  { value: "#d4949a", label: "장미" },
] as const;

// 책 위 글자색: 짙은 잉크(#17130d)와 밝은 종이색(#f4efe6) 중 책 색과 대비(WCAG)가 큰 쪽 (#rrggbb 만)
const luminance = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  return 0.2126 * ch(n >> 16) + 0.7152 * ch((n >> 8) & 255) + 0.0722 * ch(n & 255);
};
export const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
export const inkOn = (hex: string) => (contrast("#17130d", hex) >= contrast("#f4efe6", hex) ? "#17130d" : "#f4efe6");

export interface NotebookCover {
  book?: string; // 책 색 (BOOK_COLORS 중 하나). 없으면 제목 색, 그것도 없으면 달마다 정해진 색
  title?: string; // 없으면 "2026년 12월 다이어리"
  style: TitleStyle;
  color?: string; // DIARY_COLORS 중 하나. 없으면 글자색 그대로(테이프는 금빛)
}
export const DEFAULT_COVER: NotebookCover = { style: "plain" };

// 저장된 값을 화면이 쓸 모양으로: 모르는 모양·색은 기본으로, 제목은 앞뒤 빈칸을 빼고 한도까지
export function cleanCover(raw: unknown): NotebookCover {
  const v = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const title = typeof v.title === "string" ? v.title.replace(/\s+/g, " ").trim().slice(0, TITLE_MAX) : "";
  const style = TITLE_STYLES.includes(v.titleStyle as TitleStyle) ? (v.titleStyle as TitleStyle) : "plain";
  const color = DIARY_COLORS.some((c) => c.value === v.titleColor) ? (v.titleColor as string) : undefined;
  const book = BOOK_COLORS.some((c) => c.value === v.bookColor) ? (v.bookColor as string) : undefined;
  return { ...(title && { title }), style, ...(color && { color }), ...(book && { book }) };
}

// 자동 스티커 '이달의 한 편': 끝난 달의 다이어리에서 별점이 가장 높은 기록 (같으면 나중에 본 것). 별점이 하나도 없으면 없다.
// 저장하지 않고 기록에서 바로 센다 — 별점을 고치면 도장도 옮겨 간다
export function monthBest<T extends Pick<DiaryEntry, "id" | "date" | "rating" | "at">>(monthEntries: T[]): string | undefined {
  let best: T | undefined;
  for (const e of monthEntries) {
    if (e.rating === undefined) continue;
    if (!best || e.rating > best.rating! || (e.rating === best.rating && (e.date > best.date || (e.date === best.date && e.at > best.at)))) best = e;
  }
  return best?.id;
}

// ── 내가 만든 다이어리 ── (users/{uid}/diaryBooks/{id}, diary.ts useCustomBooks · firestore.rules okBook)
// 기록은 하나, 책은 여러 권: 조건(분야·작품·배우·기간)으로 저절로 채우거나, 기록을 직접 골라 담는다. 기록을 복사하지 않는다.
// 화면에서는 달 다이어리('YYYY-MM')와 구별하려고 다이어리 id 앞에 'b_' 를 붙인다
export const BOOKS_MAX = 30; // 만들 수 있는 다이어리 수 (화면에서 막는다)
export const PICKS_MAX = 500; // 직접 담는 다이어리 한 권에 담는 기록 (firestore.rules 와 같은 값)
export const ACTOR_MAX = 30;
export const isCustomId = (id: string) => id.startsWith("b_");

export interface CustomBook {
  id: string; // 'b_' + 문서 id
  title: string; // 다이어리 이름 (1~20자)
  mode: "rule" | "pick"; // 조건으로 채우기 · 직접 골라 담기
  category?: DiaryCategory;
  work?: string; // 작품 (diary-stats workKey)
  actor?: string;
  from?: string; // 기간 'YYYY-MM-DD' (둘 다 포함)
  to?: string;
  picks: string[]; // 직접 담은 기록 id
  createdAt: number;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const CATEGORIES: DiaryCategory[] = ["뮤지컬", "연극", "영화"];

// 저장된 값(믿을 수 없는 값)을 화면이 쓸 모양으로. 이름이 없거나 모양이 틀리면 버린다
export function cleanBook(docId: string, raw: unknown, createdAt = 0): CustomBook | null {
  if (!raw || typeof raw !== "object") return null;
  const v = raw as Record<string, unknown>;
  const title = typeof v.title === "string" ? v.title.replace(/\s+/g, " ").trim().slice(0, TITLE_MAX) : "";
  if (!title || (v.mode !== "rule" && v.mode !== "pick")) return null;
  const str = (x: unknown, max: number) => (typeof x === "string" && x.trim() ? x.trim().slice(0, max) : undefined);
  const date = (x: unknown) => (typeof x === "string" && DATE_RE.test(x) ? x : undefined);
  return {
    id: `b_${docId}`,
    title,
    mode: v.mode,
    category: CATEGORIES.includes(v.category as DiaryCategory) ? (v.category as DiaryCategory) : undefined,
    work: str(v.work, 120),
    actor: str(v.actor, ACTOR_MAX),
    from: date(v.from),
    to: date(v.to),
    picks: Array.isArray(v.picks) ? v.picks.filter((x): x is string => typeof x === "string").slice(0, PICKS_MAX) : [],
    createdAt,
  };
}

// 조건 다이어리에 조건이 하나도 없으면 모든 기록이라 만들지 않는다
export const hasRule = (b: Pick<CustomBook, "category" | "work" | "actor" | "from" | "to">) => Boolean(b.category || b.work || b.actor || b.from || b.to);

// 그 다이어리에 담긴 기록: 조건이면 모든 조건을 만족하는 기록, 직접 담기면 고른 기록. 본 순서대로
export function bookEntries<T extends Pick<DiaryEntry, "id" | "date" | "time" | "at" | "category" | "title" | "cast">>(entries: T[], b: CustomBook): T[] {
  const picked = new Set(b.picks);
  const actor = b.actor?.replace(/\s+/g, "");
  return entries
    .filter((e) =>
      b.mode === "pick"
        ? picked.has(e.id)
        : hasRule(b) &&
          (!b.category || e.category === b.category) &&
          (!b.work || workKey(e) === b.work) &&
          (!actor || e.cast.some((c) => c.replace(/\s+/g, "") === actor)) &&
          (!b.from || e.date >= b.from) &&
          (!b.to || e.date <= b.to)
    )
    .sort((a, b2) => a.date.localeCompare(b2.date) || (a.time ?? "").localeCompare(b2.time ?? "") || a.at - b2.at);
}

// 조건을 말로: "레미제라블 · 카이 · 2026.06.01 ~ 2026.08.31" (작품은 이름으로 — 화면이 workTitle 을 알려 준다)
export function describeBook(b: CustomBook, workTitle?: string): string {
  if (b.mode === "pick") return "직접 골라 담은 기록";
  const dot = (d: string) => d.replaceAll("-", ".");
  const range = b.from || b.to ? `${b.from ? dot(b.from) : ""} ~ ${b.to ? dot(b.to) : ""}`.trim() : "";
  return [b.work ? (workTitle ?? "작품 하나") : "", b.category ?? "", b.actor ?? "", range].filter(Boolean).join(" · ");
}
