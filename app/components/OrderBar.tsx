"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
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
        <Sheet label="공모주 청약" onClose={() => setIpoOpen(false)}>
          <IpoPanel id={id} />
        </Sheet>
      )}

      {open && (
        <Sheet label="주문" onClose={close}>
          <TradePanel id={id} initialSide={open} initialLimit={pickedLimit} onClose={close} />
        </Sheet>
      )}
    </>
  );
}

// 아래에서 올라오는 시트: 브라우저 기본 모달(<dialog> showModal)이라 뒤 화면을 막고, 포커스를 시트 안으로 옮기고,
// Esc 로 닫히고, 닫으면 눌렀던 버튼으로 포커스를 돌려준다. 바깥 어두운 곳을 눌러도 닫힌다
export function Sheet({
  label,
  onClose,
  children,
  center = false,
}: {
  label: string;
  onClose: () => void;
  children: React.ReactNode;
  center?: boolean; // 아래에 붙이지 않고 화면 가운데에 (커튼콜)
}) {
  const ref = useRef<HTMLDialogElement>(null);
  // layout effect: 화면에서 빠지기 직전에 close() 해야 브라우저가 포커스를 돌려준다
  useLayoutEffect(() => {
    const d = ref.current;
    d?.showModal();
    return () => d?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={label}
      // Esc 는 'cancel' 로 받는다. 'close' 는 화면에서 빠질 때(아래 close())에도 와서, 개발 모드처럼 붙였다 뗐다 다시 붙이면
      // 열리자마자 닫혀 버린다. 기본 닫기는 막고 상태로 닫는다 (빠지면서 close() 가 된다)
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className={`max-h-[90vh] max-w-md overflow-y-auto overscroll-contain bg-transparent text-foreground backdrop:bg-black/50 ${
        center ? "m-auto w-[calc(100%-2rem)] rounded-2xl" : "mx-auto mb-0 mt-auto w-full rounded-t-2xl"
      }`}
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      {children}
    </dialog>
  );
}
