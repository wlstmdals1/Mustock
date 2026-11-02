"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Listing } from "@/app/lib/data";
import { daysToListing, mulberry32 } from "@/app/lib/data";
import { useMarket, type Live } from "@/app/lib/market";
import { groupDigits } from "@/app/lib/format";
import { useMoney } from "@/app/lib/currency";
import { priceStep } from "@/app/lib/orders";
import { tickRows, timeText } from "@/app/lib/quotes";
import { Term } from "./Term";

const LEVELS = 10; // 매도·매수 각 10호가
export const PICK_PRICE_EVENT = "mustock:pick-price";

export interface PickPriceDetail {
  id: string;
  price: number;
}

// 호가를 누르면 주문 패널이 그 가격을 지정가로 받는다
export function pickPrice(detail: PickPriceDetail) {
  window.dispatchEvent(new CustomEvent<PickPriceDetail>(PICK_PRICE_EVENT, { detail }));
}

// 문자열 → 0~1 결정적 난수 (서버 렌더와 브라우저가 같은 값을 내도록)
function noise(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return mulberry32(h >>> 0)();
}

interface Level {
  price: number;
  qty: number;
  mine: number; // 내 대기 주문 수량
}

// 모의 호가: 현재 가치를 기준으로 호가 단위만큼 위(매도)·아래(매수)에 잔량을 깐다.
// 잔량은 작품 인기도와 거리에 비례하고, 호가마다 고유한 기본값 + 틱마다 바뀌는 흔들림.
function buildBook(l: Listing, live: Live, mineAt: (side: "buy" | "sell", p: number) => number) {
  const step = priceStep(live.price);
  // 최우선 매수호가 = 현재가 이하에서 가장 가까운 호가, 최우선 매도호가 = 그 바로 위
  const bestBid = Math.floor(live.price / step) * step;
  const bestAsk = bestBid + step;
  const pop = (l.info.booking ?? 1) + 1;
  const tickSeed = Math.round(live.volume); // 틱마다 바뀌고, 첫 화면은 서버와 같다
  const qtyAt = (price: number, depth: number) => {
    const base = pop * 18 * (0.6 + depth * 0.12);
    const level = 0.5 + noise(`${l.id}|${price}`); // 같은 호가는 비슷한 크기 유지
    const wobble = 0.7 + 0.6 * noise(`${l.id}|${price}|${tickSeed}`);
    return Math.max(1, Math.round(base * level * wobble));
  };
  const asks: Level[] = Array.from({ length: LEVELS }, (_, i) => {
    const price = bestAsk + i * step;
    const mine = mineAt("sell", price);
    return { price, qty: qtyAt(price, i) + mine, mine };
  }).reverse(); // 위에서부터 높은 가격
  const bids: Level[] = Array.from({ length: LEVELS }, (_, i) => {
    const price = bestBid - i * step;
    const mine = mineAt("buy", price);
    return { price, qty: qtyAt(price, i) + mine, mine };
  });
  return { asks, bids, step };
}

// 체결강도: 최근 20틱 중 오른 틱 / 내린 틱 × 100 (100 이상이면 사려는 힘이 강함)
export function buyPressure(history: number[]): number {
  let up = 0;
  let down = 0;
  // 최근 틱 전부(최대 90틱 ≈ 6분): 21틱(80초)만 보면 몇 분 사이에 53% → 122% 로 출렁여 읽을 수가 없다
  const h = history;
  for (let i = 1; i < h.length; i++) {
    if (h[i] > h[i - 1]) up++;
    else if (h[i] < h[i - 1]) down++;
  }
  return down === 0 ? (up === 0 ? 100 : 200) : Math.min(500, (up / down) * 100);
}

type Tab = "book" | "trades";

