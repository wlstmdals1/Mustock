"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useMarket } from "@/app/lib/market";
import { useAuth } from "@/app/lib/auth-context";
import { won } from "@/app/lib/format";
import { TERMS } from "@/app/lib/terms";
import { Term } from "./Term";

export function TradePanel({ id }: { id: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const { lives, cash, holdings, buy, sell } = useMarket();
  const { user, requestUnlock } = useAuth();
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

  // 둘러보기는 자유롭게, 투자 순간에만 로그인 → 간편 인증
  async function guard(): Promise<boolean> {
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(pathname)}`);
      return false;
    }
    return requestUnlock();
  }

  async function onBuy() {
    if (!(await guard())) return;
    const r = buy(id, qty);
    setMsg(
      r.ok
        ? { ok: true, text: `${qty}주 ${TERMS.filled.label}` }
        : { ok: false, text: r.error ?? "투자하지 못했어요" }
    );
  }

  async function onSell() {
    if (!(await guard())) return;
    const r = sell(id, qty);
    setMsg(
      r.ok
        ? { ok: true, text: `${qty}주 ${TERMS.sell.label} 완료` }
        : { ok: false, text: r.error ?? "회수하지 못했어요" }
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-foreground/10 p-4">
      <div className="flex items-center justify-between text-sm">
        <Term k="price" align="left">
          <span className="text-muted">{TERMS.price.label}</span>
        </Term>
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
          className="whitespace-nowrap rounded-lg border border-foreground/10 px-3 py-1.5 text-sm text-muted hover:text-foreground"
        >
          최대
        </button>
      </div>
      <div className="flex items-center justify-between text-sm text-muted">
        <span>예상 투자금</span>
        <span className="tabular-nums text-foreground">{won(cost)}</span>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onBuy}
          className="rounded-lg bg-red-600 py-2.5 font-semibold text-white transition-opacity hover:opacity-90"
        >
          {TERMS.buy.label}
        </button>
        <button
          type="button"
          onClick={onSell}
          disabled={Boolean(user) && !holding}
          className="rounded-lg bg-blue-600 py-2.5 font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {TERMS.sell.label}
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

      {user ? (
        <>
          <div className="flex items-center justify-between border-t border-foreground/10 pt-3 text-sm text-muted">
            <span>내 지분</span>
            <span className="tabular-nums text-foreground">
              {holding
                ? `${holding.qty}주 · ${TERMS.avg.label} ${won(holding.avg)}`
                : "없음"}
            </span>
          </div>
          <div className="flex items-center justify-between text-sm text-muted">
            <Term k="cash" align="left" />
            <span className="tabular-nums text-foreground">{won(cash)}</span>
          </div>
        </>
      ) : (
        <p className="border-t border-foreground/10 pt-3 text-center text-sm text-muted">
          로그인하면 가상 투자금{" "}
          <span className="font-semibold text-foreground">1,000만 원</span>으로 바로
          투자할 수 있어요.
        </p>
      )}
    </div>
  );
}
