"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMarket, type Order } from "@/app/lib/market";
import { useAuth } from "@/app/lib/auth-context";
import { groupDigits, pct } from "@/app/lib/format";
import { useMoney } from "@/app/lib/currency";
import { dateText, timeText } from "@/app/lib/quotes";
import { TERMS } from "@/app/lib/terms";
import { useKstToday } from "@/app/lib/today";
import { Row } from "./TradePanel";

type OrderTab = "open" | "done" | "stop";

const ORDER_TABS: { key: OrderTab; label: string }[] = [
  { key: "open", label: "대기" },
  { key: "done", label: "완료" },
  { key: "stop", label: "예약 주문" },
];

const toneOf = (v: number) => (v > 0 ? "text-up" : v < 0 ? "text-down" : "");

// 내 보유 주식 창
export function HoldingsPanel({ id, controls }: { id: string; controls?: ReactNode }) {
  return (
    <MyPanel title={TERMS.holdings.label} controls={controls}>
      <Holdings id={id} />
    </MyPanel>
  );
}

// 주문 내역 창
export function OrdersPanel({ id, controls }: { id: string; controls?: ReactNode }) {
  return (
    <MyPanel title="주문 내역" controls={controls}>
      <OrderHistory id={id} />
    </MyPanel>
  );
}

// 공통 틀: 제목(+ 옆 버튼) + 안에서 스크롤되는 본문 (로그인 전에는 안내만)
function MyPanel({ title, controls, children }: { title: string; controls?: ReactNode; children: ReactNode }) {
  const { user } = useAuth();
  const pathname = usePathname();
  return (
    <section className="group/panel flex min-w-0 flex-col rounded-2xl border border-foreground/10 bg-background @page-xl:min-h-0 @page-xl:flex-1">
      <div className="flex h-11 shrink-0 items-center gap-1 border-b border-foreground/10 px-4">
        <h2 className="text-sm font-semibold">{title}</h2>
        {controls}
      </div>
      <div className="p-4 [scrollbar-width:thin] @page-xl:min-h-0 @page-xl:flex-1 @page-xl:overflow-y-auto">
        {user ? (
          children
        ) : (
          <p className="py-6 text-center text-sm text-muted">
            <Link href={`/login?next=${encodeURIComponent(pathname)}`} className="font-semibold text-foreground underline-offset-2 hover:underline">
              로그인
            </Link>
            하면 {title}을 볼 수 있어요.
          </p>
        )}
      </div>
    </section>
  );
}

// ── 보유 주식 ─────────────────────────────────────────

