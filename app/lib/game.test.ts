// 오늘의 미션 테스트 — `npm test` (관객 레벨·경험치는 뺐다)
import { test } from "node:test";
import assert from "node:assert/strict";
import { claimMissions, markNews, MISSION_REWARD, missionsOf } from "./game.ts";
import type { Ledger, Order } from "./orders.ts";

const kst = (iso: string) => Date.parse(`${iso}+09:00`);
const NOW = kst("2026-11-07T21:00:00");
const base = (): Ledger => ({ cash: 1_000_000, holdings: {}, orders: [], game: { xp: 0, level: 1 } });
const fill = (id: string, at = NOW): Order => ({ id, listingId: "a", side: "buy", type: "market", qty: 1, status: "filled", createdAt: at, filledAt: at, fillPrice: 1000 });

test("오늘의 미션: 셋 다 하면 하루 한 번 보상", () => {
  const l: Ledger = {
    ...base(),
    orders: [fill("a")],
    checkin: { last: "2026-11-07", streak: 1, days: 1 },
    predictions: [{ qid: "q", category: "영화", date: "2026-11-08", pick: "x", reward: 1, at: NOW }],
  };
  assert.equal(missionsOf({ ...l, predictions: [] }, NOW).count, 2);
  const m = missionsOf(l, NOW);
  assert.ok(m.all && !m.claimed);
  const r = claimMissions(l, NOW);
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.equal(r.ledger.cash, l.cash + MISSION_REWARD * 2); // 처음 받는 미션 보상은 ×2
  assert.equal(r.ledger.game!.missions, 1);
  // 여섯 번째는 ×64, 일곱 번째부터 원래대로
  const sixth = claimMissions({ ...l, game: { xp: 0, level: 1, missions: 5 } }, NOW);
  assert.ok(sixth.ok && sixth.ledger.cash === l.cash + MISSION_REWARD * 64);
  const seventh = claimMissions({ ...l, game: { xp: 0, level: 1, missions: 6 } }, NOW);
  assert.ok(seventh.ok && seventh.ledger.cash === l.cash + MISSION_REWARD);
  assert.equal(r.ledger.game!.mission, "2026-11-07"); // 받은 날만 남긴다 (경험치는 없다)
  assert.equal(claimMissions(r.ledger, NOW).ok, false); // 같은 날 두 번은 안 된다
  assert.equal(missionsOf(r.ledger, NOW + 86400000).count, 0); // 자정이 지나면 새 미션
  assert.equal(claimMissions({ ...l, predictions: [] }, NOW).ok, false); // 다 안 했으면 못 받는다
});

test("예측 문제가 없는 동안은 세 번째 미션이 '작품 소식 읽기'", () => {
  const l: Ledger = { ...base(), orders: [fill("a")], checkin: { last: "2026-11-07", streak: 1, days: 1 } };
  const m = missionsOf(l, NOW, false);
  assert.ok(m.swapped);
  assert.equal(m.items[2].key, "news");
  assert.equal(m.count, 2);
  const read = markNews(l, NOW);
  assert.equal(markNews(read, NOW), read); // 같은 날 다시 읽어도 그대로
  assert.ok(missionsOf(read, NOW, false).all);
  assert.ok(claimMissions(read, NOW, false).ok);
  // 소식을 읽은 뒤 예측 문제가 열려도 그날은 소식으로 센다 (3/3 이 2/3 으로 내려가지 않게)
  assert.equal(missionsOf(read, NOW, true).items[2].key, "news");
  assert.ok(missionsOf(read, NOW, true).all);
  assert.equal(missionsOf(l, NOW, true).items[2].key, "predict"); // 안 읽었으면 문제가 열리면 예측
  // 이미 예측했으면 문제가 닫혀도 예측으로 센다
  const predicted: Ledger = { ...l, predictions: [{ qid: "q", category: "영화", date: "2026-11-08", pick: "x", reward: 1, at: NOW }] };
  assert.equal(missionsOf(predicted, NOW, false).items[2].key, "predict");
  assert.ok(missionsOf(predicted, NOW, false).all);
});
