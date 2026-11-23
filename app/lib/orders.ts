// 모의투자 주문 원장: 현금·보유 지분·주문 내역을 다루는 순수 함수 모음.
// 모든 함수는 원장을 직접 바꾸지 않고 새 원장을 돌려준다.
//
// - 시장가: 지금 가치로 즉시 체결
// - 지정가 매수: 지정가 × 수량만큼 현금을 묶어 두고, 가치가 지정가 이하로 내려오면 체결
//   (더 싸게 체결되면 차액은 돌려준다)
// - 지정가 매도: 지분을 묶어 두고, 가치가 지정가 이상으로 오르면 체결
// - 조건 주문: 아무것도 묶지 않고 기다리다가, 가치가 기준 가격 이상/이하가 되면 그때 가치로 체결
//   (그 순간 돈·지분이 모자라면 취소)

import type { Card } from "./cards.ts";
import type { Game } from "./game.ts";
import type { SentWreath } from "./wreath-core.ts";

export type Side = "buy" | "sell";
export type OrderType = "market" | "limit" | "stop";
export type OrderStatus = "open" | "filled" | "cancelled";
export type Trigger = "above" | "below"; // 기준 가격 이상이 되면 / 이하가 되면

export interface Holding {
  qty: number;
  avg: number;
  since?: number; // 처음 산 시각 (그 뒤에 나온 흥행 공시만 배당을 받는다). 없으면 예전부터 갖고 있던 것
  // 상장 폐지 정산용: 목록에 있을 때 마지막으로 본 가치·제목, 목록에서 사라진 시각
  last?: number;
  title?: string;
  poster?: string;
  missingSince?: number;
}

export interface Order {
  id: string;
  listingId: string;
  side: Side;
  type: OrderType;
  qty: number;
  limit?: number; // 지정가
  trigger?: number; // 조건 주문 기준 가격
  when?: Trigger;
  status: OrderStatus;
  createdAt: number;
  filledAt?: number;
  fillPrice?: number;
  delisted?: boolean; // 상장 폐지로 마지막 가치에 정산한 회수
  ipo?: boolean; // 공모주 배정 (공모가로 투자)
  missingSince?: number; // 대기 주문의 작품이 목록에서 사라진 시각 (DELIST_GRACE_MS 뒤 취소)
  title?: string; // 작품 이름: 작품이 목록에서 사라져도(최종 막·목록 일부 누락) 티켓·내역에 이름을 보여 주려고
  // 상장 폐지 정산의 커튼콜 화면용 (보유 기록은 정산하면서 지워진다): 평균 단가·처음 산 때·포스터
  avg?: number;
  since?: number;
  poster?: string;
}

export interface Ledger {
  cash: number; // 투자 가능 금액 (지정가 매수·공모주 청약으로 묶인 돈 제외)
  holdings: Record<string, Holding>;
  orders: Order[]; // 최신순
  subs?: Subscription[]; // 공모주 청약 (최신순)
  dividends?: Dividend[]; // 받은 흥행 배당 (최신순) — 같은 배당을 두 번 받지 않게 key 로 확인한다
  alerts?: PriceAlert[]; // 목표가 알림 (최신순)
  checkin?: Checkin; // 출석 체크
  bonus?: number; // 받은 보상 합계 (출석·흥행 예측) — 관리자 지급처럼 원금으로 본다 (수익률이 부풀려지지 않게)
  badges?: Record<string, number>; // 달성한 업적 → 달성 시각 (badges.ts)
  predictions?: Prediction[]; // 흥행 예측 (최신순)
  game?: Game; // 오늘의 미션 · 관객 레벨 (game.ts)
  cards?: Record<string, Card>; // 포스터 카드 "작품id:종류" → 카드 (cards.ts)
  spent?: number; // 응원 화환에 쓴 돈 합계 — 수익률 계산 때 번 돈으로 친다 (wreath-core.ts)
  wreaths?: SentWreath[]; // 보낸 화환 (최신순)
}

export interface Checkin {
  last: string; // 마지막으로 출석한 날 (한국 시간 "2026-10-29")
  streak: number; // 연속 출석 일수
  days: number; // 모두 출석한 일수
}

