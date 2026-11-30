// 관람 기록 가져오기 (순수 함수): 붙여 넣은 글·CSV 파일 → 새 기록 목록. 화면은 app/diary/ImportSheet, 저장은 diary.ts importEntries.
// 두 가지 꼴을 읽는다
//   1) 칸 제목이 있는 표: 뮤즈다이어리에서 내보낸 CSV, 엑셀·구글 시트에서 복사한 표(탭으로 나뉜다). '본 날짜'·'작품' 같은 칸 제목으로 칸을 찾는다
//   2) 한 줄에 한 편: "2024.05.03 뮤지컬 레베카" — 날짜·시각·분야를 찾아 빼고 남은 글이 작품 이름 ('|'·탭 뒤는 메모로)
// 길이·값의 마지막 확인은 저장할 때 diary.ts fields() 와 firestore.rules 가 한다 (여기서는 읽을 수 있는지만)

import type { DiaryCategory, DiaryEntry } from "./diary-stats.ts";

export const IMPORT_MAX = 500; // 한 번에 (Firestore 한 묶음 500건 — 다 들어가거나 하나도 안 들어간다)

export type ImportRow = Omit<DiaryEntry, "id" | "at">;
export interface ImportSkip {
  line: number; // 몇 번째 줄 (1부터)
  reason: string;
}
export interface ImportResult {
  rows: ImportRow[];
  skipped: ImportSkip[];
}

type Field = "date" | "time" | "category" | "title" | "venue" | "seat" | "cast" | "price" | "rating" | "memo";

// 칸 제목 → 칸 (빈칸·가운뎃점·괄호 안을 빼고 소문자로 맞춰 본다: '티켓값(원)' → '티켓값')
const HEADERS: Record<string, Field> = {};
const alias = (f: Field, names: string[]) => names.forEach((n) => (HEADERS[n] = f));
alias("date", ["본날짜", "날짜", "관람일", "관람날짜", "관람일자", "일자", "date"]);
alias("time", ["공연시각", "상영시각", "시각", "시간", "time"]);
alias("category", ["분야", "장르", "종류", "category", "genre"]);
alias("title", ["작품", "작품명", "제목", "작품이름", "공연명", "공연", "영화", "영화제목", "title"]);
alias("venue", ["공연장극장", "공연장", "극장", "장소", "venue", "theater"]);
alias("seat", ["좌석", "자리", "seat"]);
alias("cast", ["캐스트", "배우", "출연", "출연진", "cast"]);
alias("price", ["티켓값", "가격", "금액", "price"]);
alias("rating", ["별점", "평점", "rating"]);
alias("memo", ["메모", "감상", "한줄평", "후기", "memo", "note"]);
const headerKey = (h: string) =>
  h
    .toLowerCase()
    .replace(/\(.*?\)/g, "")
    .replace(/[\s·_]/g, "");

// CSV·TSV 한 덩어리 → 줄(칸 목록)과 그 줄이 시작한 줄 번호. 따옴표 안의 쉼표·줄바꿈·"" 를 읽는다
export function parseDelimited(text: string, sep: string): { cells: string[]; line: number }[] {
  const out: { cells: string[]; line: number }[] = [];
  let cells: string[] = [];
  let cell = "";
  let quoted = false;
  let line = 1;
  let start = 1;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else {
        if (c === "\n") line++;
        cell += c;
      }
    } else if (c === '"' && cell === "") quoted = true;
    else if (c === sep) {
      cells.push(cell);
      cell = "";
    } else if (c === "\n") {
      cells.push(cell);
      out.push({ cells, line: start });
      cells = [];
      cell = "";
      start = ++line;
    } else cell += c;
  }
  cells.push(cell);
  out.push({ cells, line: start });
  return out;
}

// 날짜: 2024-05-03 · 2024.5.3. · 2024/05/03 · 24.05.03 · 2024년 5월 3일 · 20240503
const DATE_RE = /(?<![\d.])(\d{4}|\d{2})\s*[.\-/년]\s*(\d{1,2})\s*[.\-/월]\s*(\d{1,2})(?:\s*일)?\.?(?![\d])|(?<!\d)(\d{4})(\d{2})(\d{2})(?!\d)/;

