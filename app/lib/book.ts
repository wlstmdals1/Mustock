// 호가 (서버·브라우저 공용, 순수 함수): 지금 가치를 가운데 두고 위로 팔려는 물량, 아래로 사려는 물량을 호가 단위 간격으로 쌓는다.
// 회원끼리 주문을 맞붙이지 않는 모의 시장이라 물량은 봇이 내놓은 것으로 보고, "작품 + 4초 틱 번호"로 정해져 모든 화면이 같은 호가를 본다.
// 투자(시장가 매수)는 팔려는 쪽(asks)을, 회수는 사려는 쪽(bids)을 가까운 칸부터 먹는다 — 작은 주문은 지금 가치 그대로,
// 큰 주문은 여러 칸을 먹어 평균 체결가가 불리해진다. 내가 먹은 물량은 그 틱 동안 빠진다 (market.tsx bookFor·placeOrder).
import { priceStep } from "./orders.ts";
import { hash, seedOf } from "./sim.ts";

export const BOOK_LEVELS = 10;
// 한 칸 물량의 크기(원): 1,000만 원으로 시작한 회원이 한 번에 다 사면 7~8칸을 먹는다 (평균 체결가가 0.25~0.6% 불리 — 가격대마다 호가 단위 비율이 달라서)
const LEVEL_WON = 1_200_000;

export interface Level {
  price: number;
  qty: number;
}
// asks: 싼 칸부터(투자할 때 먹는 쪽) · bids: 비싼 칸부터(회수할 때 먹는 쪽). 둘 다 첫 칸은 지금 가치
export interface Book {
  asks: Level[];
  bids: Level[];
}

// 객석 반응(체결강도): 최근 틱 중 오른 틱 / 내린 틱 × 100 (100 보다 크면 사려는 힘이 강함). '왜 이 가치?'와 호가 기울기가 같이 쓴다
export function pressureOf(history: number[]): number {
  let up = 0;
  let down = 0;
  // 최근 틱 전부(최대 90틱 ≈ 6분): 21틱(80초)만 보면 몇 분 사이에 53% → 122% 로 출렁여 읽을 수가 없다
  for (let i = 1; i < history.length; i++) {
    if (history[i] > history[i - 1]) up++;
    else if (history[i] < history[i - 1]) down++;
  }
  return down === 0 ? (up === 0 ? 100 : 200) : Math.min(500, (up / down) * 100);
}

// 호가 기울기: 객석 반응이 사려는 쪽이면 사려는 물량을 두껍게·팔려는 물량을 얇게 (최대 약 1.3배) — 판매·구매 대기 막대가 분위기를 보이고,
// 살 사람이 몰릴 때 사면 조금 더 불리하다
export function tiltOf(pressure: number): number {
  return Math.min(1.33, Math.max(0.75, Math.sqrt(pressure / 100)));
}

export function bookOf(listingId: string, price: number, tick: number, tilt = 1): Book {
  const step = priceStep(price);
  const base = Math.max(1, LEVEL_WON / price);
  const seed = seedOf(listingId);
  // 지금 가치에서 멀수록 물량이 조금 두껍다 (+ 틱마다 달라지는 흔들림). 팔려는 쪽(0)은 ÷기울기, 사려는 쪽(1)은 ×기울기
  const level = (k: number, side: 0 | 1, p: number): Level => ({
    price: p,
    qty: Math.max(1, Math.round(base * (side ? tilt : 1 / tilt) * (0.5 + 0.1 * k + 0.6 * (hash(seed, tick, k * 2 + side) / 2 ** 32)))),
  });
  const up = Math.floor(price / step) * step; // 지금 가치가 호가 단위 사이에 있어도 다음 칸은 단위에 맞춘다
  const down = Math.ceil(price / step) * step;
  const asks = [level(0, 0, price)];
  const bids = [level(0, 1, price)];
  for (let k = 1; k < BOOK_LEVELS; k++) {
    asks.push(level(k, 0, up + k * step));
    if (down - k * step > 0) bids.push(level(k, 1, down - k * step));
  }
  return { asks, bids };
}

// 이 틱에 이미 먹은 물량을 앞 칸부터 뺀다 (다 먹은 칸은 지운다 — 마지막 칸은 0주로라도 남겨 가격을 안다)
export function consume(levels: Level[], used: number): Level[] {
  let left = used;
  const out: Level[] = [];
  for (const l of levels) {
    if (left >= l.qty) {
      left -= l.qty;
      continue;
    }
    out.push(left > 0 ? { ...l, qty: l.qty - left } : l);
    left = 0;
  }
  return out.length ? out : [{ ...levels[levels.length - 1], qty: 0 }];
}

// 가까운 칸부터 qty 주를 먹는다. 호가를 다 먹고 남은 수량은 맨 끝 칸 가격으로.
// avg 는 원 단위로 반올림하고 total = avg × qty (원장이 가격 × 수량으로 정산하니 맞춰 둔다). used = 먹은 칸 수
export function walk(levels: Level[], qty: number): { avg: number; total: number; used: number } {
  let left = qty;
  let sum = 0;
  let used = 0;
  for (const l of levels) {
    if (left <= 0) break;
    const q = Math.min(left, l.qty);
    if (q > 0) {
      sum += q * l.price;
      left -= q;
      used++;
    }
  }
  if (left > 0) sum += left * levels[levels.length - 1].price;
  const avg = qty > 0 ? Math.round(sum / qty) : levels[0].price;
  return { avg, total: avg * qty, used };
}

// cash 로 살 수 있는 가장 많은 수량 (호가를 먹을수록 비싸지니 나눗셈 대신 찾아본다)
export function maxBuy(asks: Level[], cash: number): number {
  let lo = 0;
  let hi = Math.floor(cash / asks[0].price); // 평균 체결가는 첫 칸보다 싸지 않다
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (walk(asks, mid).total <= cash) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}
