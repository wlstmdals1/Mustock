"use client";

import { useEffect, useState } from "react";
import { useMarket } from "@/app/lib/market";
import { daysToListing } from "@/app/lib/data";
import { won } from "@/app/lib/format";
import { TERMS } from "@/app/lib/terms";
import type { Side } from "@/app/lib/orders";
import { ChangeBadge } from "./ChangeBadge";
import { TradePanel } from "./TradePanel";
import { IpoPanel } from "./IpoPanel";
import { PICK_PRICE_EVENT, type PickPriceDetail } from "./OrderBook";

// 좁은 화면용: 화면 하단에 항상 떠 있는 투자하기/투자금 회수 버튼 → 주문 시트
// (넓은 화면에서는 오른쪽에 주문 패널이 고정되어 있으므로 숨긴다)
export function OrderBar({ id }: { id: string }) {
  const { lives, listings } = useMarket();
  const [open, setOpen] = useState<Side | null>(null);
  const [pickedLimit, setPickedLimit] = useState<number | undefined>(undefined);
  const [ipoOpen, setIpoOpen] = useState(false);
  const live = lives[id];
  const listing = listings.find((l) => l.id === id);
  const dday = listing && daysToListing(listing);

  // 좁은 화면에서 호가를 누르면 주문 시트를 그 가격(가격 지정)으로 연다
  useEffect(() => {
    function onPick(e: Event) {
      const d = (e as CustomEvent<PickPriceDetail>).detail;
      if (d.id !== id || window.matchMedia("(min-width: 1024px)").matches) return;
      setPickedLimit(d.price);
      setOpen((cur) => cur ?? "buy");
    }
    window.addEventListener(PICK_PRICE_EVENT, onPick);
    return () => window.removeEventListener(PICK_PRICE_EVENT, onPick);
  }, [id]);

  function close() {
    setOpen(null);
    setPickedLimit(undefined);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!live) return null;

  return (
    <>
      <div
        className="fixed inset-x-0 bottom-0 z-30 border-t border-foreground/10 bg-background/95 px-4 pt-3 backdrop-blur @page-lg:hidden"
        style={{ paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 12px)" }}
      >
        <div className="mx-auto flex max-w-3xl items-center gap-3">
          <div className="min-w-0">
            <div className="text-xs text-muted">{TERMS.price.label}</div>
            <div className="flex flex-wrap items-baseline gap-x-1.5">
              <span className="font-bold tabular-nums">{won(live.price)}</span>
              <span className="text-xs">
                <ChangeBadge current={live.price} base={live.prevClose} />
              </span>
            </div>
          </div>
          {dday !== undefined ? (
            // 상장 전: 주문 버튼 대신 공모주 청약
            <button
              type="button"
              onClick={() => setIpoOpen(true)}
              className="ml-auto whitespace-nowrap rounded-xl bg-red-600 px-5 py-3 font-bold text-white hover:opacity-90"
            >
              공모주 청약 · D-{dday}
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setOpen("sell")}
                className="ml-auto whitespace-nowrap rounded-xl bg-blue-600 px-4 py-3 font-bold text-white hover:opacity-90"
              >
                {TERMS.sell.label}
              </button>
              <button
                type="button"
                onClick={() => setOpen("buy")}
                className="whitespace-nowrap rounded-xl bg-red-600 px-5 py-3 font-bold text-white hover:opacity-90"
              >
                {TERMS.buy.label}
              </button>
            </>
          )}
        </div>
      </div>

      {ipoOpen && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/50 @page-lg:hidden" onClick={() => setIpoOpen(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label="공모주 청약"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-2xl"
            style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
          >
            <IpoPanel id={id} />
          </div>
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/50 @page-lg:hidden" onClick={close}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label="주문"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-2xl"
            style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
          >
            <TradePanel id={id} initialSide={open} initialLimit={pickedLimit} onClose={close} />
          </div>
        </div>
      )}
    </>
  );
}
