"use client";

import Link from "next/link";
import { X } from "lucide-react";
import type { Listing } from "@/app/lib/data";
import type { Order } from "@/app/lib/orders";
import { KST, won } from "@/app/lib/format";
import { PosterThumb } from "./PosterThumb";

const KIND = { market: "지금 가치로", limit: "가격 지정", stop: "예약" };
// 오른쪽 꼬리표 폭(--stub) — 절취선과 위아래 반원 홈이 이 자리에 온다. 티켓이 좁은 칸(넓은 화면의 주문 패널 등)에 놓이면 꼬리표를 줄이고 포스터를 뺀다
const STUB = "var(--stub)";
const NOTCH = `radial-gradient(circle at calc(100% - ${STUB}) 0, transparent 7px, #000 7.5px) top / 100% 51% no-repeat, radial-gradient(circle at calc(100% - ${STUB}) 100%, transparent 7px, #000 7.5px) bottom / 100% 51% no-repeat`;

const STAMP = new Intl.DateTimeFormat("ko-KR", { ...KST, month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

// 체결 티켓: 주문이 체결되면 공연 티켓 모양으로 보여 준다 (바로 체결은 주문 패널 안, 자동 체결은 FillToast)
export function FillTicket({
  order,
  listing,
  link = false,
  onClose,
  stamp,
}: {
  order: Order;
  listing?: Listing;
  link?: boolean; // 다른 화면에 뜰 때는 작품 이름을 작품 화면 링크로
  onClose?: () => void;
  stamp?: string; // 내 계좌 '내 티켓'에서: 다 회수한 표는 '사용 완료', 최종 막으로 정산된 표는 '커튼콜' (있으면 알림이 아닌 보관용 티켓)
}) {
  const buy = order.side === "buy";
  const price = order.fillPrice!;
  const title = listing?.title ?? order.title ?? "작품";
  const part = (t: string) => STAMP.formatToParts(new Date(order.filledAt ?? order.createdAt)).find((p) => p.type === t)?.value;

  return (
    <div role={stamp === undefined ? "status" : undefined} className={`@container drop-shadow-lg ${stamp === undefined ? "animate-ticket-in" : ""}`}>
      <div
        className="relative flex overflow-hidden rounded-xl bg-[color-mix(in_srgb,var(--foreground)_7%,var(--background))] [--stub:4.25rem] @min-[21rem]:[--stub:5.5rem]"
        style={{ mask: NOTCH, WebkitMask: NOTCH }}
      >
        <div className="flex min-w-0 flex-1 gap-3 p-3.5">
          {listing && (
            <span className="hidden shrink-0 @min-[21rem]:block">
              <PosterThumb l={listing} size="lg" />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs">
                <span className={`whitespace-nowrap font-bold ${buy ? "text-up" : "text-down"}`}>{buy ? "투자" : "회수"} 완료</span>
                <span className="whitespace-nowrap text-muted"> · {KIND[order.type]}</span>
              </p>
              {onClose && (
                <button type="button" onClick={onClose} aria-label="거래 알림 닫기" className="-m-1.5 shrink-0 rounded-md p-1.5 text-muted hover:text-foreground">
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <p className="mt-0.5 line-clamp-2 font-semibold leading-snug">
              {link ? (
                <Link href={`/listing/${order.listingId}`} className="hover:underline">
                  {title}
                </Link>
              ) : (
                title
              )}
            </p>
            {/* 금액이 길면 합계만 다음 줄로 (수량 × 가격 중간에서 끊기지 않게) */}
            <p className="mt-1 flex flex-wrap items-baseline justify-between gap-x-2 whitespace-nowrap text-sm tabular-nums">
              <span className="text-muted">
                {order.qty}주 × {won(price)}
              </span>
              <span className="font-bold">{won(order.qty * price)}</span>
            </p>
          </div>
        </div>
        <span aria-hidden className="absolute inset-y-3 border-l border-dashed border-foreground/25" style={{ right: STUB }} />
        <div
          className={`flex shrink-0 flex-col items-center justify-center text-center ${buy ? "bg-up/10" : "bg-down/10"}`}
          style={{ width: STUB }}
        >
          <span className="text-base font-bold tabular-nums @min-[21rem]:text-lg">
            {part("month")}.{part("day")}
          </span>
          <span className="text-xs tabular-nums text-muted">
            {part("hour")}:{part("minute")}
          </span>
          <span className="mt-1.5 text-xs tracking-wider text-muted">No.{order.id.slice(-4).toUpperCase()}</span>
        </div>
        {stamp && (
          // 진짜 표처럼 꼬리표 위에 찍는다 (작품 이름을 가리지 않게)
          <span
            className="pointer-events-none absolute top-1/2 translate-x-1/2 -translate-y-1/2 -rotate-12 whitespace-nowrap rounded-md border-2 border-current bg-background/80 px-1.5 py-0.5 text-xs font-black tracking-wider text-muted"
            style={{ right: `calc(${STUB} / 2)` }}
          >
            {stamp}
          </span>
        )}
      </div>
    </div>
  );
}
