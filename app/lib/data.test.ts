// 막 내림까지 남은 날 테스트 — `npm test` (한국 날짜 경계: 밤 11시와 자정 넘어서)
import { test } from "node:test";
import assert from "node:assert/strict";
import { closingIn, type Listing } from "./data.ts";

const show = (period?: string) => ({ info: { period } }) as Listing;
const kst = (iso: string) => Date.parse(`${iso}+09:00`);

test("공연 기간 끝 날짜까지 남은 날 (한국 날짜)", () => {
  const l = show("2026.08.16 ~ 2026.11.15");
  assert.equal(closingIn(l, kst("2026-11-02T10:00:00")), 13);
  assert.equal(closingIn(l, kst("2026-11-15T23:30:00")), 0); // 마지막 공연 날 밤
  assert.equal(closingIn(l, kst("2026-11-16T00:30:00")), -1); // 막 내린 다음 날
  assert.equal(closingIn(l, kst("2026-11-14T08:00:00")), 1); // 한국 아침 = UTC 전날 밤
});

test("기간이 없으면 모른다", () => {
  assert.equal(closingIn(show(undefined)), undefined);
  assert.equal(closingIn(show("오픈런")), undefined);
});
