// 신고가 판단 테스트 — `npm test`
import { test } from "node:test";
import assert from "node:assert/strict";
import { LISTINGS } from "./data.ts";
import { dailySeries, HIGH_DAYS, highBreak, tradingDays } from "./series.ts";
import type { Live } from "./market";

const l = LISTINGS.find((x) => tradingDays(x) > HIGH_DAYS + 5 && x.status !== "개봉 예정")!;
const T0 = Date.UTC(2026, 11, 2, 0, 0, 0);
const liveAt = (price: number, high: number): Live => ({
  price,
  prevClose: l.prevClose,
  history: [price],
  volume: 0,
  volumeQty: 0,
  heat: 0,
  trades: [],
  since: T0,
  minutes: [
    { t: T0, open: price, high: price, low: price, close: price, volume: 1 },
    { t: T0 + 60_000, open: price, high, low: price, close: price, volume: 1 },
  ],
});

test("신고가: 오늘 최고가가 지난 30일 최고가를 넘으면 처음 넘은 분이 소식 시각", () => {
  const past = Math.max(...dailySeries(l, liveAt(l.prevClose, l.prevClose), HIGH_DAYS + 1).slice(0, -1).map((p) => p.high));
  const hb = highBreak(l, liveAt(past, past + 10));
  assert.deepEqual(hb, { at: T0 + 60_000, high: past + 10, prev: past });
  assert.equal(highBreak(l, liveAt(past - 10, past)), undefined); // 같거나 낮으면 아니다
});

test("신고가: 거래한 지 30일이 안 된 작품은 아니다", () => {
  const young = { ...l, info: { ...l.info, openDay: -5 } };
  assert.ok(tradingDays(young) < HIGH_DAYS + 1);
  assert.equal(highBreak(young, liveAt(l.prevClose * 10, l.prevClose * 10)), undefined);
});
