// 계좌 원장(돈 계산) 테스트 — `npm test` (Node 가 TypeScript 를 바로 실행한다, 설치할 것 없음)
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  allotSubscription,
  checkIn,
  CHECKIN_REWARD,
  newbieBoost,
  DELIST_GRACE_MS,
  matchOrders,
  payDividends,
  placeOrder,
  reconcileHoldings,
  settlePredictions,
  SHORT_MS,
  subscribe,
  type Ledger,
} from "./orders.ts";

const fresh = (cash = 1_000_000): Ledger => ({ cash, holdings: {}, orders: [] });
const ok = <T extends { ok: boolean }>(r: T) => {
  assert.equal(r.ok, true, JSON.stringify(r));
  return r as Extract<T, { ok: true }>;
};

test("바로 체결: 돈이 모자라면 거절, 사면 평균 단가와 현금이 맞다", () => {
  assert.equal(placeOrder(fresh(1000), { listingId: "a", side: "buy", type: "market", qty: 1 }, 2000).ok, false);
  let l = ok(placeOrder(fresh(), { listingId: "a", side: "buy", type: "market", qty: 10 }, 10_000)).ledger;
  l = ok(placeOrder(l, { listingId: "a", side: "buy", type: "market", qty: 10 }, 20_000)).ledger;
  assert.deepEqual([l.cash, l.holdings.a.qty, l.holdings.a.avg], [700_000, 20, 15_000]);
  l = ok(placeOrder(l, { listingId: "a", side: "sell", type: "market", qty: 5 }, 30_000, Date.now() + SHORT_MS)).ledger; // 1시간 뒤라 단타비용 없음
  assert.deepEqual([l.cash, l.holdings.a.qty], [850_000, 15]);
  assert.equal(placeOrder(l, { listingId: "a", side: "sell", type: "market", qty: 16 }, 30_000).ok, false);
});

test("주문에 작품 이름·포스터를 적어 두고, 없으면 칸째로 뺀다 (Firestore 는 undefined 를 받지 않는다)", () => {
  const a = ok(placeOrder(fresh(), { listingId: "a", side: "buy", type: "market", qty: 1, title: "레베카", poster: "https://p/x.gif" }, 10_000)).order;
  assert.deepEqual([a.title, a.poster], ["레베카", "https://p/x.gif"]);
  const b = ok(placeOrder(fresh(), { listingId: "a", side: "buy", type: "market", qty: 1, title: undefined, poster: undefined }, 10_000)).order;
  assert.equal("title" in b || "poster" in b, false);
});

test("가격 지정 매수: 지정가만큼 묶고, 더 싸게 체결되면 차액을 돌려준다", () => {
  const r = ok(placeOrder(fresh(), { listingId: "a", side: "buy", type: "limit", qty: 10, limit: 9_000 }, 10_000));
  assert.equal(r.ledger.cash, 910_000); // 9,000 × 10 묶임
  const m = matchOrders(r.ledger, () => 8_500);
  assert.equal(m.fills.length, 1);
  assert.equal(m.ledger.cash, 915_000); // 8,500 × 10 만 쓰고 5,000 돌려받음
  assert.equal(m.ledger.holdings.a.avg, 8_500);
});

test("조건 주문: 기준 가격에 닿으면 체결, 그 순간 돈이 모자라면 취소", () => {
  const stop = ok(placeOrder(fresh(), { listingId: "a", side: "buy", type: "stop", qty: 10, trigger: 11_000, when: "above" }, 10_000));
  assert.equal(stop.ledger.cash, 1_000_000); // 조건 주문은 돈을 묶지 않는다
  assert.equal(matchOrders(stop.ledger, () => 10_500).fills.length, 0); // 아직 안 닿음
  const filled = matchOrders(stop.ledger, () => 11_000);
  assert.deepEqual([filled.fills.length, filled.ledger.holdings.a.qty, filled.ledger.cash], [1, 10, 890_000]);
  // 기다리는 동안 돈을 다른 데 썼다 → 닿은 순간 모자라서 취소
  const spent = ok(placeOrder(stop.ledger, { listingId: "b", side: "buy", type: "market", qty: 95 }, 10_000)).ledger;
  const m = matchOrders(spent, () => 11_000);
  assert.equal(m.fills.length, 0);
  assert.equal(m.ledger.orders.find((o) => o.id === stop.order.id)?.status, "cancelled");
  assert.equal(m.ledger.cash, spent.cash);
});

