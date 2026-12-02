// 호가·호가를 먹는 체결 테스트 — `npm test`
import { test } from "node:test";
import assert from "node:assert/strict";
import { bookOf, consume, maxBuy, pressureOf, tiltOf, walk, BOOK_LEVELS } from "./book.ts";

test("호가: 첫 칸은 지금 가치, 위는 비싸지고 아래는 싸지며, 같은 틱이면 늘 같다", () => {
  const b = bookOf("pst", 105_262, 1000);
  assert.equal(b.asks.length, BOOK_LEVELS);
  assert.equal(b.asks[0].price, 105_262);
  assert.equal(b.bids[0].price, 105_262);
  assert.equal(b.asks[1].price, 105_300); // 호가 단위(100원)에 맞춘다
  assert.equal(b.bids[1].price, 105_200);
  for (let k = 1; k < b.asks.length; k++) assert.ok(b.asks[k].price > b.asks[k - 1].price);
  for (let k = 1; k < b.bids.length; k++) assert.ok(b.bids[k].price < b.bids[k - 1].price);
  assert.deepEqual(bookOf("pst", 105_262, 1000), b);
  assert.notDeepEqual(bookOf("pst", 105_262, 1001), b); // 다음 틱엔 물량이 달라진다
});

test("체결: 작은 주문은 지금 가치 그대로, 큰 주문은 여러 칸을 먹어 불리하다", () => {
  const { asks, bids } = bookOf("pst", 100_000, 7);
  assert.deepEqual(walk(asks, 1), { avg: 100_000, total: 100_000, used: 1 });
  const big = walk(asks, asks[0].qty + asks[1].qty + 5);
  assert.equal(big.used, 3);
  assert.ok(big.avg > 100_000);
  assert.equal(big.total, big.avg * (asks[0].qty + asks[1].qty + 5));
  assert.ok(walk(bids, bids[0].qty + 3).avg < 100_000); // 회수는 아래로
  const all = asks.reduce((n, l) => n + l.qty, 0);
  assert.equal(walk(asks, all + 10).used, BOOK_LEVELS); // 다 먹으면 남은 수량은 맨 끝 칸 가격으로
});

test("먹은 물량은 빠지고, 다 먹은 칸은 사라진다", () => {
  const { asks } = bookOf("pst", 100_000, 7);
  const after = consume(asks, asks[0].qty);
  assert.equal(after[0].price, asks[1].price);
  assert.equal(consume(asks, 1)[0].qty, asks[0].qty - 1);
  assert.equal(consume(asks, 10_000_000).length, 1); // 전부 먹어도 가격을 알 칸 하나는 남는다
});

test("살 수 있는 최대 수량: 그 수량의 체결 금액이 투자 가능 금액을 넘지 않는다", () => {
  const { asks } = bookOf("pst", 100_000, 7);
  const cash = 10_000_000;
  const q = maxBuy(asks, cash);
  assert.ok(walk(asks, q).total <= cash);
  assert.ok(walk(asks, q + 1).total > cash);
  assert.ok(q < cash / 100_000); // 호가를 먹으니 단순 나눗셈(100주)보다 적다
  assert.equal(maxBuy(asks, 50_000), 0);
});

test("호가 기울기: 사려는 쪽이 많으면 사려는 물량이 두껍고 팔려는 물량이 얇다", () => {
  const sum = (ls: { qty: number }[]) => ls.reduce((n, l) => n + l.qty, 0);
  const even = bookOf("pst", 100_000, 7);
  const bull = bookOf("pst", 100_000, 7, tiltOf(pressureOf([1, 2, 3, 4, 5, 4, 5, 6]))); // 오른 틱이 많다
  assert.ok(sum(bull.bids) > sum(even.bids) && sum(bull.asks) < sum(even.asks));
  assert.equal(tiltOf(100), 1);
  assert.equal(tiltOf(500), 1.33); // 한쪽으로 크게 쏠려도 1.3배 남짓까지
  assert.equal(pressureOf([5, 5, 5]), 100); // 움직임이 없으면 반반
});
