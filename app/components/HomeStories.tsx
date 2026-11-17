"use client";

// 홈 첫머리의 오늘 이야기: 막 오른 작품 · 곧 막 내리는 작품 · 개봉·개막 예정 (포스터 줄, 옆으로 넘겨 본다)
// 173편 순위표보다 먼저 "지금 무대에서 무슨 일이 있는지"를 보여 준다. 해당 작품이 없는 줄은 숨긴다

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { daysToListing, runProgress, type Listing } from "@/app/lib/data";
import type { Live } from "@/app/lib/market";
import { openLabel } from "@/app/lib/explore";
import { won } from "@/app/lib/format";
import type { WreathRank } from "@/app/lib/wreath-core";
import { WreathStand } from "./Wreath";
import { ChangeBadge } from "./ChangeBadge";
import { PosterThumb } from "./PosterThumb";

const MAX = 10;
const WEEK = 7;

interface Story {
  id: string;
  title: string;
  note: string;
  items: Listing[];
  meta: (l: Listing) => ReactNode;
  metaClass?: string; // 날짜 글자 색 (곧 막 내리는 작품은 경고색)
  ipo?: boolean; // 아직 거래 전: 흥행 등락 대신 예매가
  more: string; // 다 보여 주지 못할 때 이어 볼 곳 (둘러보기 테마)
}

function stories(tradable: Listing[]): Story[] {
  const opened = tradable
    .filter((l) => daysToListing(l) === undefined && l.status !== "상영 종료" && (l.info.openDay ?? 1) <= 0 && (l.info.openDay ?? 1) > -WEEK)
    .sort((a, b) => (b.info.openDay ?? 0) - (a.info.openDay ?? 0));
  // 곧 막 내리는: 공연 종료가 1주 안인 공연(끝까지 갖고 있으면 R석 카드) + 최종 막(거래 끝)이 7일 안인 작품
  const runLeft = (l: Listing) => (l.category !== "영화" && l.status === "상영 중" ? runProgress(l)?.left : undefined);
  const closeIn = (l: Listing) => l.delistIn ?? runLeft(l);
  const closing = tradable
    .filter((l) => {
      const d = closeIn(l);
      return d !== undefined && d >= 0 && d <= WEEK;
    })
    .sort((a, b) => (closeIn(a) ?? 0) - (closeIn(b) ?? 0));
  const upcoming = tradable
    .filter((l) => daysToListing(l) !== undefined)
    .sort((a, b) => (daysToListing(a) ?? 0) - (daysToListing(b) ?? 0));
  const all: Story[] = [
    { id: "opened", title: "막 오른 작품", note: "개봉·개막 7일 이내", items: opened, meta: openLabel, more: "/explore?theme=now" },
    { id: "closing", title: "곧 막 내리는 작품", note: "공연 종료·최종 막 7일 이내 · 끝까지 갖고 있으면 R석 카드", items: closing, meta: (l) => {
        // 좁은 카드에서 'D-' 와 숫자가 갈라지지 않게 날짜는 한 덩어리로
        if (l.delistIn === undefined) {
          const left = runLeft(l) ?? 0;
          return (
            <>
              <span className="whitespace-nowrap">{left === 0 ? "오늘 마지막 공연" : `공연 종료 D-${left}`}</span> <span className="whitespace-nowrap">· R석 기회</span>
            </>
          );
        }
        return (
          <>
            {l.category === "영화" ? (l.status === "상영 종료" ? "상영 종료 · " : "흥행 부진 시 ") : l.status === "상영 종료" ? "공연 종료 · " : ""}
            <span className="whitespace-nowrap">최종 막 D-{l.delistIn}</span>
          </>
        );
      }, metaClass: "font-semibold text-warn", more: "/explore" },
    { id: "upcoming", title: "개봉·개막 예정", note: "개봉·개막일부터 거래 · 지금은 사전 예매", items: upcoming, meta: (l) => `${l.category === "영화" ? "개봉" : "개막"} D-${daysToListing(l)}`, ipo: true, more: "/explore?theme=upcoming" },
  ];
  return all.filter((s) => s.items.length > 0);
}