test("조건 매도: 지정가 매도로 묶인 지분은 팔 수 없어 취소", () => {
  let l = ok(placeOrder(fresh(), { listingId: "a", side: "buy", type: "market", qty: 10 }, 10_000)).ledger;
  const stop = ok(placeOrder(l, { listingId: "a", side: "sell", type: "stop", qty: 10, trigger: 9_000, when: "below" }, 10_000));
  l = ok(placeOrder(stop.ledger, { listingId: "a", side: "sell", type: "limit", qty: 10, limit: 12_000 }, 10_000)).ledger;
  const m = matchOrders(l, () => 9_000);
  assert.equal(m.fills.length, 0);
  assert.equal(m.ledger.orders.find((o) => o.id === stop.order.id)?.status, "cancelled");
  assert.equal(m.ledger.holdings.a.qty, 10);
});

test("지정가 매도: 닿으면 그 가격에 팔고, 지분이 사라졌으면 취소", () => {
  const bought = ok(placeOrder(fresh(), { listingId: "a", side: "buy", type: "market", qty: 10 }, 10_000, Date.now() - SHORT_MS)).ledger; // 1시간 전에 사서 단타비용 없음
  const sell = ok(placeOrder(bought, { listingId: "a", side: "sell", type: "limit", qty: 10, limit: 11_000 }, 10_000));
  const filled = matchOrders(sell.ledger, () => 11_500);
  assert.equal(filled.fills.length, 1);
  assert.equal(filled.ledger.cash, 900_000 + 115_000);
  // 상장 폐지·관리자 정리로 지분이 없어졌다 → 취소, 돈은 그대로
  const gone = matchOrders({ ...sell.ledger, holdings: {} }, () => 11_500);
  assert.equal(gone.fills.length, 0);
  assert.equal(gone.ledger.orders.find((o) => o.id === sell.order.id)?.status, "cancelled");
  assert.equal(gone.ledger.cash, sell.ledger.cash);
});

test("상장 폐지 정산: 6시간 유예 뒤 마지막 가치로 전량 회수, 그 전에 돌아오면 그대로", () => {
  const l = ok(placeOrder(fresh(), { listingId: "a", side: "buy", type: "market", qty: 10 }, 10_000, 500)).ledger;
  const seen = reconcileHoldings(l, () => ({ price: 12_000, title: "작품", poster: "p.jpg" }), 0).ledger;
  const gone = reconcileHoldings(seen, () => undefined, 1_000).ledger;
  assert.equal(gone.holdings.a.missingSince, 1_000);
  assert.equal(reconcileHoldings(gone, () => undefined, 1_000 + DELIST_GRACE_MS - 1).settled.length, 0);
  const back = reconcileHoldings(gone, () => ({ price: 12_000, title: "작품" }), 2_000).ledger;
  assert.equal(back.holdings.a.missingSince, undefined);
  const s = reconcileHoldings(gone, () => undefined, 1_000 + DELIST_GRACE_MS);
  assert.equal(s.settled.length, 1);
  assert.equal(s.ledger.holdings.a, undefined);
  assert.equal(s.ledger.cash, l.cash + 12_000 * 10); // 마지막으로 본 가치
  // 커튼콜 화면용: 보유 기록이 지워져도 평균 단가·처음 산 때·포스터가 정산 주문에 남는다
  assert.deepEqual([s.settled[0].avg, s.settled[0].since, s.settled[0].poster], [10_000, 500, "p.jpg"]);
});

test("흥행 배당: 공시 전부터 갖고 있던 만큼, 같은 배당은 한 번만", () => {
  const l = ok(placeOrder(fresh(), { listingId: "a", side: "buy", type: "market", qty: 10 }, 10_000, 1_000)).ledger;
  const ev = { key: "a:top", listingId: "a", title: "작품", reason: "1위", perShare: 300 };
  assert.equal(payDividends(l, [{ ...ev, at: 500 }]).paid.length, 0); // 사기 전 공시
  const once = payDividends(l, [{ ...ev, at: 2_000 }]);
  assert.equal(once.ledger.cash, l.cash + 3_000);
  assert.equal(payDividends(once.ledger, [{ ...ev, at: 2_000 }]).paid.length, 0);
});