function Holdings({ id }: { id: string }) {
  const { listings, lives, holdings, sellable } = useMarket();
  const m = useMoney();
  const listing = listings.find((l) => l.id === id);
  const mine = holdings[id];
  const price = lives[id]?.price ?? 0;

  // 내 보유 작품 전체 (평가금액 큰 순)
  const all = Object.entries(holdings)
    .map(([lid, h]) => {
      // 목록에서 사라진(상장 폐지 정산을 기다리는) 작품은 마지막으로 본 가치·제목으로
      const p = lives[lid]?.price ?? h.last ?? h.avg;
      return {
        id: lid,
        title: listings.find((l) => l.id === lid)?.title ?? h.title ?? lid,
        qty: h.qty,
        value: p * h.qty,
        pl: (p - h.avg) * h.qty,
        rate: ((p - h.avg) / h.avg) * 100,
      };
    })
    .sort((a, b) => b.value - a.value);
  const totalValue = all.reduce((s, h) => s + h.value, 0);
  const totalPl = all.reduce((s, h) => s + h.pl, 0);
  const totalCost = totalValue - totalPl;

  return (
    <div className="flex flex-col gap-4">
      {/* 이 작품 */}
      {mine ? (
        <div className="rounded-xl bg-foreground/[0.04] p-3">
          <div className="flex items-baseline justify-between gap-2">
            <span className="truncate font-semibold">{listing?.title}</span>
            <span className={`text-sm font-semibold tabular-nums ${toneOf(price - mine.avg)}`}>
              {pct(((price - mine.avg) / mine.avg) * 100)}
            </span>
          </div>
          <div className="mt-0.5 text-xl font-bold tabular-nums">{m.amount(price * mine.qty)}</div>
          <dl className="mt-2 flex flex-col gap-1 text-sm">
            <Row label={TERMS.pl.label}>
              <span className={toneOf(price - mine.avg)}>{m.signed((price - mine.avg) * mine.qty)}</span>
            </Row>
            <Row label="보유 수량">
              {groupDigits(mine.qty)}주
              {sellable(id) < mine.qty && (
                <span className="ml-1 text-xs text-muted">(회수 가능 {groupDigits(sellable(id))}주)</span>
              )}
            </Row>
            <Row label={TERMS.avg.label}>{m.amount(mine.avg)}</Row>
            <Row label="현재 가치">{m.amount(price)}</Row>
          </dl>
        </div>
      ) : (
        <p className="py-4 text-center text-sm text-muted">{listing?.title ?? "이 작품"} 지분을 보유하지 않았어요.</p>
      )}

      {/* 보유 작품 전체 */}
      {all.length > 0 && (
        <div>
          <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-2 text-xs">
            <span className="whitespace-nowrap font-semibold text-muted">내 보유 작품 {all.length}</span>
            <span className="whitespace-nowrap tabular-nums text-muted">
              총 {m.amount(totalValue)}{" "}
              <span className={toneOf(totalPl)}>
                {m.signed(totalPl)} ({pct(totalCost > 0 ? (totalPl / totalCost) * 100 : 0)})
              </span>
            </span>
          </div>
          <ul className="flex flex-col">
            {all.map((h) => (
              <li key={h.id}>
                <Link
                  href={`/listing/${h.id}`}
                  aria-current={h.id === id ? "page" : undefined}
                  className={`flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-accent/[0.06] ${
                    h.id === id ? "bg-foreground/[0.05]" : ""
                  }`}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{h.title}</span>
                    <span className="text-xs text-muted tabular-nums">{groupDigits(h.qty)}주</span>
                  </span>
                  <span className="text-right tabular-nums">
                    <span className="block">{m.amount(h.value)}</span>
                    <span className={`text-xs ${toneOf(h.pl)}`}>{pct(h.rate)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

// ── 주문 내역 ─────────────────────────────────────────

function OrderHistory({ id }: { id: string }) {
  const { listings, orders, cancelOrder } = useMarket();
  const [tab, setTab] = useState<OrderTab>("open");
  const [everyWork, setEveryWork] = useState(false);
  const today = useKstToday().replaceAll("-", "."); // 오늘 주문은 시각만, 지난 주문은 날짜로 (자정이 지나면 바뀐다, dateText 형식)

  const scoped = everyWork ? orders : orders.filter((o) => o.listingId === id);
  const groups: Record<OrderTab, Order[]> = {
    open: scoped.filter((o) => o.status === "open" && o.type === "limit"),
    done: scoped.filter((o) => o.status !== "open"),
    stop: scoped.filter((o) => o.status === "open" && o.type === "stop"),
  };
  // 새 주문은 모두 지금 가치로 바로 체결된다 (가격 지정·예약 주문을 뺐다) → 걸어 둔 대기·예약 주문이 있을 때만 그 칸을 보이고, 없으면 '완료'
  const tabs = ORDER_TABS.filter((t) => t.key === "done" || groups[t.key].length > 0);
  const shown: OrderTab = tabs.some((t) => t.key === tab) ? tab : "done";
  const rows = groups[shown];
  const titleOf = (o: Order) => listings.find((l) => l.id === o.listingId)?.title ?? o.title ?? o.listingId;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex rounded-lg bg-foreground/[0.05] p-0.5 text-xs">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              aria-pressed={shown === t.key}
              className={`rounded-md px-2.5 py-1 font-medium ${shown === t.key ? "bg-background shadow-sm" : "text-muted hover:text-foreground"}`}
            >
              {t.label}
              {t.key !== "done" && groups[t.key].length > 0 && <span className="ml-1 tabular-nums">{groups[t.key].length}</span>}
            </button>
          ))}
        </div>
        <label className="flex cursor-pointer items-center gap-1 text-xs text-muted">
          <input type="checkbox" checked={everyWork} onChange={(e) => setEveryWork(e.target.checked)} className="accent-current" />
          모든 작품
        </label>
      </div>

      {rows.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted">
          {shown === "open" ? "대기 중인 주문이 없어요." : shown === "done" ? "완료된 주문이 없어요." : "대기 중인 예약 주문이 없어요."}
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-foreground/5">
          {rows.map((o) => (
            <HistoryRow
              key={o.id}
              o={o}
              title={everyWork ? titleOf(o) : undefined}
              today={today}
              onCancel={o.status === "open" ? () => cancelOrder(o.id) : undefined}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function HistoryRow({ o, title, today, onCancel }: { o: Order; title?: string; today: string; onCancel?: () => void }) {
  const m = useMoney();
  const buy = o.side === "buy";
  const at = o.filledAt ?? o.createdAt;
  const isToday = dateText(at) === today;
  const price = o.status === "filled" ? o.fillPrice! : o.type === "stop" ? o.trigger! : o.limit!;
  const kind = o.delisted
    ? "최종 막 정산"
    : o.ipo
      ? "사전 예매 배정"
      : o.type === "limit"
      ? "가격 지정"
      : o.type === "stop"
        ? `예약 ${o.when === "above" ? "이상" : "이하"}`
        : "지금 가치로";
  const status = o.status === "filled" ? "완료" : o.status === "cancelled" ? "취소" : "대기";

  return (
    <li className="flex items-center gap-2 py-2 text-sm">
      <span
        className={`shrink-0 rounded px-1.5 py-0.5 text-xs font-bold ${buy ? "bg-red-600/10 text-up" : "bg-blue-600/10 text-down"}`}
      >
        {buy ? "투자" : "회수"}
      </span>
      <span className="min-w-0 flex-1">
        {title && <span className="block truncate text-xs font-medium">{title}</span>}
        <span className="tabular-nums">
          {groupDigits(o.qty)}주 · {m.amount(price)}
        </span>
        <span className="block text-xs text-muted">
          {kind} · {isToday ? timeText(at) : dateText(at)}
        </span>
      </span>
      {onCancel ? (
        <button type="button" onClick={onCancel} className="shrink-0 text-xs text-muted underline-offset-2 hover:text-foreground hover:underline">
          취소
        </button>
      ) : (
        <span className={`shrink-0 text-xs ${o.status === "filled" ? "font-semibold" : "text-muted"}`}>{status}</span>
      )}
    </li>
  );
}
