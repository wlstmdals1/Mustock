"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { useMarket } from "@/app/lib/market";
import { useAuth } from "@/app/lib/auth-context";
import { daysToListing } from "@/app/lib/data";
import { won } from "@/app/lib/format";
import { TERMS } from "@/app/lib/terms";
import type { Side } from "@/app/lib/orders";
import { ChangeBadge } from "./ChangeBadge";
import { TradePanel } from "./TradePanel";
import { IpoPanel } from "./IpoPanel";
import { PICK_PRICE_EVENT, type PickPriceDetail } from "./OrderBook";
import { Sheet } from "./Sheet";

// 좁은 화면용: 화면 하단에 항상 떠 있는 투자하기/투자금 회수 버튼 → 주문 시트
// (넓은 화면에서는 오른쪽에 주문 패널이 고정되어 있으므로 숨긴다)
export function OrderBar({ id }: { id: string }) {
  const { lives, listings, holdings, orders, sellable } = useMarket();
  const { user } = useAuth();
  const [open, setOpen] = useState<Side | null>(null);
  const [pickedLimit, setPickedLimit] = useState<number | undefined>(undefined);
  const [ipoOpen, setIpoOpen] = useState(false);
  // 처음 보는 사람(로그인 전·아직 거래 안 함)에게는 PC 주문 패널처럼 '바로 체결 + 수량'만. 호가로 가격을 골랐으면 전부 보인다
  const [advanced, setAdvanced] = useState(false);
  const simple = !advanced && pickedLimit === undefined && (!user || orders.length === 0);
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

  if (!live) return null;

  return (
    <>
      <div
        // 넓은 화면에서는 오른쪽 사이드 탭(아이콘 줄 3.5rem, 펼치면 + 창 20rem)을 덮지 않게 그만큼 비운다 (body 여백과 같은 값·속도)
        className="fixed inset-x-0 bottom-0 z-30 border-t border-foreground/10 bg-background/95 px-4 pt-3 backdrop-blur transition-[right] duration-300 ease-out lg:right-14 lg:in-data-[dock=open]:right-[23.5rem] @page-lg:hidden"
        style={{ paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 12px)" }}
      >
        <div className="mx-auto flex max-w-3xl items-center gap-3">
          <div className="min-w-0">
            {/* 개봉·개막 전에는 거래가 없어 등락(0.00%) 대신 예매가라고만 */}
            <div className="text-xs text-muted">{dday !== undefined ? "예매가" : TERMS.price.label}</div>
            <div className="flex flex-wrap items-baseline gap-x-1.5">
              <span className="font-bold tabular-nums">{won(live.price)}</span>
              {dday === undefined && (
                <span className="text-xs">
                  <ChangeBadge current={live.price} base={live.prevClose} />
                </span>
              )}
            </div>
          </div>
          {dday !== undefined ? (
            // 상장 전: 주문 버튼 대신 공모주 청약
            <button
              type="button"
              onClick={() => setIpoOpen(true)}
              className="ml-auto whitespace-nowrap rounded-xl bg-red-600 px-5 py-3 font-bold text-white hover:opacity-90"
            >
              사전 예매 · D-{dday}
            </button>
          ) : (
            <>
              {/* 가진 게 없으면 회수 버튼은 숨긴다 (투자하기와 같은 크기로 보이지 않게) */}
              {(holdings[id] || sellable(id) > 0) && (
              <button
                type="button"
                onClick={() => setOpen("sell")}
                className="ml-auto whitespace-nowrap rounded-xl bg-blue-600 px-4 py-3 font-bold text-white hover:opacity-90"
              >
                {TERMS.sell.label}
              </button>
              )}
              <button
                type="button"
                onClick={() => setOpen("buy")}
                className={`whitespace-nowrap rounded-xl bg-red-600 px-5 py-3 font-bold text-white hover:opacity-90 ${holdings[id] || sellable(id) > 0 ? "" : "ml-auto"}`}
              >
                {TERMS.buy.label}
              </button>
            </>
          )}
        </div>
      </div>

      {ipoOpen && (
        <Sheet label="사전 예매" onClose={() => setIpoOpen(false)}>
          <IpoPanel
            id={id}
            controls={
              <button type="button" onClick={() => setIpoOpen(false)} aria-label="사전 예매 닫기" className="-my-2.5 -mr-4 ml-auto flex h-11 w-12 items-center justify-center text-muted hover:text-foreground">
                <X className="h-5 w-5" />
              </button>
            }
          />
        </Sheet>
      )}

      {open && (
        <Sheet label="주문" onClose={close}>
          <TradePanel
            id={id}
            initialSide={open}
            initialLimit={pickedLimit}
            onClose={close}
            simple={simple}
            onMore={() => setAdvanced(true)}
            // 펼쳐 본 처음 보는 사람은 다시 접을 수 있게 (예전엔 펼치면 되돌릴 길이 없었다)
            onLess={advanced && pickedLimit === undefined && (!user || orders.length === 0) ? () => setAdvanced(false) : undefined}
          />
        </Sheet>
      )}
    </>
  );
}