function realDate(y: number, m: number, d: number): string | null {
  if (y < 100) y += 2000;
  if (y < 1950 || m < 1 || m > 12 || d < 1) return null;
  const t = new Date(Date.UTC(y, m - 1, d));
  if (t.getUTCMonth() !== m - 1) return null; // 2월 30일 같은 없는 날
  return t.toISOString().slice(0, 10);
}

// 글 안에서 날짜를 찾는다: 날짜와, 날짜를 뺀 나머지 글
function findDate(s: string): { date: string | null; rest: string } {
  const m = DATE_RE.exec(s);
  if (!m) return { date: null, rest: s };
  const [y, mo, d] = m[1] ? [m[1], m[2], m[3]] : [m[4], m[5], m[6]];
  return {
    date: realDate(Number(y), Number(mo), Number(d)),
    rest: s.slice(0, m.index) + " " + s.slice(m.index + m[0].length),
  };
}

const TIME_RE = /(?<![\d:])([01]?\d|2[0-3])\s*:\s*([0-5]\d)(?![\d:])/;
function findTime(s: string): { time?: string; rest: string } {
  const m = TIME_RE.exec(s);
  if (!m) return { rest: s };
  return {
    time: `${m[1].padStart(2, "0")}:${m[2]}`,
    rest: s.slice(0, m.index) + " " + s.slice(m.index + m[0].length),
  };
}

function readCategory(s: string): DiaryCategory | null {
  const v = s.toLowerCase();
  if (v.includes("뮤지컬") || v.includes("musical")) return "뮤지컬";
  if (v.includes("연극") || v === "play" || v.includes("theater")) return "연극";
  if (v.includes("영화") || v.includes("movie") || v.includes("film")) return "영화";
  return null;
}

// 별점 → 1~10 (화면의 0.5~5개). 5 이하면 5점 만점(×2), 10 이하면 10점 만점으로 본다. ★★★½ 도 읽는다
function readRating(s: string): number | undefined {
  const stars = (s.match(/[★⭐]/g) ?? []).length + (s.includes("½") ? 0.5 : 0);
  const n = stars || Number(s.replace(/점|\/\s*(5|10)$/g, "").trim());
  if (!Number.isFinite(n) || n <= 0) return undefined;
  const r = Math.round(n <= 5 ? n * 2 : n);
  return r >= 1 && r <= 10 ? r : undefined;
}

function readPrice(s: string): number | undefined {
  const digits = s.replace(/[^\d]/g, "");
  return digits ? Number(digits) : undefined;
}