export function HomeStories({ tradable, lives, wreaths = [] }: { tradable: Listing[]; lives: Record<string, Live>; wreaths?: WreathRank[] }) {
  const list = stories(tradable);
  const wreathOf = new Map(wreaths.map((w) => [w.listingId, w])); // 이번 주 화환을 받은 작품은 포스터 옆에 화환이 선다
  if (list.length === 0) return null;
  return (
    <div className="flex flex-col gap-7">
      {list.map((s) => (
        <section key={s.id} aria-labelledby={`story-${s.id}`}>
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
            <h2 id={`story-${s.id}`} className="text-lg font-bold">
              {s.title}
              <span className="ml-1.5 text-sm font-medium tabular-nums text-muted">{s.items.length}편</span>
            </h2>
            <p className="text-xs text-muted">{s.note}</p>
          </div>
          <Rail label={s.title}>
            {s.items.slice(0, MAX).map((l) => {
              const live = lives[l.id];
              const w = wreathOf.get(l.id);
              return (
                <li key={l.id} className="snap-start">
                  <Link href={`/listing/${l.id}`} className="group flex w-28 flex-col gap-1 rounded-lg @3xl:w-36">
                    <span className="relative block">
                      <PosterThumb l={l} size="xl" />
                      {w && <WreathStand rank={w} />}
                    </span>
                    <span className="mt-1 truncate text-sm font-semibold group-hover:underline">{l.title}</span>
                    <span className={`break-keep text-xs ${s.metaClass ?? "text-muted"}`}>
                      {s.meta(l)}
                      {w && <span className="whitespace-nowrap font-normal text-pink-300"> · 화환 {w.count}개</span>}
                    </span>
                    <span className="flex flex-col text-xs tabular-nums">
                      <span className="font-medium">{won(live.price)}</span>
                      {s.ipo ? (
                        <span className="text-muted">예매가</span>
                      ) : (
                        <ChangeBadge current={live.price} base={live.prevClose} />
                      )}
                    </span>
                  </Link>
                </li>
              );
            })}
            {s.items.length > MAX && (
              <li className="snap-start">
                <Link
                  href={s.more}
                  className="flex h-[168px] w-28 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-foreground/20 text-sm font-medium text-muted hover:bg-foreground/[0.04] hover:text-foreground @3xl:h-[216px] @3xl:w-36"
                >
                  전체 {s.items.length}편 보기
                  <ChevronRight className="h-4 w-4" />
                </Link>
              </li>
            )}
          </Rail>
        </section>
      ))}
    </div>
  );
}

// 포스터 한 줄: 폰은 손가락으로 넘기고, 마우스는 양옆 화살표나 끌어서 넘긴다.
// 화살표는 더 넘길 쪽에만 보이고, 끌다가 손을 뗄 때는 포스터 링크가 열리지 않게 막는다
// arrowTop: 화살표 높이 (줄 안 항목 높이의 가운데)
export function Rail({ label, children, arrowTop = "top-[96px] @3xl:top-[120px]" }: { label: string; children: ReactNode; arrowTop?: string }) {
  const ref = useRef<HTMLUListElement>(null);
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null);
  const [edge, setEdge] = useState({ prev: false, next: false });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setEdge({ prev: el.scrollLeft > 4, next: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
    update();
    el.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      ro.disconnect();
    };
  }, []);

  function page(dir: 1 | -1) {
    const el = ref.current;
    if (!el) return;
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: smooth ? "smooth" : "auto" });
  }

  const arrow = `absolute ${arrowTop} z-[1] hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-foreground/15 bg-background/90 shadow-lg backdrop-blur hover:bg-background pointer-fine:flex`;
  return (
    <div className="relative">
      {/* 폰에서는 화면 끝까지 넘겨 보고 다음 포스터가 살짝 보인다 (더 있다는 표시) */}
      <ul
        ref={ref}
        aria-label={label}
        className="-mx-4 mt-3 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:-mx-8 sm:scroll-px-8 sm:px-8 pointer-fine:cursor-grab"
        onPointerDown={(e) => {
          if (e.pointerType !== "mouse" || e.button !== 0 || !ref.current) return;
          drag.current = { x: e.clientX, left: ref.current.scrollLeft, moved: false };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          const el = ref.current;
          if (!d || !el) return;
          const dx = e.clientX - d.x;
          if (!d.moved && Math.abs(dx) < 5) return;
          if (!d.moved) {
            d.moved = true;
            el.setPointerCapture(e.pointerId);
            el.style.scrollSnapType = "none"; // 끄는 동안 칸에 달라붙지 않게
            el.style.cursor = "grabbing";
          }
          el.scrollLeft = d.left - dx;
        }}
        onPointerUp={(e) => {
          const el = ref.current;
          if (el?.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
          if (el) {
            el.style.scrollSnapType = "";
            el.style.cursor = "";
          }
          // 끈 뒤에 오는 click 은 링크를 열지 않는다 (onClickCapture 에서 확인하고 지운다)
          if (!drag.current?.moved) drag.current = null;
        }}
        onClickCapture={(e) => {
          if (drag.current?.moved) {
            e.preventDefault();
            e.stopPropagation();
          }
          drag.current = null;
        }}
        onDragStart={(e) => e.preventDefault()} // 포스터 이미지·링크를 끌어 옮기는 브라우저 기본 동작 대신 넘기기
      >
        {children}
      </ul>
      {edge.prev && (
        <button type="button" onClick={() => page(-1)} aria-label={`${label} 이전`} className={`${arrow} -left-2`}>
          <ChevronLeft className="h-5 w-5" />
        </button>
      )}
      {edge.next && (
        <button type="button" onClick={() => page(1)} aria-label={`${label} 다음`} className={`${arrow} -right-2`}>
          <ChevronRight className="h-5 w-5" />
        </button>
      )}
    </div>
  );
}
