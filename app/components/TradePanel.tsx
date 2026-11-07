"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { X } from "lucide-react";
import { PICK_PRICE_EVENT, type PickPriceDetail } from "./OrderBook";
import { useMarket, type Order } from "@/app/lib/market";
import { useAuth } from "@/app/lib/auth-context";
import { groupDigits, signed, won } from "@/app/lib/format";
import { LIMIT_BAND, priceStep, roundToStep, type OrderType, type Side } from "@/app/lib/orders";
import { TERMS } from "@/app/lib/terms";
import { Term } from "./Term";
import { signClass } from "./ChangeBadge";
import { FillTicket } from "./FillTicket";
import { Sheet } from "./Sheet";

type Unit = "qty" | "amount";

export const SIDE_STYLE: Record<Side, { text: string; bg: string; accent: string; label: string; verb: string }> = {
  buy: { text: "text-up", bg: "bg-red-600", accent: "accent-red-600", label: TERMS.buy.label, verb: "투자" },
  sell: { text: "text-down", bg: "bg-blue-600", accent: "accent-blue-600", label: TERMS.sell.label, verb: "회수" },
};

export const parseNum = (s: string) => Number(s.replace(/[^\d]/g, "")) || 0;

// 토스식 간편 주문: '얼마에'와 '몇 주'만 정하면 된다. 호가창에서 가격을 누르면 지정가로 받는다.
export function TradePanel({
  id,
  initialSide = "buy",
  initialLimit,
  onClose,
  embedded = false,
  simple = false,
  onMore,
  onLess,
}: {
  id: string;
  initialSide?: Side;
  initialLimit?: number; // 호가창에서 고른 가격으로 열 때
  onClose?: () => void; // 하단 시트로 열렸을 때 닫기
  embedded?: boolean; // 주문 방식 탭 안에 들어갈 때는 테두리 없이
  simple?: boolean; // 처음 보는 사람: 바로 체결 + 수량만 (가격 지정·금액·슬라이더·비율은 '다른 주문 방식'에서)
  onMore?: () => void; // simple 일 때 '다른 주문 방식 보기' (폰 주문 창)
  onLess?: () => void; // 처음 보는 사람이 펼친 뒤 '간단히 보기'로 되돌리기
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { listings, lives, cash, holdings, orders, sellable, placeOrder, cancelOrder } = useMarket();
  const { user, requestUnlock } = useAuth();

  const [side, setSide] = useState<Side>(initialSide);
  const [type, setType] = useState<OrderType>(initialLimit ? "limit" : "market");
  const [limitText, setLimitText] = useState(initialLimit ? groupDigits(initialLimit) : "");
  const [unit, setUnit] = useState<Unit>("qty");
  const [qty, setQty] = useState(1);
  const [amountText, setAmountText] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string; fill?: Order } | null>(null);

  // 호가창에서 가격을 누르면 '가격 지정'으로 바꾸고 그 가격을 넣는다
  useEffect(() => {
    function onPick(e: Event) {
      const d = (e as CustomEvent<PickPriceDetail>).detail;
      if (d.id !== id) return;
      setType("limit");
      setLimitText(groupDigits(d.price));
      setConfirming(false);
      setMsg(null);
    }
    window.addEventListener(PICK_PRICE_EVENT, onPick);
    return () => window.removeEventListener(PICK_PRICE_EVENT, onPick);
  }, [id]);

  const listing = listings.find((l) => l.id === id);
  const live = lives[id];
  if (!listing || !live) return null;

  const price = live.price;
  const holding = holdings[id];
  const st = SIDE_STYLE[side];
  const limit = parseNum(limitText);
  const execPrice = type === "market" ? price : limit;
  const maxQty = !user
    ? 0
    : side === "buy"
    ? execPrice > 0
      ? Math.floor(cash / execPrice)
      : 0
    : sellable(id);
  const total = execPrice * qty;
  const band = [Math.ceil(price * (1 - LIMIT_BAND)), Math.floor(price * (1 + LIMIT_BAND))];

  const problem = !user
    ? null
    : type === "limit" && (limit < band[0] || limit > band[1])
    ? `지정 가격은 ${won(band[0])} ~ ${won(band[1])} 사이로 정해 주세요`
    : qty < 1
    ? "수량을 정해 주세요"
    : qty > maxQty
    ? side === "buy"
      ? "투자 가능 금액이 부족해요"
      : "회수할 수 있는 지분이 부족해요"
    : null;

  const myOrders = orders.filter((o) => o.listingId === id);
  const openOrders = myOrders.filter((o) => o.status === "open");
  const recentFills = myOrders.filter((o) => o.status === "filled").slice(0, 3);

  function changeQty(n: number) {
    const q = Math.max(0, Math.floor(n));
    setQty(q);
    if (unit === "amount") setAmountText(q ? groupDigits(q * execPrice) : "");
    setMsg(null);
  }

  function changeSide(s: Side) {
    setSide(s);
    setConfirming(false);
    setMsg(null);
    setQty(1);
    setAmountText("");
  }

  function changeType(t: OrderType) {
    setType(t);
    if (t === "limit" && !limitText) setLimitText(groupDigits(roundToStep(price)));
    setConfirming(false);
  }

  function nudgeLimit(dir: 1 | -1) {
    const base = limit || roundToStep(price);
    setLimitText(groupDigits(Math.max(priceStep(base), base + dir * priceStep(base))));
  }

  function presetLimit(pctOff: number) {
    setLimitText(groupDigits(roundToStep(price * (1 + pctOff / 100))));
  }

  // 1단계: 로그인 확인 → 확인 시트
  function review() {
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }
    if (problem) return;
    setConfirming(true);
  }

  // 2단계: 간편 인증 → 주문
  async function submit() {
    if (!(await requestUnlock())) return;
    const r = placeOrder({ listingId: id, side, type, qty, limit: type === "limit" ? limit : undefined });
    setConfirming(false);
    if (!r.ok || !r.order) {
      setMsg({ ok: false, text: r.error ?? "주문하지 못했어요. 잠시 후 다시 시도해 주세요." });
      return;
    }
    const o = r.order;
    setMsg({
      ok: true,
      text:
        o.status === "filled"
          ? `${o.qty}주 ${st.verb} 완료 · 1주 ${won(o.fillPrice!)}`
          : `가격 지정 주문 접수 · ${won(o.limit!)}에 닿으면 ${st.verb}돼요`,
      fill: o.status === "filled" ? o : undefined,
    });
    // 다음 주문을 위해 수량만 되돌린다 (방금 띄운 결과 메시지는 유지)
    setQty(1);
    setAmountText("");
  }

  return (
    <div className={`relative flex flex-col bg-background ${embedded ? "" : "rounded-2xl border border-foreground/10"}`}>
      {/* 투자하기 / 투자금 회수 */}
      <div className={`flex border-b border-foreground/10 ${onClose ? "sticky top-0 z-10 rounded-t-2xl bg-background" : ""}`}>
        {/* 가진 게 없으면 회수 탭은 숨긴다 (처음 보는 사람에게 '투자금 회수'가 투자하기와 같은 무게로 보이지 않게) */}
        {!(holding || sellable(id) > 0) ? (
          <span className={`flex-1 text-center font-bold ${embedded ? "py-2.5" : "py-3.5"} ${SIDE_STYLE.buy.text}`}>{SIDE_STYLE.buy.label}</span>
        ) : (["buy", "sell"] as Side[]).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => changeSide(s)}
            aria-pressed={side === s}
            className={`relative flex-1 font-bold transition-colors focus-visible:-outline-offset-2 ${embedded ? "py-2.5" : "py-3.5"} ${
              side === s ? SIDE_STYLE[s].text : "text-muted hover:text-foreground"
            }`}
          >
            {SIDE_STYLE[s].label}
            {side === s && <span className={`absolute inset-x-6 -bottom-px h-0.5 rounded-full ${SIDE_STYLE[s].bg}`} />}
          </button>
        ))}
        {onClose && (
          <button type="button" onClick={onClose} aria-label="주문 닫기" className="px-4 text-muted hover:text-foreground focus-visible:-outline-offset-2">
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <div className={`flex flex-col p-4 ${embedded ? "gap-3" : "gap-4"}`}>
        {/* 얼마에 */}
        <div>
          <div className="mb-1.5 flex items-center justify-between text-sm">
            <span className="font-semibold">얼마에</span>
            <span className="text-xs text-muted">
              <Term k="price" align="right" /> <span className="tabular-nums text-foreground">{won(price)}</span>
            </span>
          </div>
          <div className={`grid grid-cols-2 gap-1 rounded-xl bg-foreground/[0.05] p-1 text-sm ${simple ? "hidden" : ""}`}>
            {(["market", "limit"] as OrderType[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => changeType(t)}
                aria-pressed={type === t}
                className={`rounded-lg py-1.5 font-medium transition-colors ${
                  type === t ? "bg-background font-semibold shadow-sm ring-1 ring-foreground/25" : "text-muted hover:text-foreground"
                }`}
              >
                {t === "market" ? "지금 가치로" : "가격 지정"}
              </button>
            ))}
          </div>
          {type === "market" ? (
            <p className="mt-2 text-xs text-muted">지금 가치로 바로 {st.verb}돼요.</p>
          ) : (
            <>
              <div className="mt-2 flex items-center rounded-xl border border-foreground/15 has-[input:focus]:outline-2 has-[input:focus]:outline-offset-2 has-[input:focus]:outline-accent">
                <button type="button" onClick={() => nudgeLimit(-1)} aria-label="지정 가격 내리기" className="px-3 py-2 text-muted hover:text-foreground">
                  −
                </button>
                <input
                  inputMode="numeric"
                  value={limitText}
                  onChange={(e) => setLimitText(e.target.value ? groupDigits(parseNum(e.target.value)) : "")}
                  onBlur={() => limit && setLimitText(groupDigits(roundToStep(limit)))}
                  aria-label="지정 가격"
                  className="w-full bg-transparent py-2 text-center font-semibold tabular-nums outline-none"
                />
                <span className="pr-1 text-sm text-muted">원</span>
                <button type="button" onClick={() => nudgeLimit(1)} aria-label="지정 가격 올리기" className="px-3 py-2 text-muted hover:text-foreground">
                  +
                </button>
              </div>
              <div className="mt-1.5 grid grid-cols-4 gap-1 text-xs">
                {/* 하루 폭이 2~4% 라(sim.ts) 그 안에서 닿을 만한 가격으로 */}
                {(side === "buy" ? [0, -1, -2, -3] : [0, 1, 2, 3]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => presetLimit(p)}
                    className="rounded-lg bg-foreground/[0.05] py-2 text-muted hover:text-foreground"
                  >
                    {p === 0 ? "현재 가치" : `${p > 0 ? "+" : ""}${p}%`}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-xs text-muted">
                {side === "buy" ? "가치가 이 가격 이하로 내려오면" : "가치가 이 가격 이상으로 오르면"} 자동으로 {st.verb}돼요.
              </p>
            </>
          )}
        </div>

        {/* 몇 주 */}
        <div>
          <div className="mb-1.5 flex items-center justify-between text-sm">
            <span className="font-semibold">몇 주</span>
            <div className={`flex rounded-lg bg-foreground/[0.05] p-0.5 text-xs ${simple ? "hidden" : ""}`}>
              {(["qty", "amount"] as Unit[]).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => {
                    setUnit(u);
                    setAmountText(qty ? groupDigits(qty * execPrice) : "");
                  }}
                  className={`hit-44 rounded-md px-2.5 py-1.5 ${unit === u ? "bg-background font-semibold shadow-sm ring-1 ring-foreground/25" : "text-muted"}`}
                >
                  {u === "qty" ? "수량" : "금액"}
                </button>
              ))}
            </div>
          </div>
          {unit === "qty" ? (
            <div className="flex items-center rounded-xl border border-foreground/15 has-[input:focus]:outline-2 has-[input:focus]:outline-offset-2 has-[input:focus]:outline-accent">
              <button type="button" onClick={() => changeQty(qty - 1)} aria-label="수량 감소" className="hit-44 px-3 py-2 text-muted hover:text-foreground">
                −
              </button>
              <input
                inputMode="numeric"
                value={qty || ""}
                placeholder="0"
                onChange={(e) => changeQty(parseNum(e.target.value))}
                aria-label="수량"
                className="w-full bg-transparent py-2 text-center font-semibold tabular-nums outline-none"
              />
              <span className="pr-1 text-sm text-muted">주</span>
              <button type="button" onClick={() => changeQty(qty + 1)} aria-label="수량 증가" className="hit-44 px-3 py-2 text-muted hover:text-foreground">
                +
              </button>
            </div>
          ) : (
            <div className="flex items-center rounded-xl border border-foreground/15 has-[input:focus]:outline-2 has-[input:focus]:outline-offset-2 has-[input:focus]:outline-accent px-3">
              <input
                inputMode="numeric"
                value={amountText}
                placeholder="0"
                onChange={(e) => {
                  const a = parseNum(e.target.value);
                  setAmountText(a ? groupDigits(a) : "");
                  setQty(execPrice > 0 ? Math.floor(a / execPrice) : 0);
                  setMsg(null);
                }}
                aria-label="투자 금액"
                className="w-full bg-transparent py-2 text-right font-semibold tabular-nums outline-none"
              />
              <span className="pl-1 text-sm text-muted">원</span>
              <span className="ml-2 shrink-0 text-sm tabular-nums text-muted">→ {qty}주</span>
            </div>
          )}

          {/* 슬라이더 */}
          {!simple && maxQty >= 1 && (
            <>
          <input
            type="range"
            min={0}
            max={Math.max(1, maxQty)}
            step={1}
            value={maxQty < 1 ? 0 : Math.min(qty, maxQty)} // 살 수 있는 게 없으면(로그아웃·돈 부족) 맨 왼쪽에
            onChange={(e) => changeQty(Number(e.target.value))}
            disabled={maxQty < 1}
            aria-label="수량 슬라이더"
            className={`mt-3 w-full ${st.accent} disabled:opacity-40`}
          />
          <div className="mt-1 grid grid-cols-4 gap-1 text-xs">
            {[10, 25, 50, 100].map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => changeQty(Math.max(maxQty > 0 ? 1 : 0, Math.floor((maxQty * p) / 100)))}
                disabled={maxQty < 1}
                className="rounded-lg bg-foreground/[0.05] py-2 text-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-60"
              >
                {p === 100 ? "최대" : `${p}%`}
              </button>
            ))}
          </div>
            </>
          )}
          {user && (
            <p className="mt-1.5 text-xs text-muted">
              {side === "buy" ? "최대" : "회수 가능"} <span className="tabular-nums text-foreground">{groupDigits(maxQty)}주</span>
            </p>
          )}
        </div>

        {/* 요약 */}
        <dl className="flex flex-col gap-1.5 border-t border-foreground/10 pt-3 text-sm">
          <Row label={side === "buy" ? "예상 투자금" : "예상 회수금"}>
            <span className="font-bold">{won(total)}</span>
          </Row>
          {side === "sell" && holding && qty > 0 && (
            <Row label={TERMS.pl.label}>
              <span className={signClass((execPrice - holding.avg) * qty)}>
                {signed((execPrice - holding.avg) * qty)}원
              </span>
            </Row>
          )}
          <Row label="수수료">0원 · 모의투자</Row>
          {user && (
            <Row label={`${st.verb} 후 투자 가능 금액`}>
              {won(side === "buy" ? cash - total : cash + total)}
            </Row>
          )}
        </dl>

        {problem && qty > 0 && <p className="-mt-1 text-sm text-muted">{problem}</p>}

        {/* 탭 안(창 높이가 모자라 스크롤될 때)에서는 주문 버튼이 늘 아래에 보이게 붙여 둔다 */}
        <div
          className={
            embedded
              ? "sticky bottom-0 z-[1] -mx-4 flex flex-col bg-background px-4 py-2 before:pointer-events-none before:absolute before:inset-x-0 before:-top-6 before:h-6 before:bg-gradient-to-t before:from-background before:to-transparent"
              : "contents"
          }
        >
          <button
            type="button"
            onClick={review}
            disabled={Boolean(user) && Boolean(problem)}
            className={`rounded-xl py-3.5 font-bold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40 ${st.bg}`}
          >
            {user ? `${qty}주 ${st.verb}하기` : `로그인하고 ${st.verb}하기`}
          </button>
        </div>

        {msg?.fill ? (
          <FillTicket order={msg.fill} listing={listing} />
        ) : msg && (
          // 주문이 안 됐으면 바로 읽어 주고(alert) 오류 색으로 — 회색 안내문과 헷갈리지 않게
          <p role={msg.ok ? "status" : "alert"} className={`text-center text-sm ${msg.ok ? st.text : "font-medium text-danger"}`}>
            {msg.text}
          </p>
        )}
        {onClose && msg?.ok && (
          <button type="button" onClick={onClose} className="rounded-xl bg-foreground/[0.06] py-3 font-semibold">
            닫기
          </button>
        )}

        {simple && onMore && (
          <button type="button" onClick={onMore} className="-mt-1 text-left text-sm text-muted hover:text-foreground">
            다른 주문 방식 보기 <span className="text-xs">(가격 지정 · 금액으로)</span>
          </button>
        )}
        {!simple && onLess && (
          <button type="button" onClick={onLess} className="-mt-1 text-left text-sm text-muted hover:text-foreground">
            간단히 보기
          </button>
        )}

        {/* 내 지분 (탭 안에서는 아래 ‘보유 주식’ 창이 대신 보여 준다) */}
        {embedded ? null : user ? (
          <dl className="flex flex-col gap-1.5 border-t border-foreground/10 pt-3 text-sm">
            <Row label="내 지분">
              {holding ? `${holding.qty}주 · ${TERMS.avg.label} ${won(holding.avg)}` : "없음"}
            </Row>
            {holding && (
              <Row label={TERMS.pl.label}>
                <span className={price >= holding.avg ? "text-up" : "text-down"}>
                  {signed((price - holding.avg) * holding.qty)}원
                </span>
              </Row>
            )}
            <Row label={<Term k="cash" align="left" />}>{won(cash)}</Row>
          </dl>
        ) : (
          <p className="border-t border-foreground/10 pt-3 text-center text-sm text-muted">
            로그인하면 가상 투자금 <span className="font-semibold text-foreground">1,000만 원</span>으로 바로 투자할 수 있어요.
          </p>
        )}

        {/* 미체결 · 최근 체결 (탭 안에서는 아래 '주문 내역' 창이 대신 보여 준다) */}
        {!embedded && openOrders.length > 0 && (
          <OrderList title={`대기 중인 주문 ${openOrders.length}`}>
            {openOrders.map((o) => (
              <OrderRow key={o.id} o={o} action={<button type="button" onClick={() => cancelOrder(o.id)} className="text-xs text-muted underline-offset-2 hover:text-foreground hover:underline">취소</button>} />
            ))}
          </OrderList>
        )}
        {!embedded && recentFills.length > 0 && (
          <OrderList title="최근 거래">
            {recentFills.map((o) => (
              <OrderRow key={o.id} o={o} />
            ))}
          </OrderList>
        )}
      </div>

      {/* 확인 창: 브라우저 기본 모달 — Esc·바깥 누르기로 취소, 열리면 포커스가 '취소'로(돈이 나가는 쪽이 아니라), 닫으면 주문 버튼으로 돌아온다 */}
      {confirming && (
        <Sheet label={`${listing.title} ${qty}주 ${st.verb} 확인`} onClose={() => setConfirming(false)} center="sm">
          <div className="rounded-t-2xl border border-foreground/10 bg-background p-5 shadow-2xl sm:rounded-2xl">
            <p className="text-sm text-muted">{listing.title}</p>
            <h3 className="mt-0.5 text-xl font-bold">
              {qty}주 {st.verb}할까요?
            </h3>
            <dl className="mt-4 flex flex-col gap-2 text-sm">
              <Row label="주문 방식">{type === "market" ? "지금 가치로" : "가격 지정"}</Row>
              <Row label="1주 가격">{type === "market" ? `약 ${won(price)}` : won(limit)}</Row>
              <Row label={side === "buy" ? "총 투자금" : "총 회수금"}>
                <span className="font-bold">{won(total)}</span>
              </Row>
              {side === "sell" && holding && (
                <Row label={TERMS.pl.label}>
                  <span className={signClass((execPrice - holding.avg) * qty)}>{signed((execPrice - holding.avg) * qty)}원</span>
                </Row>
              )}
              {/* 가격 지정 매수는 지금 투자금이 묶인다 → 어느 쪽이든 주문 직후 남는 돈 */}
              <Row label={`${st.verb} 후 투자 가능 금액`}>{won(side === "buy" ? cash - total : cash + (type === "market" ? total : 0))}</Row>
            </dl>
            {type === "market" ? (
              <p className="mt-2 text-xs text-muted">가치가 계속 움직여서 실제 거래 가격은 조금 다를 수 있어요.</p>
            ) : (
              <p className="mt-2 text-xs text-muted">
                {side === "buy" ? "투자금은 거래되거나 주문을 취소할 때까지 묶여 있어요." : "거래되면 회수금이 투자 가능 금액에 들어와요."}
              </p>
            )}
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setConfirming(false)} className="rounded-xl bg-foreground/[0.06] py-3 font-semibold">
                취소
              </button>
              <button type="button" onClick={submit} className={`rounded-xl py-3 font-bold text-white ${st.bg}`}>
                {st.verb}하기
              </button>
            </div>
          </div>
        </Sheet>
      )}
    </div>
  );
}

export function Row({ label, children }: { label: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right tabular-nums">{children}</dd>
    </div>
  );
}

export function OrderList({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border-t border-foreground/10 pt-3">
      <h4 className="mb-1.5 text-xs font-semibold text-muted">{title}</h4>
      <ul className="flex flex-col gap-1.5">{children}</ul>
    </div>
  );
}

export function OrderRow({ o, action }: { o: Order; action?: React.ReactNode }) {
  const buy = o.side === "buy";
  const p = o.status === "filled" ? o.fillPrice! : o.type === "stop" ? o.trigger! : o.limit!;
  const kind =
    o.type === "limit" ? "가격 지정" : o.type === "stop" ? `예약 · ${o.when === "above" ? "이상" : "이하"}` : "지금 가치로";
  return (
    <li className="flex items-center gap-2 text-sm">
      <span className={`rounded px-1.5 py-0.5 text-xs font-bold ${buy ? "bg-red-600/10 text-up" : "bg-blue-600/10 text-down"}`}>
        {buy ? "투자" : "회수"}
      </span>
      <span className="tabular-nums">
        {o.qty}주 · {won(p)}
      </span>
      <span className="text-xs text-muted">{kind}</span>
      <span className="ml-auto">{action}</span>
    </li>
  );
}