test("공모주 배정: 배정 수량만 사고 남은 청약금은 돌려받는다", () => {
  const sub = ok(subscribe(fresh(), { listingId: "a", title: "작품", qty: 100, price: 10_000 })).ledger;
  assert.equal(sub.cash, 0);
  const { ledger, sub: done } = allotSubscription(sub, "a", 20_000); // 물량 1만 주에 2만 주 청약 → 절반
  assert.equal(done?.allotted, 50);
  assert.equal(ledger.holdings.a.qty, 50);
  assert.equal(ledger.cash, 500_000);
});

test("출석 체크: 하루 한 번, 7일째 보너스, 보상은 원금(bonus)으로", () => {
  const day = 86_400_000;
  const t0 = Date.parse("2026-10-29T03:00:00Z");
  let l = fresh(0);
  for (let i = 0; i < 7; i++) l = ok(checkIn(l, t0 + i * day)).ledger;
  // 처음 온 사람: 3만 원 × (2+4+8+16+32+64) + 일곱 번째는 원래대로 3만 원 + 7일째 연속 보너스 15만 원(배수 없음)
  assert.deepEqual([l.cash, l.bonus, l.checkin?.streak], [30_000 * 127 + 150_000, 30_000 * 127 + 150_000, 7]);
  assert.equal(checkIn(l, t0 + 6 * day + 3_600_000).ok, false);
  assert.equal(ok(checkIn(l, t0 + 8 * day)).streak, 1); // 하루 건너뛰면 처음부터
});

test("흥행 예측 채점: 맞히면 상금, 한 번 채점한 문제는 다시 안 함", () => {
  const l: Ledger = { ...fresh(0), predictions: [{ qid: "q", category: "영화", date: "2026-10-30", pick: "A 영화", reward: 30_000, at: 0 }] };
  const s = settlePredictions(l, () => ({ winner: "A영화", answer: "A영화" }));
  assert.equal(s.ledger.cash, 30_000);
  assert.equal(s.ledger.bonus, 30_000);
  assert.equal(settlePredictions(s.ledger, () => ({ winner: "A영화", answer: "A영화" })).settled.length, 0);
  assert.equal(settlePredictions(l, () => ({ winner: "B", answer: "B" })).ledger.cash, 0);
});

test("단타비용: 마지막으로 산 지 1시간 안에 회수하면 회수 금액의 0.1%, 지나면 없다", () => {
  const t0 = Date.UTC(2026, 11, 2, 3, 0, 0);
  let l = ok(placeOrder(fresh(), { listingId: "a", side: "buy", type: "market", qty: 10 }, 10_000, t0)).ledger;
  assert.equal(l.holdings.a.boughtAt, t0);
  const quick = ok(placeOrder(l, { listingId: "a", side: "sell", type: "market", qty: 4 }, 10_000, t0 + 10 * 60_000));
  assert.equal(quick.order.fee, 40); // 40,000원의 0.1%
  assert.equal(quick.ledger.cash, 900_000 + 40_000 - 40);
  const later = ok(placeOrder(l, { listingId: "a", side: "sell", type: "market", qty: 4 }, 10_000, t0 + SHORT_MS));
  assert.equal(later.order.fee, undefined);
  assert.equal(later.ledger.cash, 940_000);
  // 다시 사면 그때부터 1시간
  l = ok(placeOrder(later.ledger, { listingId: "a", side: "buy", type: "market", qty: 1 }, 10_000, t0 + 2 * SHORT_MS)).ledger;
  assert.equal(ok(placeOrder(l, { listingId: "a", side: "sell", type: "market", qty: 1 }, 10_000, t0 + 2 * SHORT_MS + 1)).order.fee, 10); // 10,000원의 0.1%
});

test("처음 온 사람 배수: n번째에 2^n 배, 64배까지만, 그 뒤는 원래대로", () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 30].map(newbieBoost), [2, 4, 8, 16, 32, 64, 1, 1]);
  assert.equal(newbieBoost(0), 1);
  const day = 86_400_000;
  const t0 = Date.parse("2026-10-29T03:00:00Z");
  // 하루 건너뛰어도(연속이 끊겨도) 출석 횟수로 세서 배수는 이어진다
  let l = ok(checkIn(fresh(0), t0)).ledger;
  const r = ok(checkIn(l, t0 + 3 * day));
  assert.deepEqual([r.daily, r.streak], [CHECKIN_REWARD * 4, 1]);
  l = { ...fresh(0), checkin: { last: "2026-10-01", streak: 1, days: 6 } };
  assert.equal(ok(checkIn(l, t0)).daily, CHECKIN_REWARD); // 이미 여섯 번 했으면 원래대로
});
