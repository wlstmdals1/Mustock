"use client";

import Link from "next/link";
import { X } from "lucide-react";
import type { Listing } from "@/app/lib/data";
import type { Order } from "@/app/lib/orders";
import { KST, won } from "@/app/lib/format";
import { PosterThumb } from "./PosterThumb";

// 오른쪽 꼬리표 폭(--stub) — 절취선과 위아래 반원 홈이 이 자리에 온다.
// 티켓은 어디서나 같은 크기(320×92px): 놓이는 칸 폭·작품 이름 길이에 따라 포스터가 빠지거나 줄이 늘어 들쭉날쭉했다.
// 칸이 320px 보다 좁을 때만(넓은 화면의 좁은 주문 패널) 폭이 그만큼 줄고, 높이·모양은 그대로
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
  stamp?: string; // 내 계좌 '내 티켓'에서: 다 회수한 표는 '사용 완료' (빈 문자열이어도 있으면 알림이 아닌 보관용 티켓)
}) {
  const buy = order.side === "buy";
  const price = order.fillPrice!;
  const title = listing?.title ?? order.title ?? "작품";
  const part = (t: string) => STAMP.formatToParts(new Date(order.filledAt ?? order.createdAt)).find((p) => p.type === t)?.value;

  return (
    <div role={stamp === undefined ? "status" : undefined} className={`mx-auto w-80 max-w-full drop-shadow-lg ${stamp === undefined ? "animate-ticket-in" : ""} ${stamp ? "opacity-75" : ""}`}>
      <div
        className="relative flex h-[92px] overflow-hidden rounded-xl bg-[color-mix(in_srgb,var(--foreground)_7%,var(--background))] [--stub:5rem]"
        style={{ mask: NOTCH, WebkitMask: NOTCH }}
      >
        <div className="flex min-w-0 flex-1 gap-3 p-3.5">
          {/* 포스터 자리는 늘 같은 폭: 작품이 목록에서 빠졌으면 주문에 적어 둔 포스터, 그것도 없으면 빈 자리 */}
          {listing ? (
            <PosterThumb l={listing} size="lg" />
          ) : order.poster ? (
            // eslint-disable-next-line @next/next/no-img-element -- 외부(TMDB·KOPIS) 포스터, 작은 썸네일이라 최적화 불필요
            <img src={order.poster} alt="" className="h-[60px] w-10 shrink-0 rounded-lg bg-foreground/[0.06] object-cover" />
          ) : (
            <span aria-hidden className="h-[60px] w-10 shrink-0 rounded-lg bg-foreground/[0.06]" />
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <p className="min-w-0 truncate text-xs">
                <span className={`whitespace-nowrap font-bold ${buy ? "text-up" : "text-down"}`}>{buy ? "투자" : "회수"} 완료</span>
                <span className="whitespace-nowrap tabular-nums text-muted"> · 1주 {won(price)}</span>
              </p>
              {onClose && (
                <button type="button" onClick={onClose} aria-label="거래 알림 닫기" className="hit-44 -m-1.5 shrink-0 rounded-md p-1.5 text-muted hover:text-foreground">
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <p className="mt-0.5 truncate font-semibold leading-snug">
              {link ? (
                <Link href={`/listing/${order.listingId}`} className="hover:underline">
                  {title}
                </Link>
              ) : (
                title
              )}
            </p>
            {/* 고정 폭이라 '수량 × 가격'은 다 들어가지 않는다 → 1주 가격은 윗줄, 여기는 수량과 합계만 */}
            <p className="mt-1 flex items-baseline justify-between gap-x-2 whitespace-nowrap text-sm tabular-nums">
              <span className="min-w-0 truncate text-muted">
                {order.qty.toLocaleString("ko-KR")}주
              </span>
              <span className="shrink-0 font-bold">{won(order.qty * price)}</span>
            </p>
          </div>
        </div>
        <span aria-hidden className="absolute inset-y-3 border-l border-dashed border-foreground/25" style={{ right: STUB }} />
        <div
          className={`flex shrink-0 flex-col items-center justify-center text-center ${buy ? "bg-up/10" : "bg-down/10"}`}
          style={{ width: STUB }}
        >
          <span className="text-lg font-bold tabular-nums">
            {part("month")}.{part("day")}
          </span>
          <span className="text-xs tabular-nums text-muted">
            {part("hour")}:{part("minute")}
          </span>
          <span className="mt-1.5 text-xs tracking-wider text-muted">No.{order.id.slice(-4).toUpperCase()}</span>
        </div>
        {stamp && (
          // 진짜 표처럼 꼬리표에 찍되, 날짜·시간은 보이게 아래쪽 번호 줄 위에 (작품 이름도 가리지 않게)
          <span
            className="pointer-events-none absolute bottom-2 translate-x-1/2 -rotate-6 whitespace-nowrap rounded-md border-2 border-current bg-background/90 px-1 text-[11px] font-black leading-tight tracking-wider text-foreground"
            style={{ right: `calc(${STUB} / 2)` }}
          >
            {stamp}
          </span>
        )}
      </div>
    </div>
  );
}