// 흥행 예측: "내일 박스오피스 1위는?" 같은 문제에 한 작품을 골라 두고, 결과가 나오면 맞힌 만큼 보상 (predict-server.ts)
export interface Prediction {
  qid: string; // 문제 id ("movie-2026-10-30")
  category: "영화" | "뮤지컬";
  date: string; // 맞힐 날 ("2026-10-30")
  pick: string; // 고른 작품 제목
  reward: number; // 맞히면 받는 돈 (고를 때의 배당)
  at: number;
  result?: "win" | "lose";
  answer?: string; // 실제 1위
  settledAt?: number;
}

// 목표가 알림: 가치가 정한 가격 이상/이하가 되면 한 번 알린다 (주문은 하지 않는다)
export interface PriceAlert {
  id: string;
  listingId: string;
  title: string;
  when: Trigger; // above = 이상이 되면, below = 이하가 되면
  price: number;
  createdAt: number;
  triggeredAt?: number; // 알린 시각 (알린 뒤에는 다시 알리지 않는다)
  hitPrice?: number; // 그때의 가치
}

export interface Dividend {
  key: string; // 작품id:공시id
  listingId: string;
  title: string;
  reason: string; // "누적 관객 100만 돌파"
  perShare: number;
  qty: number;
  at: number; // 받은 시각
}

// 공모주 청약: 상장 전 작품을 공모가(상장 예정가)에 미리 신청하고, 상장일에 경쟁률에 따라 배정받는다
export interface Subscription {
  listingId: string;
  title: string;
  poster?: string; // 배정 주문의 티켓용
  qty: number; // 청약 수량
  price: number; // 공모가
  at: number;
  status: "open" | "allotted" | "cancelled";
  allotted?: number; // 배정받은 수량
  rate?: number; // 경쟁률 (청약 수량 합 ÷ 공모 물량)
  missingSince?: number; // 상장 전에 작품이 목록에서 사라진 시각 (DELIST_GRACE_MS 뒤 청약 취소)
}

export interface OrderRequest {
  listingId: string;
  side: Side;
  type: OrderType;
  qty: number;
  limit?: number;
  trigger?: number;
  when?: Trigger;
  title?: string; // 티켓·내역용 (작품이 목록에서 빠져도 이름·포스터가 남게)
  poster?: string;
}

export type OrderOutcome =
  | { ok: true; ledger: Ledger; order: Order }
  | { ok: false; error: string };

export const LIMIT_BAND = 0.3; // 지정가는 현재 가치의 ±30% 안에서
const KEEP_CLOSED = 100; // 끝난 주문은 최근 100건만 보관

// 호가 단위: 가격대별로 지정가를 맞추는 간격 (국내 주식 호가 단위를 단순화)
export function priceStep(price: number): number {
  if (price < 2000) return 1;
  if (price < 5000) return 5;
  if (price < 20000) return 10;
  if (price < 50000) return 50;
  if (price < 200000) return 100;
  return 500;
}

export function roundToStep(price: number): number {
  const s = priceStep(price);
  return Math.max(s, Math.round(price / s) * s);
}

// 지정가 매수·공모주 청약으로 묶여 있는 돈
export function reservedCash(l: Ledger): number {
  const orders = l.orders
    .filter((o) => o.status === "open" && o.side === "buy" && o.type === "limit")
    .reduce((s, o) => s + (o.limit ?? 0) * o.qty, 0);
  const subs = (l.subs ?? []).filter((s) => s.status === "open").reduce((s, x) => s + x.price * x.qty, 0);
  return orders + subs;
}

// 지정가 매도로 묶이지 않은, 지금 팔 수 있는 지분 (조건 주문은 묶지 않는다)
export function sellableQty(l: Ledger, listingId: string): number {
  const held = l.holdings[listingId]?.qty ?? 0;
  const locked = l.orders
    .filter((o) => o.status === "open" && o.side === "sell" && o.type === "limit" && o.listingId === listingId)
    .reduce((s, o) => s + o.qty, 0);
  return Math.max(0, held - locked);
}

