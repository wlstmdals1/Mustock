"use client";

import { useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import type { Listing } from "@/app/lib/data";
import type { Order } from "@/app/lib/orders";
import { compactWon, KST, won } from "@/app/lib/format";
import { PosterThumb } from "./PosterThumb";

// 오른쪽 꼬리표 폭(--stub) — 절취선과 위아래 반원 홈이 이 자리에 온다.
// 티켓은 어디서나 같은 크기(320×92px): 놓이는 칸 폭·작품 이름 길이에 따라 포스터가 빠지거나 줄이 늘어 들쭉날쭉했다.
// 칸이 320px 보다 좁을 때만(넓은 화면의 좁은 주문 패널) 폭이 그만큼 줄고, 높이·모양은 그대로
const STUB = "var(--stub)";
const NOTCH = `radial-gradient(circle at calc(100% - ${STUB}) 0, transparent 7px, #000 7.5px) top / 100% 51% no-repeat, radial-gradient(circle at calc(100% - ${STUB}) 100%, transparent 7px, #000 7.5px) bottom / 100% 51% no-repeat`;

const STAMP = new Intl.DateTimeFormat("ko-KR", { ...KST, month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
// 합계: 1억이 넘으면 '15.2억원'으로 줄인다 (고정 폭이라 '1,523,373,000원'이면 수량이 '1,2…'로 잘렸다. 관리자가 1억까지 더 줄 수 있다)
const totalWon = (n: number) => (n >= 1e8 ? `${compactWon(n)}원` : won(n));
const partOf = (at: number, t: string) => STAMP.formatToParts(new Date(at)).find((p) => p.type === t)?.value;

// 티켓 틀: 포스터 · 본문 · 절취선 · 꼬리표 (체결 티켓과 주문 확인 창의 '발권 전' 표가 같은 모양을 쓴다)
function TicketFrame({
  buy,
  poster,
  children,
  stub,
  overlay,
  className = "",
  role,
}: {
  buy: boolean;
  poster: React.ReactNode;
  children: React.ReactNode;
  stub: React.ReactNode;
  overlay?: React.ReactNode;
  className?: string;
  role?: string;
}) {
  return (
    <div role={role} className={`mx-auto w-80 max-w-full drop-shadow-lg ${className}`}>
      <div
        className="relative flex h-[92px] overflow-hidden rounded-xl bg-[color-mix(in_srgb,var(--foreground)_7%,var(--background))] [--stub:5rem]"
        style={{ mask: NOTCH, WebkitMask: NOTCH }}
      >
        <div className="flex min-w-0 flex-1 gap-3 p-3.5">
          {poster}
          <div className="min-w-0 flex-1">{children}</div>
        </div>
        <span aria-hidden className="absolute inset-y-3 border-l border-dashed border-foreground/25" style={{ right: STUB }} />
        <div
          className={`flex shrink-0 flex-col items-center justify-center text-center ${buy ? "bg-up/10" : "bg-down/10"}`}
          style={{ width: STUB }}
        >
          {stub}
        </div>
        {overlay}
      </div>
    </div>
  );
}

// 포스터 자리는 늘 같은 폭: 작품이 목록에서 빠졌으면 주문에 적어 둔 포스터, 그것도 없으면 빈 자리
function Poster({ listing, src }: { listing?: Listing; src?: string }) {
  if (listing) return <PosterThumb l={listing} size="lg" />;
  if (src)
    // eslint-disable-next-line @next/next/no-img-element -- 외부(TMDB·KOPIS) 포스터, 작은 썸네일이라 최적화 불필요
    return <img src={src} alt="" className="h-[60px] w-10 shrink-0 rounded-lg bg-foreground/[0.06] object-cover" />;
  return <span aria-hidden className="h-[60px] w-10 shrink-0 rounded-lg bg-foreground/[0.06]" />;
}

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
  const at = order.filledAt ?? order.createdAt;

  return (
    <TicketFrame
      buy={buy}
      role={stamp === undefined ? "status" : undefined}
      className={`${stamp === undefined ? "animate-ticket-in" : ""} ${stamp ? "opacity-75" : ""}`}
      poster={<Poster listing={listing} src={order.poster} />}
      stub={
        <>
          <span className="text-lg font-bold tabular-nums">
            {partOf(at, "month")}.{partOf(at, "day")}
          </span>
          <span className="text-xs tabular-nums text-muted">
            {partOf(at, "hour")}:{partOf(at, "minute")}
          </span>
          <span className="mt-1.5 text-xs tracking-wider text-muted">No.{order.id.slice(-4).toUpperCase()}</span>
        </>
      }
      overlay={
        stamp && (
          // 진짜 표처럼 꼬리표에 찍되, 날짜·시간은 보이게 아래쪽 번호 줄 위에 (작품 이름도 가리지 않게)
          <span
            className="pointer-events-none absolute bottom-2 translate-x-1/2 -rotate-6 whitespace-nowrap rounded-md border-2 border-current bg-background/90 px-1 text-[11px] font-black leading-tight tracking-wider text-foreground"
            style={{ right: `calc(${STUB} / 2)` }}
          >
            {stamp}
          </span>
        )
      }
    >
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
        <span className="min-w-0 truncate text-muted">{order.qty.toLocaleString("ko-KR")}주</span>
        <span className="shrink-0 font-bold">{totalWon(order.qty * price)}</span>
      </p>
    </TicketFrame>
  );
}

// 주문 확인 창의 '발권 전' 표: 체결 티켓과 같은 모양, 꼬리표에는 날짜와 '발권 전'. 투자하면 같은 모양의 체결 티켓이 뜬다
export function PendingTicket({
  listing,
  buy,
  qty,
  unit,
  approx,
}: {
  listing: Listing;
  buy: boolean;
  qty: number;
  unit: number; // 1주 가격 (지금 가치면 지금 가치, 가격 지정이면 지정가)
  approx: boolean; // 지금 가치는 체결 때 조금 달라질 수 있다 → '약'
}) {
  const [now] = useState(() => Date.now()); // 확인 창을 연 날 (렌더마다 시계를 읽지 않게)
  return (
    <TicketFrame
      buy={buy}
      poster={<Poster listing={listing} />}
      stub={
        <>
          <span className="rounded-md border-[1.5px] border-dashed border-foreground/30 px-1.5 py-0.5 text-[11px] tracking-wider text-muted">발권 전</span>
          <span className="mt-1.5 text-xs tabular-nums text-muted">
            {partOf(now, "month")}.{partOf(now, "day")}
          </span>
        </>
      }
    >
      {/* 체결 티켓과 같은 줄 배치: 1주 가격은 윗줄, 아래는 수량과 합계 */}
      <p className="truncate text-xs">
        <span className={`font-bold ${buy ? "text-up" : "text-down"}`}>{buy ? "투자" : "회수"}</span>
        <span className="tabular-nums text-muted">
          {" "}· 1주 {approx && "약 "}
          {won(unit)}
        </span>
      </p>
      <p className="mt-0.5 truncate font-semibold leading-snug">{listing.title}</p>
      <p className="mt-1 flex items-baseline justify-between gap-x-2 whitespace-nowrap text-sm tabular-nums">
        <span className="min-w-0 truncate text-muted">{qty.toLocaleString("ko-KR")}주</span>
        <span className="shrink-0 font-bold">{totalWon(qty * unit)}</span>
      </p>
    </TicketFrame>
  );
}
