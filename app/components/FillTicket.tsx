"use client";

import { useEffect, useRef, useState } from "react";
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
// 뜯는 티켓의 절취선: 본문 오른쪽과 꼬리표 왼쪽이 서로 맞물리는 톱니 (높이 92px 를 20칸으로)
const TOOTH = 4;
const teeth = Array.from({ length: 19 }, (_, i) => ((i + 1) * 92) / 20);
const MAIN_EDGE = `polygon(0 0, calc(100% - ${TOOTH}px) 0, ${teeth.map((y, i) => `${i % 2 ? `calc(100% - ${TOOTH}px)` : "100%"} ${y}px`).join(", ")}, calc(100% - ${TOOTH}px) 92px, 0 92px)`;
const STUB_EDGE = `polygon(0 0, 100% 0, 100% 92px, 0 92px, ${[...teeth].reverse().map((y, i) => `${i % 2 ? 0 : `${TOOTH}px`} ${y}px`).join(", ")})`;

// 합계: 1억이 넘으면 '15.2억원'으로 줄인다 (고정 폭이라 '1,523,373,000원'이면 수량이 '1,2…'로 잘렸다. 관리자가 1억까지 더 줄 수 있다)
const totalWon = (n: number) => (n >= 1e8 ? `${compactWon(n)}원` : won(n));
const partOf = (at: number, t: string) => STAMP.formatToParts(new Date(at)).find((p) => p.type === t)?.value;

// 티켓 틀: 포스터 · 본문 · 절취선 · 꼬리표 (체결 티켓과 주문 확인 창의 '발권 전' 표가 같은 모양을 쓴다)
function TicketFrame({
  buy,
  poster,
  children,
  stub,
  className = "",
  role,
  tear,
}: {
  buy: boolean;
  poster: React.ReactNode;
  children: React.ReactNode;
  stub: React.ReactNode;
  className?: string;
  role?: string;
  // 꼬리표를 뗀 표 (본문과 꼬리표를 따로 그려 꼬리표만 움직인다): animate 는 회수가 막 체결됐을 때 뜯기는 움직임, static 은 다 회수한 '내 티켓'
  tear?: "animate" | "static";
}) {
  if (tear)
    return (
      // 따로 여백을 두지 않는다 (회수 티켓만 길어 보였다): 내려앉은 꼬리표는 아래 12px, 오른쪽 10px 안 — 주문 창의 줄 간격 안에 들어간다
      <div role={role} className={`mx-auto w-80 max-w-full drop-shadow-lg ${className}`}>
        <div className="relative h-[92px] [--stub:5rem]">
          <div
            className="absolute inset-y-0 left-0 flex gap-3 rounded-l-xl bg-[color-mix(in_srgb,var(--foreground)_7%,var(--background))] p-3.5 pr-[calc(0.875rem+4px)]"
            style={{ right: `calc(${STUB} - ${TOOTH}px)`, clipPath: MAIN_EDGE }}
          >
            {poster}
            <div className="min-w-0 flex-1">{children}</div>
          </div>
          {/* 뜯기기 전: 절취선과 위아래 반원 홈 (뜯기면 사라지고 맞물린 톱니가 드러난다) */}
          {tear === "animate" && (
          <span aria-hidden className="ticket-perf">
            <span className="absolute inset-y-3 border-l border-dashed border-foreground/25" style={{ right: `calc(${STUB} - 2px)` }} />
            <span className="absolute -top-[7px] h-3.5 w-3.5 rounded-full bg-background" style={{ right: `calc(${STUB} - 9px)` }} />
            <span className="absolute -bottom-[7px] h-3.5 w-3.5 rounded-full bg-background" style={{ right: `calc(${STUB} - 9px)` }} />
          </span>
          )}
          <div
            className="ticket-tear absolute inset-y-0 right-0 flex flex-col items-center justify-center rounded-r-xl bg-[color-mix(in_srgb,var(--foreground)_7%,var(--background))] text-center"
            // static: 움직임 없이 뜯긴 끝 모습 (.ticket-tear 의 기본 자리)
            style={{ width: STUB, clipPath: STUB_EDGE, ...(tear === "static" && { animation: "none" }) }}
          >
            <span aria-hidden className={`absolute inset-0 rounded-r-xl ${buy ? "bg-up/10" : "bg-down/10"}`} />
            <span className="relative flex flex-col items-center">{stub}</span>
          </div>
        </div>
      </div>
    );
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

// 회수 순간: 화면 전체를 어둡게 하고 가운데에 크게 띄운 표의 꼬리표가 뜯긴다 (투자는 티켓 없이 글 한 줄).
// 누르거나 Esc, 2.8초 뒤 저절로 닫힌다 (뜯기는 움직임 1.1초 + 끝 모습을 잠깐). 동작 줄이기면 처음부터 뜯긴 표로 (globals.css)
export function TearOverlay({ order, listing, onClose }: { order: Order; listing?: Listing; onClose: () => void }) {
  // 시세가 4초마다 바뀌어 부모가 다시 그려져도 타이머가 처음부터 다시 걸리지 않게 닫기 함수는 ref 로
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    const t = setTimeout(() => close.current(), 2800);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close.current();
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, []);
  return (
    <div onClick={() => close.current()} className="fixed inset-0 z-[60] flex cursor-pointer flex-col items-center justify-center bg-black/75 px-4 backdrop-blur-sm">
      <div className="w-80 max-w-full scale-125 sm:scale-150">
        <FillTicket order={order} listing={listing} />
      </div>
      <p className="mt-16 text-sm text-white/70">누르면 닫혀요</p>
    </div>
  );
}

// 체결 티켓: 회수가 체결되면 공연 티켓 모양으로(꼬리표가 뜯긴다 — 주문 창에서는 TearOverlay 로 전체 화면, 자동 체결은 FillToast). 투자는 티켓 없이 글로
export function FillTicket({
  order,
  listing,
  link = false,
  onClose,
  kept,
}: {
  order: Order;
  listing?: Listing;
  link?: boolean; // 다른 화면에 뜰 때는 작품 이름을 작품 화면 링크로
  onClose?: () => void;
  kept?: "held" | "used"; // 내 계좌 '내 티켓'의 보관용 티켓 (알림이 아니다): used 는 다 회수한 표 — 꼬리표가 떨어진 모습으로
}) {
  const buy = order.side === "buy";
  const price = order.fillPrice!;
  const title = listing?.title ?? order.title ?? "작품";
  const at = order.filledAt ?? order.createdAt;

  return (
    <TicketFrame
      buy={buy}
      // 회수가 막 체결된 알림 티켓은 꼬리표가 뜯기고, 다 회수한 '내 티켓'은 뜯긴 채로 (회수 = 꼬리표를 뗀 표). 투자 티켓은 꼬리표를 간직한다
      tear={kept === "used" ? "static" : !kept && !buy ? "animate" : undefined}
      role={kept ? undefined : "status"}
      className={`${kept ? "" : "animate-ticket-in"} ${kept === "used" ? "opacity-75" : ""}`}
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
    >
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 truncate text-xs">
          {kept === "used" ? (
            <span className="whitespace-nowrap font-bold text-muted">사용 완료</span>
          ) : (
            <span className={`whitespace-nowrap font-bold ${buy ? "text-up" : "text-down"}`}>{buy ? "투자" : "회수"} 완료</span>
          )}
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
