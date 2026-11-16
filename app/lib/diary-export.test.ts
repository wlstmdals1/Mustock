// 관람 일지 내보내기 테스트 — `npm test` (CSV 칸 감싸기, 수식 막기, 순서·회차)
import { test } from "node:test";
import assert from "node:assert/strict";
import { csvCell, csvFileName, diaryCsv } from "./diary-export.ts";
import type { DiaryEntry } from "./diary-stats.ts";

let n = 0;
const entry = (p: Partial<DiaryEntry> & Pick<DiaryEntry, "title" | "date">): DiaryEntry => ({
  id: `e${++n}`,
  code: "PF1",
  category: "뮤지컬",
  cast: [],
  at: n,
  ...p,
});

test("쉼표·따옴표·줄바꿈이 있는 칸은 따옴표로 감싼다", () => {
  assert.equal(csvCell("레베카"), "레베카");
  assert.equal(csvCell("옥주현, 민영기"), '"옥주현, 민영기"');
  assert.equal(csvCell('그 "장면"'), '"그 ""장면"""');
  assert.equal(csvCell("첫 줄\n둘째 줄"), '"첫 줄\n둘째 줄"');
  assert.equal(csvCell(undefined), "");
  assert.equal(csvCell(150000), "150000");
});

test("수식으로 실행될 수 있는 글자는 앞에 ' 를 붙인다 (숫자 칸은 그대로)", () => {
  assert.equal(csvCell("=HYPERLINK(\"x\")"), `"'=HYPERLINK(""x"")"`);
  assert.equal(csvCell("+1"), "'+1");
  assert.equal(csvCell("-최고"), "'-최고");
  assert.equal(csvCell("@me"), "'@me");
});

test("BOM + 머리줄, 본 날짜 순서, 몇 번째 관람, 별점은 5점 만점", () => {
  const list = [
    entry({ title: "레베카", date: "2026-03-01", rating: 7, cast: ["옥주현", "민영기"], price: 150000 }),
    entry({ title: "레베카", date: "2026-01-01", time: "19:30", seat: "1층 C구역" }),
  ];
  const lines = diaryCsv(list).split("\r\n");
  assert.ok(lines[0].startsWith("﻿본 날짜,회차 시각,분야,작품,몇 번째 관람"));
  assert.equal(lines[1], "2026-01-01,19:30,뮤지컬,레베카,1,,1층 C구역,,,,");
  assert.equal(lines[2], '2026-03-01,,뮤지컬,레베카,2,,,"옥주현, 민영기",150000,3.5,');
  assert.equal(lines[3], "");
});

test("파일 이름에 오늘 날짜", () => {
  assert.equal(csvFileName("2026-11-16"), "뮤즈다이어리-관람기록-20261116.csv");
});