function trimOrders(orders: Order[]): Order[] {
  const open = orders.filter((o) => o.status === "open");
  const closed = orders.filter((o) => o.status !== "open").slice(0, KEEP_CLOSED);
  return [...open, ...closed].sort((a, b) => b.createdAt - a.createdAt);
}

// 체결 처리: 지분·현금 반영 (지정가 매수는 묶어 둔 돈에서 정산)
function settle(l: Ledger, o: Order, price: number, now: number): Ledger {
  const holdings = { ...l.holdings };
  let cash = l.cash;
  const cur = holdings[o.listingId];
  if (o.side === "buy") {
    const qty = (cur?.qty ?? 0) + o.qty;
    const avg = Math.round(((cur?.qty ?? 0) * (cur?.avg ?? 0) + o.qty * price) / qty);
    holdings[o.listingId] = { ...cur, qty, avg, last: price, missingSince: undefined, since: cur?.since ?? now };
    cash -= o.type === "limit" ? (price - (o.limit ?? price)) * o.qty : price * o.qty;
  } else {
    const remain = (cur?.qty ?? 0) - o.qty;
    if (remain > 0) holdings[o.listingId] = { ...cur!, qty: remain, last: price };
    else delete holdings[o.listingId];
    cash += price * o.qty;
  }
  const filled: Order = { ...o, status: "filled", filledAt: now, fillPrice: price };
  const orders = l.orders.some((x) => x.id === o.id)
    ? l.orders.map((x) => (x.id === o.id ? filled : x))
    : [filled, ...l.orders];
  return { ...l, cash, holdings, orders: trimOrders(orders) };
}

let seq = 0;
function newId(now: number): string {
  seq = (seq + 1) % 1000;
  return `o${now.toString(36)}${seq}`;
}

export function placeOrder(l: Ledger, req: OrderRequest, price: number, now = Date.now()): OrderOutcome {
  const { listingId, side, type, qty } = req;
  if (!Number.isInteger(qty) || qty < 1) return { ok: false, error: "수량은 1주 이상의 정수여야 해요." };
  if (!(price > 0)) return { ok: false, error: "존재하지 않는 작품이에요." };

  // 값이 없는 칸은 넣지 않는다 (Firestore 는 undefined 를 받지 않는다)
  const base: Order = {
    id: newId(now),
    listingId,
    side,
    type,
    qty,
    status: "open",
    createdAt: now,
    ...(req.title && { title: req.title }),
    ...(req.poster && { poster: req.poster }),
  };

  if (type === "market") {
    if (side === "buy" && price * qty > l.cash) return { ok: false, error: "투자 가능 금액이 부족해요." };
    if (side === "sell" && qty > sellableQty(l, listingId))
      return { ok: false, error: "회수할 수 있는 지분이 부족해요." };
    const ledger = settle(l, base, price, now);
    return { ok: true, ledger, order: ledger.orders[0] };
  }

  if (type === "stop") {
    const { trigger = 0, when } = req;
    if (!Number.isInteger(trigger) || trigger < 1 || (when !== "above" && when !== "below"))
      return { ok: false, error: "기준 가격을 입력해 주세요." };
    if (trigger < price * (1 - LIMIT_BAND) || trigger > price * (1 + LIMIT_BAND))
      return { ok: false, error: `기준 가격은 현재 가치의 ±${LIMIT_BAND * 100}% 안에서 정해 주세요.` };
    if (when === "above" ? trigger <= price : trigger >= price)
      return { ok: false, error: `기준 가격은 지금 가치보다 ${when === "above" ? "높아야" : "낮아야"} 해요.` };
    if (side === "buy" && trigger * qty > l.cash) return { ok: false, error: "투자 가능 금액이 부족해요." };
    if (side === "sell" && qty > (l.holdings[listingId]?.qty ?? 0))
      return { ok: false, error: "회수할 수 있는 지분이 부족해요." };
    const order: Order = { ...base, trigger, when };
    return { ok: true, ledger: { ...l, orders: trimOrders([order, ...l.orders]) }, order };
  }

  const limit = req.limit ?? 0;
  if (!Number.isInteger(limit) || limit < 1) return { ok: false, error: "지정 가격을 입력해 주세요." };
  if (limit < price * (1 - LIMIT_BAND) || limit > price * (1 + LIMIT_BAND))
    return { ok: false, error: `지정 가격은 현재 가치의 ±${LIMIT_BAND * 100}% 안에서 정해 주세요.` };

  const order: Order = { ...base, limit };
  if (side === "buy") {
    if (limit * qty > l.cash) return { ok: false, error: "투자 가능 금액이 부족해요." };
    const reserved: Ledger = { ...l, cash: l.cash - limit * qty, orders: trimOrders([order, ...l.orders]) };
    // 이미 지정가보다 싸면 바로 체결
    if (price <= limit) {
      const ledger = settle(reserved, order, price, now);
      return { ok: true, ledger, order: ledger.orders.find((o) => o.id === order.id)! };
    }
    return { ok: true, ledger: reserved, order };
  }

  if (qty > sellableQty(l, listingId)) return { ok: false, error: "회수할 수 있는 지분이 부족해요." };
  const pending: Ledger = { ...l, orders: trimOrders([order, ...l.orders]) };
  if (price >= limit) {
    const ledger = settle(pending, order, price, now);
    return { ok: true, ledger, order: ledger.orders.find((o) => o.id === order.id)! };
  }
  return { ok: true, ledger: pending, order };
}

