// 막 내림까지 남은 날 테스트 — `npm test` (한국 날짜 경계: 밤 11시와 자정 넘어서)
import { test } from "node:test";
import assert from "node:assert/strict";
import { closingIn, runProgress, type Listing } from "./data.ts";

const show = (period?: string) => ({ info: { period } }) as Listing;
const kst = (iso: string) => Date.parse(`${iso}+09:00`);

test("공연 기간 끝 날짜까지 남은 날 (한국 날짜)", () => {
  const l = show("2026.08.16 ~ 2026.11.15");
  assert.equal(closingIn(l, kst("2026-11-02T10:00:00")), 13);
  assert.equal(closingIn(l, kst("2026-11-15T23:30:00")), 0); // 마지막 공연 날 밤
  assert.equal(closingIn(l, kst("2026-11-16T00:30:00")), -1); // 막 내린 다음 날
  assert.equal(closingIn(l, kst("2026-11-14T08:00:00")), 1); // 한국 아침 = UTC 전날 밤
});

test("공연 기간 막대: 며칠째·공연 종료까지·지난 비율 (한국 날짜)", () => {
  const l = show("2026.09.21 ~ 2026.12.28");
  const r = runProgress(l, kst("2026-11-06T23:30:00"))!;
  assert.equal(r.day, 47); // 개막일이 1일째
  assert.equal(r.left, 52);
  assert.ok(r.ratio > 0.46 && r.ratio < 0.48);
  assert.equal(runProgress(l, kst("2026-09-21T09:00:00"))!.ratio, 0);
  assert.equal(runProgress(l, kst("2027-01-05T09:00:00"))!.ratio, 1); // 지나면 끝에 머문다
  assert.equal(runProgress(show("2026.01.01 ~ 2099.12.31")), undefined); // 오픈런
  assert.equal(runProgress(show(undefined)), undefined);
});

test("기간이 없으면 모른다", () => {
  assert.equal(closingIn(show(undefined)), undefined);
  assert.equal(closingIn(show("오픈런")), undefined);
});
