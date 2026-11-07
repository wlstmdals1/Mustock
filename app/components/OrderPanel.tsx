"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { PICK_PRICE_EVENT, type PickPriceDetail } from "./OrderBook";
import { parseNum, Row, SIDE_STYLE, TradePanel } from "./TradePanel";
import { IpoPanel } from "./IpoPanel";
import { useMarket } from "@/app/lib/market";
import { daysToListing } from "@/app/lib/data";
import { useAuth } from "@/app/lib/auth-context";
import { groupDigits, won } from "@/app/lib/format";
import { LIMIT_BAND, priceStep, roundToStep, type Side, type Trigger } from "@/app/lib/orders";

type Tab = "normal" | "quick" | "cond";

const TABS: { key: Tab; label: string }[] = [
  { key: "normal", label: "기본 주문" },
  { key: "quick", label: "빠른 주문" },
  { key: "cond", label: "예약 주문" },
];

type Msg = { ok: boolean; text: string } | null;

// 주문 방식 탭: 일반(얼마에·몇 주) / 빠른(가격 사다리를 눌러 바로 주문) / 조건(기준 가격에 닿으면 주문)
// controls: 탭 옆 버튼 (차트·호가 화면에서 창 닫기·추가)
export function OrderPanel({ id, controls }: { id: string; controls?: ReactNode }) {
  const [tab, setTab] = useState<Tab>("normal");
  const { listings, orders } = useMarket();
  const { user } = useAuth();
  // 처음 보는 사람(로그인 전·아직 거래 안 함): 탭 3개·가격 지정·슬라이더 대신 '얼마나 → 투자하기'만. 아래 버튼으로 전부 펼친다
  const [advanced, setAdvanced] = useState(false);
  const simple = !advanced && (!user || orders.length === 0);
  const listing = listings.find((l) => l.id === id);
  const dday = listing && daysToListing(listing);

  // 호가를 눌러 가격을 고르면 일반주문으로 돌아간다 (가격은 TradePanel 이 같은 이벤트로 받는다)
  useEffect(() => {
    function onPick(e: Event) {
      if ((e as CustomEvent<PickPriceDetail>).detail.id !== id) return;
      setTab("normal");
      setAdvanced(true); // 대기 주문에서 가격을 골랐으면 가격 지정까지 보이게
    }
    window.addEventListener(PICK_PRICE_EVENT, onPick);
    return () => window.removeEventListener(PICK_PRICE_EVENT, onPick);
  }, [id]);

  // 상장 전: 주문 대신 공모주 청약
  if (dday !== undefined) return <IpoPanel id={id} controls={controls} />;

  return (
    <section id="order" tabIndex={-1} aria-label="주문" className="group/panel relative scroll-mt-24 rounded-2xl border border-foreground/10 bg-background">
      <h2 className="sr-only">주문</h2>
      {/* 처음 보는 사람: 탭이 '기본 주문' 하나뿐이라 줄째로 빼고(아래 '투자하기'가 제목), 창 닫기·추가 버튼만 오른쪽 위에 */}
      {simple ? (
        controls && <div className="absolute right-2 top-0 z-[1] flex h-11 items-center">{controls}</div>
      ) : (
      <div role="tablist" aria-label="주문 방식" className="relative flex gap-1 border-b border-foreground/10 px-2">
        {TABS.map((t) => (
          <button
            key={t.key}
            role="tab"
            type="button"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={`relative shrink-0 whitespace-nowrap px-2.5 py-3 text-sm font-semibold transition-colors ${
              tab === t.key ? "text-foreground" : "text-muted hover:text-foreground"
            }`}
          >
            {t.label}
            {tab === t.key && <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-foreground" />}
          </button>
        ))}
        {/* ✕ + 는 탭 줄 오른쪽 끝에 겹쳐 띄운다 (자리를 차지하지 않아 탭 배치가 그대로) */}
        {controls && <div className="absolute inset-y-0 right-2 flex items-center">{controls}</div>}
      </div>
      )}
      {/* 일반주문은 입력값을 지키도록 숨겨만 둔다 */}
      <div hidden={tab !== "normal"}>
        <TradePanel id={id} embedded simple={simple} />
        {simple && (
          <button
            type="button"
            onClick={() => setAdvanced(true)}
            className="w-full border-t border-foreground/10 px-4 py-3 text-left text-sm text-muted hover:text-foreground"
          >
            다른 주문 방식 보기 <span className="text-xs">(가격 지정 · 금액으로 · 빠른·예약 주문)</span>
          </button>
        )}
        {/* 펼쳐 본 처음 보는 사람은 다시 접을 수 있게 */}
        {advanced && (!user || orders.length === 0) && (
          <button
            type="button"
            onClick={() => {
              setAdvanced(false);
              setTab("normal");
            }}
            className="w-full border-t border-foreground/10 px-4 py-3 text-left text-sm text-muted hover:text-foreground"
          >
            간단히 보기
          </button>
        )}
      </div>
      {tab === "quick" && <QuickOrder id={id} />}
      {tab === "cond" && <ConditionOrder id={id} />}
    </section>
  );
}

// ── 빠른주문 ──────────────────────────────────────────

const LADDER = 10; // 현재가 위·아래로 10호가씩

// 가격 옆 칸을 누르면 정해 둔 수량으로 그 가격에 바로 주문한다.
// 지금 가치보다 유리한 가격이면 즉시 체결, 아니면 그 가격에 대기 (지정가).
function QuickOrder({ id }: { id: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const { lives, cash, orders, sellable, placeOrder, cancelOrder } = useMarket();
  const { user, requestUnlock } = useAuth();
  const [qty, setQty] = useState(1);
  const [msg, setMsg] = useState<Msg>(null);

  const live = lives[id];
  if (!live) return null;

  const price = live.price;
  const step = priceStep(price);
  const bestBid = Math.floor(price / step) * step;
  const levels = Array.from({ length: LADDER * 2 }, (_, i) => bestBid + (LADDER - i) * step).filter((p) => p > 0);
  const rateOf = (p: number) => ((p - live.prevClose) / live.prevClose) * 100;
  const tone = (p: number) => (p > live.prevClose ? "text-up" : p < live.prevClose ? "text-down" : "");

  const open = orders.filter((o) => o.listingId === id && o.status === "open" && o.type === "limit");
  const mineAt = (side: Side, p: number) => open.filter((o) => o.side === side && o.limit === p);

  async function order(side: Side, p: number) {
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }
    if (!(await requestUnlock())) return;
    const r = placeOrder({ listingId: id, side, type: "limit", qty, limit: p });
    const verb = SIDE_STYLE[side].verb;
    if (!r.ok || !r.order) {
      setMsg({ ok: false, text: r.error ?? "주문하지 못했어요. 잠시 후 다시 시도해 주세요." });
      return;
    }
    const o = r.order;
    setMsg({
      ok: true,
      text:
        o.status === "filled"
          ? `${o.qty}주 ${verb} 완료 · 1주 ${won(o.fillPrice!)}`
          : `${won(p)}에 ${o.qty}주 ${verb} 대기 중`,
    });
  }

  function cancelAt(side: Side, p: number) {
    for (const o of mineAt(side, p)) cancelOrder(o.id);
    setMsg(null);
  }

  return (
    <div className="flex flex-col gap-3 p-4">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="font-semibold">1회 주문 수량</span>
        <QtyStepper qty={qty} onChange={setQty} />
      </div>
      <p className="text-xs text-muted">
        가격 옆 칸을 누르면 바로 주문돼요. 지금 가치보다 유리한 가격이면 바로 거래되고, 아니면 그 가격에 대기해요.
      </p>

      <div>
        <div className="grid grid-cols-[1fr_auto_1fr] pb-1 text-xs text-muted">
          <span className="text-down">회수</span>
          <span className="text-center">가격</span>
          <span className="text-right text-up">투자</span>
        </div>
        <ul className="text-sm" aria-label="빠른 주문 가격">
          {levels.map((p) => (
            <li key={p}>
              {p === bestBid && <CurrentRow price={price} rate={rateOf(price)} tone={tone(price)} />}
              <div className="my-px grid grid-cols-[1fr_auto_1fr] items-center gap-1">
                <LadderCell side="sell" mine={mineAt("sell", p)} onOrder={() => order("sell", p)} onCancel={() => cancelAt("sell", p)} label={`${won(p)}에 ${qty}주 회수`} />
                <span className={`min-w-[92px] text-center tabular-nums ${tone(p)}`}>
                  <span className="font-semibold">{groupDigits(p)}</span>
                  <span className="ml-1 text-xs">
                    {rateOf(p) > 0 ? "+" : ""}
                    {rateOf(p).toFixed(2)}%
                  </span>
                </span>
                <LadderCell side="buy" mine={mineAt("buy", p)} onOrder={() => order("buy", p)} onCancel={() => cancelAt("buy", p)} label={`${won(p)}에 ${qty}주 투자`} />
              </div>
            </li>
          ))}
        </ul>
      </div>

      {msg && (
        <p role={msg.ok ? "status" : "alert"} className={`text-center text-sm ${msg.ok ? "text-foreground" : "font-medium text-danger"}`}>
          {msg.text}
        </p>
      )}

      {user ? (
        <dl className="flex flex-col gap-1.5 border-t border-foreground/10 pt-3 text-sm">
          <Row label="투자 가능 금액">{won(cash)}</Row>
          <Row label="회수 가능">{groupDigits(sellable(id))}주</Row>
        </dl>
      ) : (
        <p className="border-t border-foreground/10 pt-3 text-center text-sm text-muted">로그인하면 빠른 주문을 쓸 수 있어요.</p>
      )}
      {open.length > 0 && (
        <button
          type="button"
          onClick={() => {
            for (const o of open) cancelOrder(o.id);
            setMsg(null);
          }}
          className="rounded-xl bg-foreground/[0.06] py-2 text-sm text-muted hover:text-foreground"
        >
          대기 주문 {open.length}건 모두 취소
        </button>
      )}
    </div>
  );
}

function CurrentRow({ price, rate, tone }: { price: number; rate: number; tone: string }) {
  return (
    <div className="my-1 flex items-center justify-center gap-2 rounded-md border border-foreground/30 py-1 text-xs">
      <span className="text-muted">현재</span>
      <span className={`font-bold tabular-nums ${tone}`}>{groupDigits(price)}</span>
      <span className={`tabular-nums ${tone}`}>
        {rate > 0 ? "+" : ""}
        {rate.toFixed(2)}%
      </span>
    </div>
  );
}

function LadderCell({
  side,
  mine,
  onOrder,
  onCancel,
  label,
}: {
  side: Side;
  mine: { qty: number }[];
  onOrder: () => void;
  onCancel: () => void;
  label: string;
}) {
  const buy = side === "buy";
  const waiting = mine.reduce((s, o) => s + o.qty, 0);
  return (
    <div className={`group relative flex h-7 items-center rounded-md ${buy ? "justify-end bg-red-600/[0.05]" : "bg-blue-600/[0.05]"}`}>
      <button
        type="button"
        onClick={onOrder}
        aria-label={label}
        title={label}
        className={`absolute inset-0 rounded-md transition-colors ${buy ? "hover:bg-red-600/20" : "hover:bg-blue-600/20"}`}
      />
      {waiting > 0 ? (
        <button
          type="button"
          onClick={onCancel}
          title="이 가격의 대기 주문 취소"
          className="relative mx-1 rounded bg-amber-500/20 px-1.5 text-xs font-semibold tabular-nums text-warn hover:bg-amber-500/30"
        >
          {waiting}주 ✕
        </button>
      ) : (
        <span
          className={`pointer-events-none relative mx-2 text-xs font-semibold opacity-0 group-hover:opacity-100 ${buy ? "text-up" : "text-down"}`}
        >
          {buy ? "투자" : "회수"}
        </span>
      )}
    </div>
  );
}

// ── 조건주문 ──────────────────────────────────────────

const PRESETS: Record<Side, { pct: number; label: string }[]> = {
  buy: [
    { pct: -5, label: "-5%" },
    { pct: -3, label: "-3%" },
    { pct: 3, label: "+3%" },
    { pct: 5, label: "+5%" },
  ],
  sell: [
    { pct: -5, label: "손절 -5%" },
    { pct: -3, label: "손절 -3%" },
    { pct: 5, label: "익절 +5%" },
    { pct: 10, label: "익절 +10%" },
  ],
};

// 가치가 기준 가격 이상/이하가 되면 그때 가치로 바로 체결 (돈·지분은 미리 묶지 않음)
function ConditionOrder({ id }: { id: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const { lives, cash, holdings, orders, placeOrder } = useMarket();
  const { user, requestUnlock } = useAuth();
  const [side, setSide] = useState<Side>("sell");
  const [triggerText, setTriggerText] = useState(() => {
    const p = lives[id]?.price;
    return p ? groupDigits(roundToStep(p * 0.95)) : "";
  });
  const [qty, setQty] = useState(1);
  const [msg, setMsg] = useState<Msg>(null);

  const live = lives[id];
  if (!live) return null;

  const price = live.price;
  const st = SIDE_STYLE[side];
  const trigger = parseNum(triggerText);
  const when: Trigger = trigger > price ? "above" : "below";
  const holding = holdings[id];
  const maxQty = !user ? 0 : side === "buy" ? (trigger > 0 ? Math.floor(cash / trigger) : 0) : holding?.qty ?? 0;
  const band = [Math.ceil(price * (1 - LIMIT_BAND)), Math.floor(price * (1 + LIMIT_BAND))];
  const myStops = orders.filter((o) => o.listingId === id && o.status === "open" && o.type === "stop");

  const problem = !user
    ? null
    : trigger < 1
    ? "기준 가격을 정해 주세요"
    : trigger < band[0] || trigger > band[1]
    ? `기준 가격은 ${won(band[0])} ~ ${won(band[1])} 사이로 정해 주세요`
    : trigger === price
    ? "지금 가치와 다른 가격으로 정해 주세요"
    : qty < 1
    ? "수량을 정해 주세요"
    : qty > maxQty
    ? side === "buy"
      ? "투자 가능 금액이 부족해요"
      : "회수할 수 있는 지분이 부족해요"
    : null;

  function changeSide(s: Side) {
    setSide(s);
    setQty(1);
    setMsg(null);
  }

  function nudge(dir: 1 | -1) {
    const base = trigger || roundToStep(price);
    setTriggerText(groupDigits(Math.max(priceStep(base), base + dir * priceStep(base))));
    setMsg(null);
  }

  async function submit() {
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }
    if (problem || !(await requestUnlock())) return;
    const r = placeOrder({ listingId: id, side, type: "stop", qty, trigger, when });
    if (!r.ok || !r.order) {
      setMsg({ ok: false, text: r.error ?? "주문하지 못했어요. 잠시 후 다시 시도해 주세요." });
      return;
    }
    setMsg({ ok: true, text: `예약 주문 접수 · ${won(trigger)} ${when === "above" ? "이상이" : "이하가"} 되면 ${st.verb}돼요` });
    setQty(1);
  }

  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-foreground/[0.05] p-1 text-sm">
        {(["buy", "sell"] as Side[]).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => changeSide(s)}
            aria-pressed={side === s}
            className={`rounded-lg py-1.5 font-semibold transition-colors ${
              side === s ? `bg-background shadow-sm ${SIDE_STYLE[s].text}` : "text-muted hover:text-foreground"
            }`}
          >
            {SIDE_STYLE[s].label}
          </button>
        ))}
      </div>

      {/* 기준 가격 */}
      <div>
        <div className="mb-1.5 flex items-center justify-between text-sm">
          <span className="font-semibold">기준 가격</span>
          <span className="text-xs text-muted">
            현재 가치 <span className="tabular-nums text-foreground">{won(price)}</span>
          </span>
        </div>
        <div className="flex items-center rounded-xl border border-foreground/15 has-[input:focus]:outline-2 has-[input:focus]:outline-offset-2 has-[input:focus]:outline-accent">
          <button type="button" onClick={() => nudge(-1)} aria-label="기준 가격 내리기" className="px-3 py-2 text-muted hover:text-foreground">
            −
          </button>
          <input
            inputMode="numeric"
            value={triggerText}
            onChange={(e) => {
              setTriggerText(e.target.value ? groupDigits(parseNum(e.target.value)) : "");
              setMsg(null);
            }}
            onBlur={() => trigger && setTriggerText(groupDigits(roundToStep(trigger)))}
            aria-label="기준 가격"
            className="w-full bg-transparent py-2 text-center font-semibold tabular-nums outline-none"
          />
          <span className="pr-1 text-sm text-muted">원</span>
          <button type="button" onClick={() => nudge(1)} aria-label="기준 가격 올리기" className="px-3 py-2 text-muted hover:text-foreground">
            +
          </button>
        </div>
        <div className="mt-1.5 grid grid-cols-4 gap-1 text-xs">
          {PRESETS[side].map((p) => (
            <button
              key={p.pct}
              type="button"
              onClick={() => {
                setTriggerText(groupDigits(roundToStep(price * (1 + p.pct / 100))));
                setMsg(null);
              }}
              className="rounded-lg bg-foreground/[0.05] py-2 text-muted hover:text-foreground"
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* 몇 주 */}
      <div>
        <div className="mb-1.5 flex items-center justify-between text-sm">
          <span className="font-semibold">몇 주</span>
          {user && (
            <button
              type="button"
              onClick={() => setQty(maxQty)}
              disabled={maxQty < 1}
              className="text-xs text-muted hover:text-foreground disabled:opacity-40"
            >
              최대 {groupDigits(maxQty)}주
            </button>
          )}
        </div>
        <QtyStepper qty={qty} onChange={setQty} wide />
      </div>

      {/* 조건 요약 */}
      <div className="rounded-xl bg-foreground/[0.04] px-3 py-2.5 text-sm leading-relaxed">
        {trigger > 0 && trigger !== price ? (
          <>
            가치가 <b className="tabular-nums">{won(trigger)}</b> {when === "above" ? "이상이" : "이하가"} 되면 그때 가치로{" "}
            <b className={st.text}>
              {qty}주 {st.verb}
            </b>
            해요.
          </>
        ) : (
          <span className="text-muted">기준 가격을 정하면 조건이 여기에 보여요.</span>
        )}
      </div>

      <dl className="flex flex-col gap-1.5 text-sm">
        <Row label={side === "buy" ? "예상 투자금" : "예상 회수금"}>
          <span className="font-bold">약 {won(trigger * qty)}</span>
        </Row>
        {side === "sell" && user && <Row label="내 지분">{holding ? `${holding.qty}주` : "없음"}</Row>}
      </dl>

      {problem && qty > 0 && <p className="-mt-2 text-sm text-muted">{problem}</p>}

      <button
        type="button"
        onClick={submit}
        disabled={Boolean(user) && Boolean(problem)}
        className={`rounded-xl py-3.5 font-bold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40 ${st.bg}`}
      >
        {user ? `예약 ${st.verb} 주문하기` : "로그인하고 예약 주문하기"}
      </button>

      {msg && (
        <p role={msg.ok ? "status" : "alert"} className={`text-center text-sm ${msg.ok ? st.text : "font-medium text-danger"}`}>
          {msg.text}
        </p>
      )}

      <p className="text-xs text-muted">
        예약 주문은 돈·지분을 미리 묶어 두지 않아요. 조건에 닿은 순간 투자 가능 금액이나 지분이 모자라면 주문은 취소돼요.
        {myStops.length > 0 && ` 걸어 둔 예약 주문 ${myStops.length}건은 아래 ‘주문 내역 › 예약 주문’에서 볼 수 있어요.`}
      </p>
    </div>
  );
}

function QtyStepper({ qty, onChange, wide = false }: { qty: number; onChange: (n: number) => void; wide?: boolean }) {
  const set = (n: number) => onChange(Math.max(0, Math.floor(n)));
  return (
    <div className={`flex items-center rounded-xl border border-foreground/15 has-[input:focus]:outline-2 has-[input:focus]:outline-offset-2 has-[input:focus]:outline-accent ${wide ? "" : "w-36"}`}>
      <button type="button" onClick={() => set(qty - 1)} aria-label="수량 감소" className="px-3 py-1.5 text-muted hover:text-foreground">
        −
      </button>
      <input
        inputMode="numeric"
        value={qty || ""}
        placeholder="0"
        onChange={(e) => set(parseNum(e.target.value))}
        aria-label="수량"
        className="w-full min-w-0 bg-transparent py-1.5 text-center font-semibold tabular-nums outline-none"
      />
      <span className="pr-1 text-sm text-muted">주</span>
      <button type="button" onClick={() => set(qty + 1)} aria-label="수량 증가" className="px-3 py-1.5 text-muted hover:text-foreground">
        +
      </button>
    </div>
  );
}
