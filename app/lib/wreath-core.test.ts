// 응원 화환 돈·순위 테스트 — `npm test`
import { test } from "node:test";
import assert from "node:assert/strict";
import { rankWreaths, spendable, spendOnWreath, WREATH } from "./wreath-core.ts";
import type { Ledger } from "./orders.ts";

test("쓸 수 있는 돈은 투자로 번 돈만 (현금 안에서)", () => {
  assert.equal(spendable(10_500_000, 10_000_000, 2_000_000), 500_000); // 번 돈 50만
  assert.equal(spendable(9_000_000, 10_000_000, 2_000_000), 0); // 손실이면 0
  assert.equal(spendable(13_000_000, 10_000_000, 200_000), 200_000); // 현금이 모자라면 현금까지
});

test("화환을 보내면 현금이 줄고 '응원에 쓴 돈'에 쌓인다, 모자라면 못 보낸다", () => {
  const l: Ledger = { cash: 1_000_000, holdings: {}, orders: [] };
  const r = spendOnWreath(l, { listingId: "a", tier: "gold", title: "팬레터" }, 600_000, 1);
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.equal(r.ledger.cash, 1_000_000 - WREATH.gold.price);
  assert.equal(r.ledger.spent, WREATH.gold.price);
  assert.deepEqual(r.ledger.wreaths?.[0], { listingId: "a", tier: "gold", at: 1, title: "팬레터" });
  assert.equal(spendOnWreath(l, { listingId: "a", tier: "gold" }, 400_000).ok, false);
});

test("화환 순위: 받은 화환 값이 큰 작품부터", () => {
  const r = rankWreaths([
    { listingId: "a", tier: "small" },
    { listingId: "a", tier: "small" },
    { listingId: "b", tier: "gold" },
  ]);
  assert.deepEqual(r.map((x) => [x.listingId, x.count, x.amount]), [["b", 1, 500_000], ["a", 2, 200_000]]);
});

test("화환 순위: 받은 화환은 비싼 것부터, 가장 많이 쓴 리본 문구", () => {
  const [r] = rankWreaths([
    { listingId: "a", tier: "small", text: "응원합니다" },
    { listingId: "a", tier: "gold", text: "막공까지 달려요" },
    { listingId: "a", tier: "flower", text: "막공까지 달려요" },
  ]);
  assert.deepEqual(r.tiers, ["gold", "flower", "small"]);
  assert.equal(r.ribbon, "막공까지 달려요");
  assert.equal(rankWreaths([{ listingId: "b", tier: "small" }])[0].ribbon, undefined);
});
