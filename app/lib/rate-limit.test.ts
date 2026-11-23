// 호출 횟수 제한 테스트 — `npm test`
import { test } from "node:test";
import assert from "node:assert/strict";
import { allow, allowDiaryCall, DIARY_LIMITS } from "./rate-limit.ts";

test("창 안에서 max 번까지만, 창이 지나면 다시", () => {
  const hits = new Map<string, number[]>();
  const limit = { max: 2, windowMs: 1000 };
  assert.equal(allow(hits, "a", limit, 0), true);
  assert.equal(allow(hits, "a", limit, 100), true);
  assert.equal(allow(hits, "a", limit, 200), false);
  assert.equal(allow(hits, "b", limit, 200), true); // 다른 키는 따로
  assert.equal(allow(hits, "a", limit, 1001), true); // 첫 호출(0)이 창 밖으로
  assert.equal(allow(hits, "a", limit, 1050), false);
});

test("게스트 계정을 계속 바꿔도 IP 하루 한도에서 멈춘다 (KOBIS 하루 이용량 보호)", () => {
  let passed = 0;
  // 20번마다 새 계정, 1.5초 간격 = 계정·IP 1분 한도에는 안 걸리는 속도
  for (let i = 0; i < 3000; i++) if (allowDiaryCall(`guest-${Math.floor(i / 20)}`, "203.0.113.1", i * 1500)) passed++;
  assert.equal(passed, DIARY_LIMITS.ipDay.max);
});

test("막힌 호출은 횟수에 넣지 않는다", () => {
  const hits = new Map<string, number[]>();
  const limit = { max: 1, windowMs: 1000 };
  assert.equal(allow(hits, "a", limit, 0), true);
  for (let t = 1; t < 10; t++) assert.equal(allow(hits, "a", limit, t), false);
  assert.equal(allow(hits, "a", limit, 1001), true);
});