export function cancelOrder(l: Ledger, orderId: string): Ledger {
  const o = l.orders.find((x) => x.id === orderId);
  if (!o || o.status !== "open") return l;
  return {
    ...l,
    cash: o.side === "buy" && o.type === "limit" ? l.cash + (o.limit ?? 0) * o.qty : l.cash,
    orders: l.orders.map((x) => (x.id === orderId ? { ...x, status: "cancelled" as const } : x)),
  };
}

// 시세가 움직일 때마다: 조건에 닿은 지정가·조건 주문을 체결
export function matchOrders(
  l: Ledger,
  priceOf: (listingId: string) => number | undefined,
  now = Date.now()
): { ledger: Ledger; fills: Order[] } {
  let ledger = l;
  const fills: Order[] = [];
  for (const o of l.orders) {
    if (o.status !== "open" || o.type === "market") continue;
    const price = priceOf(o.listingId);
    if (price === undefined) continue;
    if (o.type === "stop") {
      const hit = o.when === "above" ? price >= o.trigger! : price <= o.trigger!;
      if (!hit) continue;
      const short = o.side === "buy" ? price * o.qty > ledger.cash : o.qty > sellableQty(ledger, o.listingId);
      if (short) {
        ledger = cancelOrder(ledger, o.id); // 그 순간 돈·지분이 모자라면 취소
        continue;
      }
      ledger = settle(ledger, o, price, now);
      fills.push(ledger.orders.find((x) => x.id === o.id)!);
      continue;
    }
    const hit = o.side === "buy" ? price <= o.limit! : price >= o.limit!;
    if (!hit) continue;
    if (o.side === "sell" && (ledger.holdings[o.listingId]?.qty ?? 0) < o.qty) {
      ledger = cancelOrder(ledger, o.id); // 지분이 사라졌으면 취소
      continue;
    }
    ledger = settle(ledger, o, price, now);
    fills.push(ledger.orders.find((x) => x.id === o.id)!);
  }
  return { ledger, fills };
}

// ── 공모주 청약 ────────────────────────────────────────
// 공모 물량은 발행 지분의 10%. 청약 수량이 물량보다 많으면 비율대로 나누되 1주는 꼭 배정한다 (균등 배정)
export const IPO_OFFER = 10_000;
export const IPO_MAX_QTY = 1_000; // 한 사람이 청약할 수 있는 수량
const KEEP_SUBS = 30; // 끝난 청약은 최근 30건만 보관

function trimSubs(subs: Subscription[]): Subscription[] {
  const open = subs.filter((s) => s.status === "open");
  const closed = subs.filter((s) => s.status !== "open").slice(0, KEEP_SUBS);
  return [...open, ...closed].sort((a, b) => b.at - a.at);
}

// 신청 몰림(경쟁률) 표시: '예매'가 좌석 보장처럼 들리지 않게, 몰리면 나눠 받는다는 걸 말로
export function rateText(total: number): string {
  return total <= IPO_OFFER ? "물량 안 · 신청한 만큼 받아요" : `물량의 ${(total / IPO_OFFER).toFixed(1)}배 · 나눠 받아요`;
}

