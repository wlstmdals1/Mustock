"use client";

import { useState } from "react";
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
import { Sheet } from "./Sheet";

// 좁은 화면용: 화면 하단에 항상 떠 있는 투자하기/투자금 회수 버튼 → 주문 시트
// (넓은 화면에서는 오른쪽에 주문 패널이 고정되어 있으므로 숨긴다)
export function OrderBar({ id }: { id: string }) {
  const { lives, listings, orders } = useMarket();
  const { user } = useAuth();
  const [open, setOpen] = useState<Side | null>(null);
  const [ipoOpen, setIpoOpen] = useState(false);
  // 처음 보는 사람(로그인 전·아직 거래 안 함)에게는 PC 주문 패널처럼 수량만
  const [advanced, setAdvanced] = useState(false);
  const simple = !advanced && (!user || orders.length === 0);
  const live = lives[id];
  const listing = listings.find((l) => l.id === id);
  const dday = listing && daysToListing(listing);

  const close = () => setOpen(null);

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
              {/* 투자하기 · 투자금 회수는 늘 함께 (주문 창 아래 버튼과 같은 순서) */}
              <button
                type="button"
                onClick={() => setOpen("buy")}
                className="ml-auto whitespace-nowrap rounded-xl bg-red-600 px-5 py-3 font-bold text-white hover:opacity-90"
              >
                {TERMS.buy.label}
              </button>
              <button
                type="button"
                onClick={() => setOpen("sell")}
                className="whitespace-nowrap rounded-xl bg-blue-600 px-4 py-3 font-bold text-white hover:opacity-90"
              >
                {TERMS.sell.label}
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
            onClose={close}
            simple={simple}
            onMore={() => setAdvanced(true)}
            // 펼쳐 본 처음 보는 사람은 다시 접을 수 있게 (예전엔 펼치면 되돌릴 길이 없었다)
            onLess={advanced && (!user || orders.length === 0) ? () => setAdvanced(false) : undefined}
          />
        </Sheet>
      )}
    </>
  );
}