export function OrderBook({ listing, controls }: { listing: Listing; controls?: ReactNode }) {
  const { lives, orders } = useMarket();
  const m = useMoney();
  const live = lives[listing.id];
  const [tab, setTab] = useState<Tab>("book");
  const scrollRef = useRef<HTMLUListElement>(null);
  const currentRef = useRef<HTMLLIElement>(null);
  const ready = !!live;

  // 호가 목록은 높이를 고정해 스크롤하고, 처음 열 때 현재가가 가운데 오게 맞춘다
  useEffect(() => {
    const box = scrollRef.current;
    const cur = currentRef.current;
    if (!box || !cur) return;
    box.scrollTop = cur.offsetTop - (box.clientHeight - cur.offsetHeight) / 2;
  }, [tab, listing.id, ready]);

  if (!live) return null;

  const dday = daysToListing(listing);
  if (dday !== undefined) {
    return (
      <section className="group/panel flex flex-col rounded-2xl border border-foreground/10 text-center text-sm text-muted @page-xl:h-full">
        <div className="flex items-center gap-1 border-b border-foreground/10 px-5 py-2.5">
          <span className="text-[15px] font-semibold text-foreground">대기 주문</span>
          {controls}
        </div>
        <div className="flex flex-1 flex-col items-center justify-center px-5 py-10">
        <span className="font-semibold text-foreground">{listing.category === "영화" ? "개봉" : "개막"} 전이라 대기 주문이 없어요</span>
        <span className="mt-1">{listing.category === "영화" ? "개봉" : "개막"}일(D-{dday})에 거래가 시작되면 대기 주문과 거래 내역이 보여요.</span>
        </div>
      </section>
    );
  }

  const myOpen = orders.filter((o) => o.listingId === listing.id && o.status === "open" && o.type === "limit");
  const mineAt = (side: "buy" | "sell", p: number) =>
    myOpen.filter((o) => o.side === side && o.limit === p).reduce((s, o) => s + o.qty, 0);
  const { asks, bids } = buildBook(listing, live, mineAt);
  const maxQty = Math.max(...asks.map((a) => a.qty), ...bids.map((b) => b.qty));
  const totalAsk = asks.reduce((s, a) => s + a.qty, 0);
  const totalBid = bids.reduce((s, b) => s + b.qty, 0);
  const pressure = buyPressure(live.history);
  const rateOf = (p: number) => ((p - live.prevClose) / live.prevClose) * 100;
  const tone = (p: number) => (p > live.prevClose ? "text-up" : p < live.prevClose ? "text-down" : "");

  return (
    <section className="group/panel flex flex-col rounded-2xl border border-foreground/10 @page-xl:h-full">
      {/* 창이 좁으면 체결강도가 아래 줄로 내려간다 (탭 글씨는 줄바꿈하지 않는다) */}
      <div className="flex flex-wrap items-center border-b border-foreground/10 px-2">
        {(["book", "trades"] as Tab[]).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            aria-pressed={tab === t}
            className={`relative shrink-0 whitespace-nowrap px-3 py-3 text-[15px] font-semibold ${tab === t ? "" : "text-muted hover:text-foreground"}`}
          >
            {t === "book" ? "대기 주문" : "거래 내역"}
            {tab === t && <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-foreground" />}
          </button>
        ))}
        {controls}
        <span className="ml-auto whitespace-nowrap py-1 pr-2 text-xs text-muted">
          <Term k="pressure" align="right" />{" "}
          <span className={`font-semibold tabular-nums ${pressure >= 100 ? "text-up" : "text-down"}`}>
            {pressure.toFixed(1)}%
          </span>
        </span>
      </div>

      {tab === "book" ? (
        <>
          <div className="grid grid-cols-[1fr_auto_1fr] px-2 pt-2 text-xs text-muted">
            <span className="pl-1">
              <Term k="askQty" align="left" />
            </span>
            <span className="text-center">가격</span>
            <span className="pr-1 text-right">
              <Term k="bidQty" align="right" />
            </span>
          </div>
          <ul ref={scrollRef} className="relative max-h-[392px] overflow-y-auto px-2 py-1 text-sm [scrollbar-width:thin] @page-xl:max-h-none @page-xl:min-h-0 @page-xl:flex-1" aria-label="대기 주문">
            {asks.map((a) => (
              <BookRow key={`a${a.price}`} level={a} side="ask" maxQty={maxQty} rate={rateOf(a.price)} tone={tone(a.price)} current={false} onPick={() => pickPrice({ id: listing.id, price: a.price })} />
            ))}
            {/* 매도·매수 호가 사이: 지금 체결되고 있는 가치 */}
            <li ref={currentRef} className="my-1 flex items-center justify-center gap-2 rounded-md border border-foreground/30 py-1 text-xs">
              <span className="text-muted">현재</span>
              <span className={`font-bold tabular-nums ${tone(live.price)}`}>{m.num(live.price)}</span>
              <span className={`tabular-nums ${tone(live.price)}`}>
                {rateOf(live.price) > 0 ? "+" : ""}
                {rateOf(live.price).toFixed(2)}%
              </span>
            </li>
            {bids.map((b) => (
              <BookRow key={`b${b.price}`} level={b} side="bid" maxQty={maxQty} rate={rateOf(b.price)} tone={tone(b.price)} current={b.price === live.price} onPick={() => pickPrice({ id: listing.id, price: b.price })} />
            ))}
          </ul>
          <div className="grid grid-cols-[1fr_auto_1fr] items-center border-t border-foreground/10 px-3 py-2 text-xs tabular-nums">
            <span className="text-down">{groupDigits(totalAsk)}</span>
            <span className="text-muted">총 대기</span>
            <span className="text-right text-up">{groupDigits(totalBid)}</span>
          </div>
          <p className="px-3 pb-3 text-xs text-muted">
            가격을 누르면 주문의 ‘가격 지정’에 그 가격이 들어가요. 모의 대기 주문이에요.
          </p>
        </>
      ) : (
        <Trades live={live} />
      )}
    </section>
  );
}

