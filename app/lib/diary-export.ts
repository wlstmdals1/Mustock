// 관람 일지 내보내기 (순수 함수): 내 기록 → CSV 글자. 화면(다이어리 책장, app/diary/shelf-parts.tsx)이 파일로 내려받게 한다.
// 엑셀에서 한글이 깨지지 않게 맨 앞에 BOM 을 붙이고, '=' '+' '-' '@' 로 시작하는 칸은 앞에 ' 를 붙여
// 엑셀이 수식으로 실행하지 않게 한다 (메모·직접 입력한 제목에 무엇이 들어 있을지 모른다)

import { sortRecent, watchRounds, type DiaryEntry } from "./diary-stats.ts";

export const CSV_HEADER = ["본 날짜", "공연 시각", "분야", "작품", "몇 번째 관람", "공연장·극장", "좌석", "캐스트", "티켓값(원)", "별점(5점 만점)", "메모"];

const FORMULA = /^[=+\-@\t\r]/;

export function csvCell(v: string | number | undefined): string {
  if (v === undefined) return "";
  let s = String(v);
  if (typeof v === "string" && FORMULA.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

// 본 날짜가 이른 것부터 (엑셀에서 아래로 쌓여 가는 순서)
export function diaryCsv(entries: DiaryEntry[]): string {
  const rounds = watchRounds(entries);
  const rows = sortRecent(entries)
    .reverse()
    .map((e) =>
      [
        e.date,
        e.time,
        e.category,
        e.title,
        rounds.get(e.id),
        e.venue,
        e.seat,
        e.cast.join(", "),
        e.price,
        e.rating !== undefined ? e.rating / 2 : undefined,
        e.memo,
      ]
        .map(csvCell)
        .join(",")
    );
  return "﻿" + [CSV_HEADER.map(csvCell).join(","), ...rows].join("\r\n") + "\r\n";
}

// 파일 이름: 뮤즈다이어리-관람기록-20261116.csv
export const csvFileName = (today: string) => `뮤즈다이어리-관람기록-${today.replace(/-/g, "")}.csv`;