// 내 청약에 배정될 수량 (total = 모든 회원의 청약 수량 합, 내 것 포함)
export function allotmentOf(qty: number, total: number): number {
  if (total <= IPO_OFFER) return qty;
  return Math.max(1, Math.floor((qty * IPO_OFFER) / total));
}

// 청약 (같은 작품에 이미 청약했으면 수량을 바꾼다: 먼저 낸 청약금을 돌려받고 새로 낸다)
export function subscribe(
  l: Ledger,
  s: { listingId: string; title: string; poster?: string; qty: number; price: number },
  now = Date.now()
): { ok: true; ledger: Ledger } | { ok: false; error: string } {
  if (!Number.isInteger(s.qty) || s.qty < 1) return { ok: false, error: "수량은 1주 이상의 정수여야 해요." };
  if (s.qty > IPO_MAX_QTY) return { ok: false, error: `한 사람이 ${IPO_MAX_QTY.toLocaleString("ko-KR")}주까지 예매할 수 있어요.` };
  const prev = (l.subs ?? []).find((x) => x.listingId === s.listingId && x.status === "open");
  const cash = l.cash + (prev ? prev.price * prev.qty : 0);
  if (s.price * s.qty > cash) return { ok: false, error: "투자 가능 금액이 부족해요." };
  const others = (l.subs ?? []).filter((x) => x !== prev);
  // Firestore 는 값이 없는(undefined) 칸을 받지 않는다 → 포스터가 없으면 칸째로 뺀다
  const { poster, ...rest } = s;
  const sub: Subscription = { ...rest, ...(poster && { poster }), at: now, status: "open" };
  return { ok: true, ledger: { ...l, cash: cash - s.price * s.qty, subs: trimSubs([sub, ...others]) } };
}

export function cancelSubscription(l: Ledger, listingId: string): Ledger {
  const sub = (l.subs ?? []).find((x) => x.listingId === listingId && x.status === "open");
  if (!sub) return l;
  return {
    ...l,
    cash: l.cash + sub.price * sub.qty,
    subs: trimSubs((l.subs ?? []).map((x) => (x === sub ? { ...x, status: "cancelled" as const } : x))),
  };
}

// 상장일 배정: 배정 수량만큼 공모가로 투자하고, 남은 청약금은 돌려받는다
export function allotSubscription(l: Ledger, listingId: string, total: number, now = Date.now()): { ledger: Ledger; sub?: Subscription } {
  const sub = (l.subs ?? []).find((x) => x.listingId === listingId && x.status === "open");
  if (!sub) return { ledger: l };
  const allotted = allotmentOf(sub.qty, total);
  const done: Subscription = { ...sub, status: "allotted", allotted, rate: total / IPO_OFFER };
  // 청약금 전체를 돌려받은 뒤 배정 수량만큼 공모가로 사는 것과 같다
  let ledger: Ledger = {
    ...l,
    cash: l.cash + sub.price * sub.qty,
    subs: trimSubs((l.subs ?? []).map((x) => (x === sub ? done : x))),
  };
  const order: Order = {
    id: newId(now),
    listingId,
    side: "buy",
    type: "market",
    qty: allotted,
    status: "open",
    createdAt: now,
    ipo: true,
    title: sub.title,
    ...(sub.poster && { poster: sub.poster }),
  };
  ledger = settle(ledger, order, sub.price, now);
  return { ledger, sub: done };
}

// ── 목표가 알림 ────────────────────────────────────────
export const MAX_ALERTS = 30; // 대기 중인 알림은 30개까지
const KEEP_FIRED_ALERTS = 30; // 알린 것은 최근 30개만 보관

function trimAlerts(alerts: PriceAlert[]): PriceAlert[] {
  const waiting = alerts.filter((a) => !a.triggeredAt);
  const fired = alerts.filter((a) => a.triggeredAt).slice(0, KEEP_FIRED_ALERTS);
  return [...waiting, ...fired].sort((a, b) => b.createdAt - a.createdAt);
}

