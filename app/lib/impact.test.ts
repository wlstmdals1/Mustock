// 회원 거래가 시세를 움직이는 폭의 상한 테스트 — `npm test`
// (거래 기록은 회원이 직접 쓰므로, 이 상한이 풀리면 한 사람이 시세를 끌고 갈 수 있다)
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Listing, TradeFlow } from "./data.ts";
import { explainMove, FLOW_CAP, FLOW_FADE_HOURS, FLOW_MEMBER_CAP, flowFactor } from "./impact.ts";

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

test("한 회원이 아무리 많이 사고팔아도 ±5% 까지", () => {
  const buys = Array.from({ length: 50 }, () => trade("a", 2000));
  close(flowFactor(listing, buys, NOW), 1 + FLOW_MEMBER_CAP);
  const sells = Array.from({ length: 50 }, () => trade("a", 2000, "sell"));
  close(flowFactor(listing, sells, NOW), 1 - FLOW_MEMBER_CAP);
});

test("회원이 많아도 회원 거래 효과는 모두 합쳐 ±15% 까지", () => {
  const many = Array.from({ length: 20 }, (_, i) => trade(`m${i}`, 2000));
  close(flowFactor(listing, many, NOW), 1 + FLOW_CAP);
});

test("효과는 시간이 지나며 줄고, 미래·만료된 체결은 세지 않는다", () => {
  close(flowFactor(listing, [trade("a", 100)], NOW), 1.01); // 발행 지분 0.1% 순매수 → +1%
  close(flowFactor(listing, [trade("a", 100, "buy", FLOW_FADE_HOURS / 2)], NOW), 1.005);
  close(flowFactor(listing, [trade("a", 100, "buy", FLOW_FADE_HOURS)], NOW), 1);
  close(flowFactor(listing, [trade("a", 100, "buy", -1)], NOW), 1);
});

test("오늘 등락 나누기: 네 몫을 곱하면 전체, '1위인데 내림'은 흔들림 몫이 보인다", () => {
  const m = explainMove({ price: 97_300, prevClose: 100_000, open: 100_500, trendFactor: 1.012, newsNow: 1.02, newsDayStart: 1.02 });
  close(m.total, -2.7);
  close(m.base, 0.5);
  close(m.trend, 1.2);
  close(m.news, 0);
  close((1 + m.base / 100) * (1 + m.trend / 100) * (1 + m.news / 100) * (1 + m.noise / 100), 1 + m.total / 100);
  assert.ok(m.noise < -4); // 실제 흥행 몫은 오름(+1.7%)인데 흔들림이 더 커서 내림
});
