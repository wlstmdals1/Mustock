// 회원 거래 소식 테스트 — `npm test`
import { test } from "node:test";
import assert from "node:assert/strict";
import { tradeDisclosures, WHALE_WON } from "./trade-news.ts";
import { shockOf } from "./impact.ts";

const NOW = Date.UTC(2026, 11, 2, 6, 0, 0);
const flow = (i: number, qty: number, side: "buy" | "sell" = "buy", uid = `u${i % 4}`, minsAgo = i) => ({ id: `t${i}`, uid, at: NOW - minsAgo * 60_000, side, qty });

test("큰손: 한 번에 큰 거래만, 최근 2건까지, 가치에는 영향 없음", () => {
  const price = 100_000;
  const big = Math.ceil(WHALE_WON / price); // 50주
  const news = tradeDisclosures([flow(1, big, "sell"), flow(2, big - 1), flow(3, big * 2), flow(4, big * 3)], price, NOW);
  const whales = news.filter((d) => d.id.startsWith("whale"));
  assert.deepEqual(whales.map((d) => d.id), ["whale-sell-t1", "whale-buy-t3"]); // 최근 것부터 2건, 49주는 빠진다
  assert.match(whales[0].title, /큰손 매도 · 한 번에 50주/);
  assert.ok(news.every((d) => shockOf(d) === 0 && d.impact === "중립"));
});

test("거래 급증: 24시간 안에 여러 회원이 10번 넘게 거래하면 하나", () => {
  const ten = Array.from({ length: 10 }, (_, i) => flow(i + 1, 1));
  const news = tradeDisclosures(ten, 100_000, NOW);
  assert.equal(news.filter((d) => d.id.startsWith("surge")).length, 1);
  assert.equal(news.find((d) => d.id.startsWith("surge"))!.at, NOW - 60_000); // 10번째 거래 시각
  // 한 회원이 혼자 10번이면 급증이 아니다
  assert.equal(tradeDisclosures(ten.map((f) => ({ ...f, uid: "solo" })), 100_000, NOW).length, 0);
  // 24시간이 지난 거래는 세지 않는다
  assert.equal(tradeDisclosures(ten.map((f, i) => ({ ...f, at: NOW - (25 * 60 + i) * 60_000 })), 100_000, NOW).length, 0);
});
