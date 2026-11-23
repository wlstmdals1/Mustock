// 시세 계산 테스트 — `npm test`
// 모든 화면이 같은 가격을 봐야 한다: 같은 입력이면 언제 계산해도 같고, 일찍 연 화면이 한 틱씩 이어 간 값과
// 늦게 연 화면이 처음부터 다시 계산한 값이 같아야 한다
import { test } from "node:test";
import assert from "node:assert/strict";
import { LISTINGS } from "./data.ts";
import { advance, simulateToday, TICK_MS } from "./sim.ts";

const inputs = { notices: [], flows: () => [] };
const l = LISTINGS.find((x) => x.status !== "개봉 예정") ?? LISTINGS[0];
const NOW = Date.UTC(2026, 10, 23, 6, 0, 0); // 한국 시간 오후 3시

test("같은 입력이면 같은 시세", () => {
  const a = simulateToday(l, 10_000, inputs, NOW);
  const b = simulateToday(l, 10_000, inputs, NOW);
  assert.deepEqual(a, b);
});

test("일찍 연 화면이 틱마다 이어 간 가격 = 늦게 연 화면이 다시 계산한 가격", () => {
  const early = simulateToday(l, 10_000, inputs, NOW);
  const state = { ...early.state };
  let price = early.live.price;
  for (let k = 1; k <= 30; k++) price = advance(l, state, early.state.n + k, inputs).price;
  const late = simulateToday(l, 10_000, inputs, (early.state.n + 30) * TICK_MS);
  assert.equal(price, late.live.price);
  assert.deepEqual(state, late.state);
});