function BookRow({
  level,
  side,
  maxQty,
  rate,
  tone,
  current,
  onPick,
}: {
  level: Level;
  side: "ask" | "bid";
  maxQty: number;
  rate: number;
  tone: string;
  current: boolean;
  onPick: () => void;
}) {
  const m = useMoney();
  const width = `${Math.max(4, (level.qty / maxQty) * 100)}%`;
  const ask = side === "ask";
  return (
    <li>
      <button
        type="button"
        onClick={onPick}
        title={`${groupDigits(level.price)}원으로 가격 지정`}
        className={`grid w-full grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-md text-left transition-colors hover:bg-accent/[0.06] ${
          ask ? "bg-blue-600/[0.04]" : "bg-red-600/[0.04]"
        } ${current ? "outline outline-1 outline-foreground/60" : ""} my-px`}
      >
        {/* 매도 잔량 (왼쪽) */}
        <span className="relative flex h-6 items-center justify-end pr-1.5">
          {ask && (
            <>
              <span className="absolute inset-y-1 right-0 rounded-l bg-blue-600/20" style={{ width }} />
              <span className="relative text-xs tabular-nums">
                {level.mine > 0 && <Mine />}
                {groupDigits(level.qty)}
              </span>
            </>
          )}
        </span>
        {/* 가격 */}
        <span className={`min-w-[96px] text-center tabular-nums ${tone}`}>
          <span className="font-semibold">{m.num(level.price)}</span>
          <span className="ml-1 text-xs">
            {rate > 0 ? "+" : ""}
            {rate.toFixed(2)}%
          </span>
        </span>
        {/* 매수 잔량 (오른쪽) */}
        <span className="relative flex h-6 items-center pl-1.5">
          {!ask && (
            <>
              <span className="absolute inset-y-1 left-0 rounded-r bg-red-600/20" style={{ width }} />
              <span className="relative text-xs tabular-nums">
                {groupDigits(level.qty)}
                {level.mine > 0 && <Mine />}
              </span>
            </>
          )}
        </span>
      </button>
    </li>
  );
}

function Mine() {
  return <span className="mx-1 rounded bg-amber-500/20 px-1 text-xs font-semibold text-warn">내 주문</span>;
}

// 최근 체결: 시세 엔진이 기록한 체결 내역 (시세 탭의 실시간 시세와 같은 데이터)
function Trades({ live }: { live: Live }) {
  const m = useMoney();
  const [now] = useState(() => Date.now());
  const rows = tickRows(live, now).slice(0, 20);
  return (
    <div className="px-3 pb-3 [scrollbar-width:thin] @page-xl:min-h-0 @page-xl:flex-1 @page-xl:overflow-y-auto">
      <div className="grid grid-cols-3 py-2 text-xs text-muted">
        <span>시간</span>
        <span className="text-right">
          <Term k="tradePrice" align="right" />
        </span>
        <span className="text-right">
          <Term k="tradeQty" align="right" />
        </span>
      </div>
      <ul className="text-sm tabular-nums">
        {rows.map((r, i) => {
          const color = r.dir > 0 ? "text-up" : r.dir < 0 ? "text-down" : "";
          return (
            <li key={`${r.at}-${i}`} className="grid grid-cols-3 py-1">
              <span className="text-xs text-muted">
                {timeText(r.at)}
                {r.mine && <Mine />}
              </span>
              <span className={`text-right font-medium ${color}`}>{m.num(r.price)}</span>
              <span className={`text-right ${color || "text-muted"}`}>{groupDigits(r.qty)}</span>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-xs text-muted">
        4초마다 거래가 생기는 모의 거래예요. 빨강은 오른 거래, 파랑은 내린 거래예요. 더 많은 내역은 ‘거래 기록’ 창에서 볼 수 있어요.
      </p>
    </div>
  );
}