// 지금 가치보다 높으면 "이상이 되면", 낮으면 "이하가 되면"
export function addAlert(
  l: Ledger,
  a: { listingId: string; title: string; price: number },
  current: number,
  now = Date.now()
): { ok: true; ledger: Ledger } | { ok: false; error: string } {
  if (!Number.isInteger(a.price) || a.price < 1) return { ok: false, error: "알림 가격을 입력해 주세요." };
  if (a.price === current) return { ok: false, error: "지금 가치와 다른 가격으로 정해 주세요." };
  if ((l.alerts ?? []).filter((x) => !x.triggeredAt).length >= MAX_ALERTS)
    return { ok: false, error: `가격 알림은 ${MAX_ALERTS}개까지 걸 수 있어요.` };
  const alert: PriceAlert = { id: newId(now), ...a, when: a.price > current ? "above" : "below", createdAt: now };
  return { ok: true, ledger: { ...l, alerts: trimAlerts([alert, ...(l.alerts ?? [])]) } };
}

export function removeAlert(l: Ledger, id: string): Ledger {
  return { ...l, alerts: (l.alerts ?? []).filter((a) => a.id !== id) };
}

// 시세가 움직일 때마다: 목표가에 닿은 알림을 표시하고 돌려준다
export function checkAlerts(
  l: Ledger,
  priceOf: (listingId: string) => number | undefined,
  now = Date.now()
): { ledger: Ledger; fired: PriceAlert[] } {
  const fired: PriceAlert[] = [];
  const alerts = (l.alerts ?? []).map((a) => {
    if (a.triggeredAt) return a;
    const p = priceOf(a.listingId);
    if (p === undefined || (a.when === "above" ? p < a.price : p > a.price)) return a;
    const done = { ...a, triggeredAt: now, hitPrice: p };
    fired.push(done);
    return done;
  });
  return fired.length ? { ledger: { ...l, alerts }, fired } : { ledger: l, fired };
}

// ── 흥행 배당 ──────────────────────────────────────────
const KEEP_DIVIDENDS = 100;

// 배당 지급: 공시(at) 전부터 갖고 있던 작품이면 지금 보유 수량 × 1주당 배당금을 현금으로. 같은 key 는 한 번만
export function payDividends(
  l: Ledger,
  events: { key: string; listingId: string; title: string; reason: string; perShare: number; at: number }[],
  now = Date.now()
): { ledger: Ledger; paid: Dividend[] } {
  const done = new Set((l.dividends ?? []).map((d) => d.key));
  const paid: Dividend[] = [];
  let cash = l.cash;
  for (const e of events) {
    const h = l.holdings[e.listingId];
    if (done.has(e.key) || !h || (h.since !== undefined && h.since > e.at)) continue;
    done.add(e.key);
    cash += e.perShare * h.qty;
    paid.push({ key: e.key, listingId: e.listingId, title: e.title, reason: e.reason, perShare: e.perShare, qty: h.qty, at: now });
  }
  if (!paid.length) return { ledger: l, paid };
  return { ledger: { ...l, cash, dividends: [...paid, ...(l.dividends ?? [])].slice(0, KEEP_DIVIDENDS) }, paid };
}

// ── 상장 폐지 정산 ─────────────────────────────────────
// 보유한 작품이 목록에서 사라지면 DELIST_GRACE_MS 동안 기다렸다가(작품 데이터 서버가 잠깐 응답하지 않은 것일 수 있다)
// 그래도 없으면 미체결 주문을 취소하고, 마지막으로 본 가치(없으면 평균 단가)로 전량 회수한다.
export const DELIST_GRACE_MS = 6 * 3600000;
const MARK_MOVE = 0.005; // 마지막 가치는 0.5% 넘게 달라졌을 때만 새로 적는다 (저장을 자주 하지 않게)

