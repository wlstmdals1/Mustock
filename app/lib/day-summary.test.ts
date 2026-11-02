// 하루 가치 흐름 문장 테스트 — `npm test` (조용한 날, 오르다 내린 날, 지금이 최고, 어제 분봉 제외)
import { test } from "node:test";
import assert from "node:assert/strict";
import { daySummary } from "./day-summary.ts";

const kst = (hm: string) => Date.parse(`2026-11-02T${hm}:00+09:00`);
const bar = (hm: string, low: number, high: number, close = high) => ({ t: kst(hm), open: low, high, low, close, volume: 0 });

test("분봉이 없으면 요약하지 않는다", () => {
  assert.equal(daySummary([], 1000, 1000), undefined);
});

test("하루 폭이 0.5% 안이면 조용한 날", () => {
  assert.equal(daySummary([bar("09:00", 999, 1002)], 1001, 1000)?.text, "오늘은 큰 움직임이 없어요");
});

test("오전에 오르고 오후에 내린 날은 시간 순서대로", () => {
  const s = daySummary([bar("10:00", 1000, 1030), bar("15:00", 990, 1000)], 1005, 1000);
  assert.deepEqual(s, { high: 1030, low: 990, text: "오늘 오전 최고 +3.0% → 오후 최저 -1.0%" });
});

test("내렸다가 오른 날", () => {
  assert.equal(
    daySummary([bar("03:00", 980, 1000), bar("20:00", 1000, 1020)], 1010, 1000)?.text,
    "오늘 새벽 최저 -2.0% → 저녁 최고 +2.0%"
  );
});

test("지금이 오늘 최고·최저면 그렇게 말한다", () => {
  assert.equal(daySummary([bar("08:00", 990, 1000), bar("13:00", 1000, 1030)], 1040, 1000)?.text, "오늘 오전 최저 -1.0% → 지금이 최고");
  assert.equal(daySummary([bar("08:00", 1000, 1030), bar("13:00", 980, 1000)], 970, 1000)?.text, "오늘 오전 최고 +3.0% → 지금이 최저");
});

test("자정 전 분봉(어제)은 빼고 오늘만", () => {
  const yesterday = { ...bar("00:00", 500, 2000), t: kst("00:00") - 60000 };
  assert.deepEqual(daySummary([yesterday, bar("10:00", 1000, 1030), bar("15:00", 990, 1000)], 1005, 1000)?.high, 1030);
});
