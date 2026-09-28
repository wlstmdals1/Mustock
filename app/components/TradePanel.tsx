"use client";

import { useState } from "react";
import { useMarket } from "@/app/lib/market";
import { won } from "@/app/lib/format";

export function TradePanel({ id }: { id: string }) {
  const { lives, cash, holdings, buy, sell } = useMarket();
  const [qty, setQty] = useState(1);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const live = lives[id];
  const holding = holdings[id];
  const price = live.price;
  const cost = price * qty;
  const maxBuy = Math.floor(cash / price);

  function clampQty(v: number) {
    if (!Number.isFinite(v) || v < 1) return 1;
    return Math.floor(v);
  }

  function onBuy() {
    const r = buy(id, qty);
    setMsg(
      r.ok
        ? { ok: true, text: `${qty}주 매수 체결` }
        : { ok: false, text: r.error ?? "매수 실패" }
    );
  }

  function onSell() {
    const r = sell(id, qty);
    setMsg(
      r.ok
        ? { ok: true, text: `${qty}주 매도 체결` }
        : { ok: false, text: r.error ?? "매도 실패" }
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-foreground/10 p-4">
      <div className="flex items-center justify-between text-sm">
        <span className="text-muted">현재가</span>
        <span className="font-semibold tabular-nums">{won(price)}</span>
      </div>

      <div className="flex items-center gap-2">
        <div className="flex items-center rounded-lg border border-foreground/10">
          <button
            type="button"
            onClick={() => setQty((q) => Math.max(1, q - 1))}
            className="px-3 py-1.5 text-muted hover:text-foreground"
            aria-label="수량 감소"
          >
            −
          </button>
          <input
            type="number"
            min={1}
            value={qty}
            onChange={(e) => setQty(clampQty(Number(e.target.value)))}
            className="w-16 bg-transparent py-1.5 text-center tabular-nums outline-none"
            aria-label="수량"
          />
          <button
            type="button"
            onClick={() => setQty((q) => q + 1)}
            className="px-3 py-1.5 text-muted hover:text-foreground"
            aria-label="수량 증가"
          >
            +
          </button>
        </div>
        <button
          type="button"
          onClick={() => setQty(Math.max(1, maxBuy))}
          className="rounded-lg border border-foreground/10 px-3 py-1.5 text-sm text-muted hover:text-foreground"
        >
          최대
        </button>
        <span className="ml-auto text-sm text-muted tabular-nums">
          예상 {won(cost)}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onBuy}
          className="rounded-lg bg-red-600 py-2.5 font-semibold text-white transition-opacity hover:opacity-90"
        >
          매수
        </button>
        <button
          type="button"
          onClick={onSell}
          disabled={!holding}
          className="rounded-lg bg-blue-600 py-2.5 font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          매도
        </button>
      </div>

      {msg && (
        <p
          className={`text-sm ${msg.ok ? "text-red-600" : "text-muted"}`}
          role="status"
        >
          {msg.text}
        </p>
      )}

      <div className="flex items-center justify-between border-t border-foreground/10 pt-3 text-sm text-muted">
        <span>내 보유</span>
        <span className="tabular-nums text-foreground">
          {holding ? `${holding.qty}주 · 평단 ${won(holding.avg)}` : "없음"}
        </span>
      </div>
      <div className="flex items-center justify-between text-sm text-muted">
        <span>주문가능 잔고</span>
        <span className="tabular-nums text-foreground">{won(cash)}</span>
      </div>
    </div>
  );
}
