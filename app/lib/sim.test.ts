// 시세 계산 테스트 — `npm test`
// 모든 화면이 같은 가격을 봐야 한다: 같은 입력이면 언제 계산해도 같고, 일찍 연 화면이 한 틱씩 이어 간 값과
// 늦게 연 화면이 처음부터 다시 계산한 값이 같아야 한다
import { test } from "node:test";
import assert from "node:assert/strict";
import { LISTINGS } from "./data.ts";
import { advance, limitBand, priceNow, simulateToday, TICK_MS } from "./sim.ts";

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

test("상한가·하한가: 어제 마감 대비 ±30% 밖으로 나가지 않는다", () => {
  assert.deepEqual(limitBand(10_000), { lo: 7_000, hi: 13_000 });
  // 기준 가치가 어제 마감보다 훨씬 높으면 상한가에서 멈춘다 (이어 가는 틱·지금 다시 계산도 같다)
  const up = simulateToday(l, Math.round(l.basePrice / 3), inputs, NOW);
  const { hi } = limitBand(Math.round(l.basePrice / 3));
  assert.equal(up.live.price, hi);
  assert.ok(Math.max(...(up.live.minutes ?? []).map((m) => m.high)) <= hi);
  assert.equal(advance(l, { ...up.state }, up.state.n + 1, inputs).price, hi);
  assert.equal(priceNow(l, up.state, inputs, NOW), hi);
  // 훨씬 낮으면 하한가에서 멈춘다
  const down = simulateToday(l, l.basePrice * 3, inputs, NOW);
  assert.equal(down.live.price, limitBand(l.basePrice * 3).lo);
});