// 내보낸 CSV 는 수식으로 실행되지 않게 앞에 ' 를 붙였다 (diary-export csvCell) — 되돌린다
const unguard = (s: string) => (/^'[=+\-@\t\r]/.test(s) ? s.slice(1) : s).trim();
const squash = (t: string) => t.toLowerCase().replace(/\s+/g, "");
const cleanTitle = (t: string) => t.replace(/\s+/g, " ").replace(/^[\s\-–—:,·|]+|[\s\-–—:,·|]+$/g, "");

// 같은 기록인지: 분야·날짜·제목(띄어쓰기 무시)이 같고, 시각이 같거나 한쪽에 시각이 없으면 — 이미 있는 기록이나 같은 붙여 넣기 안에서 두 번 들어가지 않게.
// 메모장 기록에는 대개 시각이 없다: 앱에 '19:30 레베카'로 적은 날을 '레베카'로 또 가져오면 회차·회전문 도장이 틀어진다. 같은 날 시각이 다른 두 공연(낮·밤)만 따로 둔다
const dayKey = (e: Pick<DiaryEntry, "category" | "date" | "title">) => `${e.category}|${e.date}|${squash(e.title)}`;
type Seen = Map<string, Set<string>>; // 날 열쇠 → 그날 시각들 ("" = 시각 없음)
const seenBefore = (seen: Seen, e: Pick<DiaryEntry, "category" | "date" | "title" | "time">) => {
  const times = seen.get(dayKey(e));
  return Boolean(times && (!e.time || times.has("") || times.has(e.time)));
};
const remember = (seen: Seen, e: Pick<DiaryEntry, "category" | "date" | "title" | "time">) => {
  const k = dayKey(e);
  seen.set(k, (seen.get(k) ?? new Set()).add(e.time ?? ""));
};

export function parseDiaryImport(
  text: string,
  {
    today,
    fallback,
    existing,
    max = IMPORT_MAX,
  }: {
    today: string;
    fallback: DiaryCategory;
    existing: Pick<DiaryEntry, "category" | "date" | "title" | "time">[];
    max?: number;
  },
): ImportResult {
  const src = text.replace(/^﻿/, "").replace(/\r\n?/g, "\n");
  const firstLine = src.split("\n").find((l) => l.trim()) ?? "";
  const sep = firstLine.includes("\t") ? "\t" : ",";
  const head = parseDelimited(firstLine, sep)[0].cells.map((h) => HEADERS[headerKey(unguard(h))]);
  const table = head.includes("date") && head.includes("title");

  const rows: ImportRow[] = [];
  const skipped: ImportSkip[] = [];
  const seen: Seen = new Map();
  existing.forEach((e) => remember(seen, e));
  const take = (line: number, r: ImportRow | string) => {
    if (typeof r === "string") return skipped.push({ line, reason: r });
    if (r.date > today)
      return skipped.push({
        line,
        reason: "아직 오지 않은 날짜 (예매는 기록 창에서)",
      });
    if (seenBefore(seen, r)) return skipped.push({ line, reason: "이미 있는 기록" });
    if (rows.length >= max) return skipped.push({ line, reason: `한 번에 ${max}건까지` });
    remember(seen, r);
    rows.push(r);
  };

  if (table) {
    const records = parseDelimited(src.slice(src.indexOf(firstLine) + firstLine.length + 1), sep);
    const offset = src.slice(0, src.indexOf(firstLine)).split("\n").length; // 칸 제목 줄 번호
    for (const { cells, line } of records) {
      if (cells.every((c) => !c.trim())) continue;
      const get = (f: Field) => {
        const i = head.indexOf(f);
        return i >= 0 ? unguard(cells[i] ?? "") : "";
      };
      const title = get("title").replace(/\s+/g, " "); // 표의 칸은 그대로 ('-최고의 날' 같은 제목). 한 줄 꼴만 날짜 옆 '-'·':' 를 떼어 낸다
      const date = findDate(get("date")).date;
      const time = findTime(get("time")).time;
      take(
        line + offset,
        !title
          ? "작품 이름이 없어요"
          : !date
            ? "날짜를 읽지 못했어요"
            : {
                code: "",
                title,
                category: readCategory(get("category")) ?? fallback,
                date,
                time,
                venue: get("venue") || undefined,
                seat: get("seat") || undefined,
                cast: get("cast")
                  .split(/[,，、/]/)
                  .map((c) => c.trim())
                  .filter(Boolean),
                price: readPrice(get("price")),
                rating: readRating(get("rating")),
                memo: get("memo") || undefined,
              },
      );
    }
  } else {
    src.split("\n").forEach((raw, i) => {
      if (!raw.trim()) return;
      const { date, rest: afterDate } = findDate(raw);
      if (!date) return take(i + 1, "날짜를 읽지 못했어요");
      const { time, rest } = findTime(afterDate);
      // 맨 앞 분야 낱말: '뮤지컬 레베카' · '[영화] 파묘' · '(연극) 햄릿'. 띄어 쓰거나 괄호로 감싼 것만 ('연극이 끝난 후'는 제목)
      const cat = /^\s*(?:[[(（]\s*(뮤지컬|연극|영화)\s*[\])）]|(뮤지컬|연극|영화)(?=[\s,·:|\-]))\s*[,·:|\-]?\s*/.exec(rest);
      const body = cat ? rest.slice(cat[0].length) : rest;
      const [title, ...more] = body
        .split(/\t|\s*\|\s*/)
        .map(cleanTitle)
        .filter(Boolean);
      const category = ((cat?.[1] ?? cat?.[2]) as DiaryCategory | undefined) ?? fallback;
      take(
        i + 1,
        !title
          ? "작품 이름이 없어요"
          : {
              code: "",
              title,
              category,
              date,
              time,
              cast: [],
              memo: more.join(" · ") || undefined,
            },
      );
    });
  }
  return { rows, skipped };
}
