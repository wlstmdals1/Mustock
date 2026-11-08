// 오늘의 미션 · 관객 레벨 테스트 — `npm test`
import { test } from "node:test";
import assert from "node:assert/strict";
import { applyGame, claimMissions, creditSets, LEVEL_REWARD, levelOf, markNews, MISSION_REWARD, missionsOf, seedGame, titleOf, XP } from "./game.ts";
import type { Ledger, Order } from "./orders.ts";

const kst = (iso: string) => Date.parse(`${iso}+09:00`);
const NOW = kst("2026-11-07T21:00:00");
const base = (): Ledger => ({ cash: 1_000_000, holdings: {}, orders: [], game: { xp: 0, level: 1 } });
const fill = (id: string, at = NOW): Order => ({ id, listingId: "a", side: "buy", type: "market", qty: 1, status: "filled", createdAt: at, filledAt: at, fillPrice: 1000 });

test("레벨·칭호: 누적 경험치 기준", () => {
  assert.equal(levelOf(0), 1);
  assert.equal(levelOf(199), 1);
  assert.equal(levelOf(1000), 4);
  assert.equal(levelOf(2000), 5);
  assert.equal(titleOf(4), "단골");
  assert.equal(titleOf(5), "평론가");
  assert.equal(levelOf(1e9), 10);
});

test("예전 계좌는 남은 기록으로 한 번 채운다", () => {
  const l: Ledger = { cash: 0, holdings: {}, orders: [fill("x"), fill("y")], checkin: { last: "2026-11-07", streak: 1, days: 4 }, badges: { first: 1 } };
  assert.deepEqual(seedGame(l), { xp: 2 * XP.trade + 4 * XP.checkin + XP.badge, level: 1 });
});

test("체결·출석·적중·업적만큼 경험치, 거래는 하루 상한까지", () => {
  const prev = base();
  const fills = Array.from({ length: 15 }, (_, i) => fill(`o${i}`));
  const next: Ledger = { ...prev, orders: fills, checkin: { last: "2026-11-07", streak: 1, days: 1 }, badges: { first: 1 } };
  const { ledger } = applyGame(prev, next, NOW);
  assert.equal(ledger.game!.xp, XP.tradeDailyCap + XP.checkin + XP.badge);
  // 같은 날 더 체결해도 거래 경험치는 더 오르지 않는다
  const more = applyGame(ledger, { ...ledger, orders: [fill("o99"), ...ledger.orders] }, NOW);
  assert.equal(more.ledger.game!.xp, ledger.game!.xp);
  // 다음 날에는 다시
  const tomorrow = applyGame(more.ledger, { ...more.ledger, orders: [fill("o100"), ...more.ledger.orders] }, NOW + 86400000);
  assert.equal(tomorrow.ledger.game!.xp, ledger.game!.xp + XP.trade);
});

test("레벨이 오르면 오른 만큼 한 번 보상 (원금으로)", () => {
  const prev: Ledger = { ...base(), game: { xp: 190, level: 1 } };
  const r = applyGame(prev, { ...prev, orders: [fill("a")] }, NOW);
  assert.deepEqual(r.levelUp, { from: 1, to: 2, reward: LEVEL_REWARD });
  assert.equal(r.ledger.cash, prev.cash + LEVEL_REWARD);
  assert.equal(r.ledger.bonus, LEVEL_REWARD);
  // 바뀐 게 없으면 다시 주지 않는다
  const again = applyGame(r.ledger, r.ledger, NOW);
  assert.equal(again.levelUp, undefined);
  assert.equal(again.ledger.cash, r.ledger.cash);
});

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
  assert.equal(r.ledger.cash, l.cash + MISSION_REWARD);
  assert.equal(r.ledger.game!.xp, XP.mission);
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

test("포스터 카드 세트 완성: 새로 완성한 만큼 경험치 한 번", () => {
  const at = { at: NOW };
  const l: Ledger = { ...base(), cards: { "a:normal": at, "a:curtain": at, "b:normal": at } };
  const r = creditSets(l);
  assert.equal(r.ledger.game!.xp, XP.set);
  assert.equal(r.ledger.game!.sets, 1);
  assert.equal(creditSets(r.ledger).ledger, r.ledger); // 같은 세트로 두 번은 안 준다
  const more = creditSets({ ...r.ledger, cards: { ...r.ledger.cards, "b:curtain": at } });
  assert.equal(more.ledger.game!.xp, XP.set * 2);
});
