// 포스터 카드 · 세트 · 수집 칭호 테스트 — `npm test`
import { test } from "node:test";
import assert from "node:assert/strict";
import { addCards, cardKey, cardsFromFills, posterFor, cardsFromStatus, collectionTitles, displayTitle, seedCards, setsOf, type Card } from "./cards.ts";
import type { Listing } from "./data.ts";
import type { Ledger, Order } from "./orders.ts";

const base = (): Ledger => ({ cash: 0, holdings: {}, orders: [] });
const order = (id: string, extra: Partial<Order> = {}): Order => ({ id, listingId: "a", side: "buy", type: "market", qty: 1, status: "filled", createdAt: 1, filledAt: 1, fillPrice: 1000, title: "겨울왕국", ...extra });
const listing = (extra: Partial<Listing> = {}) => ({ id: "a", title: "겨울왕국", category: "뮤지컬", info: { openDay: -40 }, ...extra }) as Listing;

test("처음 투자 → 일반, 첫날·사전 예매 배정 → 프리미어도, 최종 막 정산 → 커튼콜", () => {
  const prev = base();
  assert.deepEqual(cardsFromFills(prev, { ...prev, orders: [order("o1")] }, () => listing()).map((c) => c.kind), ["normal"]);
  assert.deepEqual(cardsFromFills(prev, { ...prev, orders: [order("o1")] }, () => listing({ info: { openDay: 0 } } as Partial<Listing>)).map((c) => c.kind), ["normal", "premiere"]);
  assert.deepEqual(cardsFromFills(prev, { ...prev, orders: [order("o1", { ipo: true })] }, () => undefined).map((c) => c.kind), ["normal", "premiere"]);
  assert.deepEqual(cardsFromFills(prev, { ...prev, orders: [order("o1", { side: "sell", delisted: true })] }, () => undefined).map((c) => c.kind), ["curtain"]);
  assert.deepEqual(cardsFromFills(prev, { ...prev, orders: [order("o1", { side: "sell" })] }, () => undefined), []); // 그냥 회수는 카드 없음
});

test("갖고 있는 작품: 상영 종료 → 커튼콜, 실제 1위 → 골드", () => {
  const l: Ledger = { ...base(), holdings: { a: { qty: 3, avg: 1000 } } as Ledger["holdings"] };
  assert.deepEqual(cardsFromStatus(l, [listing({ status: "상영 종료" })]).map((c) => c.kind), ["curtain"]);
  assert.deepEqual(cardsFromStatus(l, [listing({ status: "상영 중", source: "KOPIS", rank: 1 })]).map((c) => c.kind), ["gold"]);
  assert.deepEqual(cardsFromStatus(l, [listing({ status: "상영 중", source: "KOPIS", rank: 2 })]), []);
});

test("같은 카드는 한 번만", () => {
  const c = { listingId: "a", kind: "normal" as const, at: 1 };
  const r1 = addCards(base(), [c, c]);
  assert.equal(r1.fresh.length, 1);
  const r2 = addCards(r1.ledger, [c]);
  assert.equal(r2.fresh.length, 0);
  assert.equal(r2.ledger, r1.ledger);
});

test("예전 계좌는 남은 체결 기록으로 채운다", () => {
  const cards = seedCards({ ...base(), orders: [order("o1"), order("o2", { listingId: "b", ipo: true }), order("o3", { listingId: "c", side: "sell", delisted: true })] });
  assert.deepEqual(Object.keys(cards).sort(), ["a:normal", "b:normal", "b:premiere", "c:curtain"]);
});

test("세트 완성(일반+커튼콜) · 특별 세트(넷 다) · 수집 칭호 · 대표 칭호", () => {
  const c: Card = { at: 1 };
  const cards: Record<string, Card> = {};
  for (const id of ["a", "b", "c"]) {
    cards[cardKey(id, "normal")] = c;
    cards[cardKey(id, "curtain")] = c;
  }
  cards[cardKey("a", "premiere")] = c;
  cards[cardKey("a", "gold")] = c;
  cards[cardKey("d", "normal")] = c;
  const sets = setsOf(cards);
  assert.equal(sets[0].listingId, "a");
  assert.ok(sets[0].special);
  assert.equal(sets.filter((s) => s.complete).length, 3);
  const t = collectionTitles(cards);
  assert.deepEqual(t.titles.map((x) => x.earned), [true, false, false]);
  assert.equal(displayTitle("단골", "수집가", cards), "수집가");
  assert.equal(displayTitle("단골", "큐레이터", cards), "단골"); // 아직 못 받은 칭호는 레벨 칭호로
  assert.equal(displayTitle("단골", undefined, cards), "단골");
});

test("영화 카드는 등급마다 다른 포스터 (없으면 대표 포스터)", () => {
  const movie = listing({ category: "영화", poster: "main", posters: ["p1", "p2"] });
  assert.equal(posterFor(movie, "normal"), "main");
  assert.equal(posterFor(movie, "premiere"), "p1");
  assert.equal(posterFor(movie, "curtain"), "p2");
  assert.equal(posterFor(movie, "gold"), "main"); // 셋째 포스터가 없으면 대표 포스터
  const [c] = cardsFromFills(base(), { ...base(), orders: [order("o1", { delisted: true, side: "sell" })] }, () => movie);
  assert.equal(c.kind, "curtain");
  assert.equal(c.poster, "p2"); // 받을 때 그 등급 포스터를 저장
});
