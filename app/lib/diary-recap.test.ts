// 연말 결산 공유 그림 값 테스트 — `npm test` (화면이 보낸 값 다듬기)
import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanCard, monthsLabel } from "./diary-recap.ts";

const base = { year: 2026, count: 12, works: 7, actors: 30, byCategory: { 뮤지컬: 8, 연극: 1, 영화: 3 }, spent: 1200000, posters: [] };

test("정상 값은 그대로", () => {
  const c = cleanCard({ ...base, name: "관객", topWork: { title: "레베카", count: 3 }, busiestMonth: { months: [3, 11], count: 4 } });
  assert.equal(c?.name, "관객");
  assert.deepEqual(c?.topWork, { title: "레베카", count: 3 });
  assert.deepEqual(c?.busiestMonth, { months: [3, 11], count: 4 });
});

test("외부 주소 포스터는 버리고 5장까지", () => {
  const ok = "https://kopis.or.kr/upload/a.jpg";
  const c = cleanCard({ ...base, posters: ["https://evil.example/x.jpg", "http://kopis.or.kr/a.jpg", ...Array(7).fill(ok)] });
  assert.deepEqual(c?.posters, Array(5).fill(ok));
});

test("말이 안 되는 값은 다듬는다: 긴 글자·음수·제어 문자·없는 달", () => {
  const c = cleanCard({ ...base, count: -5, name: "가".repeat(30), topActor: { name: "배\u0000우", count: 2 }, busiestMonth: { months: [13, 0, 5, 5], count: 1 } });
  assert.equal(c?.count, 0);
  assert.equal(c?.name, "가".repeat(12));
  assert.deepEqual(c?.topActor, { name: "배우", count: 2 });
  assert.deepEqual(c?.busiestMonth, { months: [5, 12], count: 1 });
});

test("빈 이름·0번은 싣지 않는다, 해가 없으면 null", () => {
  const c = cleanCard({ ...base, topVenue: { name: " ", count: 2 }, topWork: { title: "A", count: 0 } });
  assert.equal(c?.topVenue, undefined);
  assert.equal(c?.topWork, undefined);
  assert.equal(cleanCard({ count: 1 }), null);
  assert.equal(cleanCard("x"), null);
});

test("가장 바빴던 달 글자: 세 달까지 모두, 넘으면 '외 n달'", () => {
  assert.equal(monthsLabel([3]), "3월");
  assert.equal(monthsLabel([3, 11]), "3월·11월");
  assert.equal(monthsLabel([1, 2, 3, 4]), "1월 외 3달");
});