export function reconcileHoldings(
  l: Ledger,
  listed: (listingId: string) => { price: number; title: string; poster?: string } | undefined,
  now = Date.now()
): { ledger: Ledger; settled: Order[] } {
  let ledger = l;
  const settled: Order[] = [];
  for (const [id, h] of Object.entries(l.holdings)) {
    const seen = listed(id);
    if (seen) {
      const moved = !h.last || Math.abs(seen.price / h.last - 1) > MARK_MOVE;
      if (moved || h.title !== seen.title || h.poster !== seen.poster || h.missingSince) {
        ledger = {
          ...ledger,
          holdings: { ...ledger.holdings, [id]: { ...h, last: seen.price, title: seen.title, poster: seen.poster, missingSince: undefined } },
        };
      }
      continue;
    }
    if (!h.missingSince) {
      ledger = { ...ledger, holdings: { ...ledger.holdings, [id]: { ...h, missingSince: now } } };
      continue;
    }
    if (now - h.missingSince < DELIST_GRACE_MS) continue;
    for (const o of ledger.orders) if (o.status === "open" && o.listingId === id) ledger = cancelOrder(ledger, o.id);
    const order: Order = {
      id: newId(now),
      listingId: id,
      side: "sell",
      type: "market",
      qty: h.qty,
      status: "open",
      createdAt: now,
      delisted: true,
      title: h.title,
      avg: h.avg,
      since: h.since,
      poster: h.poster,
    };
    ledger = settle(ledger, order, h.last ?? h.avg, now);
    settled.push(ledger.orders.find((x) => x.id === order.id)!);
  }
  // 보유하지 않은 작품에 걸어 둔 대기 주문(지정가 매수 등): 같은 기준으로 기다렸다가 취소해서 묶인 돈을 돌려준다
  for (const o of ledger.orders) {
    if (o.status !== "open" || ledger.holdings[o.listingId]) continue;
    if (listed(o.listingId)) {
      if (o.missingSince) ledger = { ...ledger, orders: ledger.orders.map((x) => (x.id === o.id ? { ...x, missingSince: undefined } : x)) };
    } else if (!o.missingSince) {
      ledger = { ...ledger, orders: ledger.orders.map((x) => (x.id === o.id ? { ...x, missingSince: now } : x)) };
    } else if (now - o.missingSince >= DELIST_GRACE_MS) {
      ledger = cancelOrder(ledger, o.id);
    }
  }
  // 상장 전에 작품이 목록에서 사라진 공모주 청약: 같은 기준으로 기다렸다가 취소하고 청약금을 돌려준다
  for (const s of ledger.subs ?? []) {
    if (s.status !== "open") continue;
    const mark = (missingSince: number | undefined) => {
      ledger = { ...ledger, subs: (ledger.subs ?? []).map((x) => (x === s ? { ...x, missingSince } : x)) };
    };
    if (listed(s.listingId)) {
      if (s.missingSince) mark(undefined);
    } else if (!s.missingSince) {
      mark(now);
    } else if (now - s.missingSince >= DELIST_GRACE_MS) {
      ledger = cancelSubscription(ledger, s.listingId);
    }
  }
  return { ledger, settled };
}

// ── 출석 체크 ──────────────────────────────────────────
// 하루 한 번 (한국 시간 기준). 매일 1만 원, 7일 연속마다 5만 원 더
export const CHECKIN_REWARD = 10_000;
export const STREAK_DAYS = 7;
export const STREAK_BONUS = 50_000;

// 한국 시간 날짜 "2026-10-29"
export function kstDate(now = Date.now()): string {
  return new Date(now + 9 * 3600000).toISOString().slice(0, 10);
}

export function checkedInToday(l: Ledger, now = Date.now()): boolean {
  return l.checkin?.last === kstDate(now);
}

export function checkIn(
  l: Ledger,
  now = Date.now()
): { ok: true; ledger: Ledger; reward: number; streak: number } | { ok: false; error: string } {
  const today = kstDate(now);
  const c = l.checkin;
  if (c?.last === today) return { ok: false, error: "오늘은 이미 출석했어요." };
  const streak = c?.last === kstDate(now - 86400000) ? c.streak + 1 : 1;
  const reward = CHECKIN_REWARD + (streak % STREAK_DAYS === 0 ? STREAK_BONUS : 0);
  return {
    ok: true,
    reward,
    streak,
    ledger: { ...l, cash: l.cash + reward, bonus: (l.bonus ?? 0) + reward, checkin: { last: today, streak, days: (c?.days ?? 0) + 1 } },
  };
}

// ── 흥행 예측 ──────────────────────────────────────────
const KEEP_PREDICTIONS = 60;

