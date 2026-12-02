// 한 달 다이어리 테스트 — `npm test`
import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanCover, cleanStickers, monthBest, notebookDefaultDate, notebookEntries, notebookShelf, STICKERS_MAX, TITLE_MAX } from "./notebook.ts";

test("책장: 이번 달은 비어 있어도 있고, 기록·예매가 있는 달을 최근부터", () => {
  const shelf = notebookShelf([{ date: "2026-10-03" }, { date: "2026-10-20" }, { date: "2025-12-31" }], [{ date: "2027-01-05" }], "2026-12-02");
  assert.deepEqual(
    shelf.map((s) => [s.ym, s.count, s.plans]),
    [
      ["2027-01", 0, 1],
      ["2026-12", 0, 0],
      ["2026-10", 2, 0],
      ["2025-12", 1, 0],
    ]
  );
});

test("다이어리 기록 장: 그 달만, 날짜·시각·남긴 순서대로", () => {
  const list = notebookEntries(
    [
      { id: "c", date: "2026-12-05", time: "19:30", at: 3 },
      { id: "a", date: "2026-12-01", at: 9 },
      { id: "x", date: "2026-11-30", at: 1 },
      { id: "b", date: "2026-12-05", time: "14:00", at: 5 },
    ],
    "2026-12"
  );
  assert.deepEqual(list.map((e) => e.id), ["a", "b", "c"]);
});

test("새로 쓸 때 처음 날짜: 이번 달이면 평소 날짜, 다른 달 다이어리면 그 달 1일", () => {
  assert.equal(notebookDefaultDate("2026-12", "2026-12-02"), "2026-12-02");
  assert.equal(notebookDefaultDate("2026-10", "2026-12-02"), "2026-10-01");
});

test("스티커: 모르는 종류·이상한 값은 버리고 범위 안으로, 최대 개수까지", () => {
  const got = cleanStickers([
    { k: "star", p: "cal", x: 120, y: -5, r: 90 },
    { k: "bomb", p: "cal", x: 1, y: 1, r: 0 },
    { k: "heart", p: "", x: 1, y: 1, r: 0 },
    { k: "heart", p: "e1", x: "1", y: 1, r: 0 },
    { k: "note", p: "e1", x: 33.4, y: 50.6 },
    null,
  ]);
  assert.deepEqual(got, [
    { k: "star", p: "cal", x: 100, y: 0, r: 30 },
    { k: "note", p: "e1", x: 33, y: 51, r: 0 },
  ]);
  assert.deepEqual(cleanStickers("x"), []);
  assert.equal(cleanStickers(Array.from({ length: 200 }, () => ({ k: "star", p: "cal", x: 1, y: 1, r: 0 }))).length, STICKERS_MAX);
});

test("다이어리 제목: 빈칸 정리·20자까지, 모르는 모양·색은 기본으로", () => {
  assert.deepEqual(cleanCover({ title: "  나의   회전문  12월 ", titleStyle: "tape", titleColor: "#d4949a" }), { title: "나의 회전문 12월", style: "tape", color: "#d4949a" });
  assert.deepEqual(cleanCover({ title: "가".repeat(30), titleStyle: "neon", titleColor: "#ff0000" }), { title: "가".repeat(TITLE_MAX), style: "plain" });
  assert.deepEqual(cleanCover({ title: "   " }), { style: "plain" });
  assert.deepEqual(cleanCover(null), { style: "plain" });
  assert.deepEqual(cleanCover({ bookColor: "#7fa7c9" }), { style: "plain", book: "#7fa7c9" });
  assert.deepEqual(cleanCover({ titleStyle: "hand" }), { style: "hand" });
  assert.deepEqual(cleanCover({ bookColor: "#000000" }), { style: "plain" });
});

test("이달의 한 편: 별점이 가장 높은 기록, 같으면 나중에 본 것, 별점이 없으면 없다", () => {
  const e = (id: string, date: string, rating?: number, at = 1) => ({ id, date, rating, at });
  assert.equal(monthBest([e("a", "2026-11-02", 8), e("b", "2026-11-20", 10), e("c", "2026-11-25", 9)]), "b");
  assert.equal(monthBest([e("a", "2026-11-02", 10), e("b", "2026-11-20", 10)]), "b");
  assert.equal(monthBest([e("a", "2026-11-20", 10, 1), e("b", "2026-11-20", 10, 5)]), "b");
  assert.equal(monthBest([e("a", "2026-11-02"), e("b", "2026-11-03")]), undefined);
});
