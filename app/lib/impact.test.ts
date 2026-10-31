// 회원 거래가 시세를 움직이는 폭의 상한 테스트 — `npm test`
// (거래 기록은 회원이 직접 쓰므로, 이 상한이 풀리면 한 사람이 시세를 끌고 갈 수 있다)
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Listing, TradeFlow } from "./data.ts";
import { FLOW_CAP, FLOW_FADE_HOURS, FLOW_MEMBER_CAP, flowFactor } from "./impact.ts";

const listing = { sharesTotal: 100_000 } as Listing;
const NOW = Date.UTC(2026, 9, 31, 3);
let seq = 0;
const trade = (uid: string, qty: number, side: "buy" | "sell" = "buy", hoursAgo = 0): TradeFlow => ({
  id: `t${++seq}`,
  uid,
  at: NOW - hoursAgo * 3600_000,
  side,
  qty,
});
const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≠ ${b}`);

test("한 회원이 아무리 많이 사고팔아도 ±3% 까지", () => {
  const buys = Array.from({ length: 50 }, () => trade("a", 2000));
  close(flowFactor(listing, buys, NOW), 1 + FLOW_MEMBER_CAP);
  const sells = Array.from({ length: 50 }, () => trade("a", 2000, "sell"));
  close(flowFactor(listing, sells, NOW), 1 - FLOW_MEMBER_CAP);
});

test("회원이 많아도 회원 거래 효과는 모두 합쳐 ±10% 까지", () => {
  const many = Array.from({ length: 20 }, (_, i) => trade(`m${i}`, 2000));
  close(flowFactor(listing, many, NOW), 1 + FLOW_CAP);
});

test("효과는 시간이 지나며 줄고, 미래·만료된 체결은 세지 않는다", () => {
  close(flowFactor(listing, [trade("a", 500)], NOW), 1.01); // 발행 지분 0.5% 순매수 → +1%
  close(flowFactor(listing, [trade("a", 500, "buy", FLOW_FADE_HOURS / 2)], NOW), 1.005);
  close(flowFactor(listing, [trade("a", 500, "buy", FLOW_FADE_HOURS)], NOW), 1);
  close(flowFactor(listing, [trade("a", 500, "buy", -1)], NOW), 1);
});