// 마감(맞힐 날 0시) 전까지 고르고, 다시 고르면 바꾼다
export function placePrediction(
  l: Ledger,
  p: Omit<Prediction, "at" | "result" | "answer" | "settledAt">,
  deadline: number,
  now = Date.now()
): { ok: true; ledger: Ledger } | { ok: false; error: string } {
  if (now >= deadline) return { ok: false, error: "마감된 문제예요." };
  const rest = (l.predictions ?? []).filter((x) => x.qid !== p.qid);
  return { ok: true, ledger: { ...l, predictions: [{ ...p, at: now }, ...rest].slice(0, KEEP_PREDICTIONS) } };
}

// 결과가 나온 문제를 채점: 맞히면 보상을 현금으로 (원금으로 본다)
//   winner = 맞힌 선택지 (후보 제목, 또는 1위가 후보 밖이면 "그 밖의 작품"), answer = 실제 1위
export function settlePredictions(
  l: Ledger,
  resultOf: (qid: string) => { winner: string; answer: string } | undefined,
  now = Date.now()
): { ledger: Ledger; settled: Prediction[] } {
  const settled: Prediction[] = [];
  let won = 0;
  const key = (t: string) => t.replace(/\s+/g, "");
  const predictions = (l.predictions ?? []).map((p) => {
    const r = p.result ? undefined : resultOf(p.qid);
    if (!r) return p;
    const win = key(r.winner) === key(p.pick);
    if (win) won += p.reward;
    const done: Prediction = { ...p, result: win ? "win" : "lose", answer: r.answer, settledAt: now };
    settled.push(done);
    return done;
  });
  if (!settled.length) return { ledger: l, settled };
  return { ledger: { ...l, predictions, cash: l.cash + won, bonus: (l.bonus ?? 0) + won }, settled };
}

// ── 업적 ───────────────────────────────────────────────
export function unlockBadges(l: Ledger, ids: string[], now = Date.now()): Ledger {
  const fresh = ids.filter((id) => !l.badges?.[id]);
  if (!fresh.length) return l;
  return { ...l, badges: { ...l.badges, ...Object.fromEntries(fresh.map((id) => [id, now])) } };
}

// 저장된 원장 검증 (이전 버전 { cash, holdings } 도 받아들인다)
export function parseLedger(raw: unknown, fallbackCash: number): Ledger {
  const v = (raw && typeof raw === "object" ? raw : {}) as Partial<Ledger>;
  return {
    cash: typeof v.cash === "number" && Number.isFinite(v.cash) ? v.cash : fallbackCash,
    // 빈 값(null) 하나가 화면 전체(관리자 회원 목록 포함)를 멈추지 않게 항목마다 거른다
    holdings: v.holdings && typeof v.holdings === "object" ? Object.fromEntries(Object.entries(v.holdings).filter(([, h]) => h && typeof h === "object")) : {},
    orders: Array.isArray(v.orders) ? v.orders.filter((o) => o && typeof o === "object") : [],
    ...(Array.isArray(v.subs) && { subs: v.subs }),
    ...(Array.isArray(v.dividends) && { dividends: v.dividends }),
    ...(Array.isArray(v.alerts) && { alerts: v.alerts }),
    ...(v.checkin && typeof v.checkin === "object" && { checkin: v.checkin }),
    ...(typeof v.bonus === "number" && Number.isFinite(v.bonus) && { bonus: v.bonus }),
    ...(v.badges && typeof v.badges === "object" && { badges: v.badges }),
    ...(Array.isArray(v.predictions) && { predictions: v.predictions }),
    ...(v.game && typeof v.game === "object" && Number.isFinite(v.game.xp) && Number.isFinite(v.game.level) && { game: v.game }),
    ...(v.cards && typeof v.cards === "object" && !Array.isArray(v.cards) && { cards: v.cards }),
    ...(typeof v.spent === "number" && Number.isFinite(v.spent) && v.spent > 0 && { spent: v.spent }),
    ...(Array.isArray(v.wreaths) && { wreaths: v.wreaths.filter((w) => w && typeof w.listingId === "string" && typeof w.at === "number") }),
  };
}
