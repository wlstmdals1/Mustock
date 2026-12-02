"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Listing } from "@/app/lib/data";
import type { Live } from "@/app/lib/market";
import { botNet, botTrades, type BotTrade } from "@/app/lib/bots";
import { groupDigits, won } from "@/app/lib/format";

// 봇 투자자 화면 부품 (bots.ts): 모의 시장의 '봇'이라고 밝힌 투자자들의 거래. 가치에는 영향이 없다.
// '지금'은 그 작품 오늘 분봉의 마지막 시각으로 (그리는 중에 시계를 읽지 않게, 모든 화면이 같게)
const MIN = 60_000;
const lastAt = (live: Live) => live.minutes?.[live.minutes.length - 1]?.t;

// 증권 홈: 지금 봇이 몰린 작품 — 최근 1시간 봇 순매수·순매도가 큰 작품 5편
export function BotHot({ listings, lives }: { listings: Listing[]; lives: Record<string, Live> }) {
  const rows = listings
    .map((l) => {
      const live = lives[l.id];
      const end = live && lastAt(live);
      return end === undefined ? null : { l, net: botNet(botTrades(l.id, live.minutes ?? [], end + MIN - 60 * MIN, end + MIN)) };
    })
    .filter((r): r is { l: Listing; net: number } => r !== null && r.net !== 0)
    .sort((a, b) => Math.abs(b.net) - Math.abs(a.net))
    .slice(0, 5);
  if (!rows.length) return null;
  return (
    <section aria-labelledby="bot-hot">
      <Slider
        head={
          <div className="min-w-0">
            <h2 id="bot-hot" className="text-lg font-bold">
              지금 봇이 몰린 작품
            </h2>
            <p className="text-xs text-muted">최근 1시간 · 모의 시장의 봇 거래예요 (가치에는 영향이 없어요)</p>
          </div>
        }
      >
        {rows.map(({ l, net }, i) => (
          <li key={l.id} className="w-44 shrink-0 snap-start">
            <Link href={`/listing/${l.id}`} className="block rounded-xl border border-foreground/10 p-3 hover:bg-foreground/[0.04]">
              <span className="text-xs font-semibold tabular-nums text-muted">{i + 1}</span>
              <span className="mt-0.5 block truncate text-sm font-semibold">{l.title}</span>
              <span className={`mt-1 block text-xs font-semibold tabular-nums ${net > 0 ? "text-up" : "text-down"}`}>
                봇 순{net > 0 ? "매수" : "매도"} {net > 0 ? "+" : "−"}
                {groupDigits(Math.abs(net))}주
              </span>
            </Link>
          </li>
        ))}
      </Slider>
    </section>
  );
}

// 옆으로 넘기는 카드 줄 + 제목 줄 오른쪽의 ‹ › (좁은 오른쪽 칸에서는 두 장만 보여서). 카드 위에 겹치지 않게 제목 줄에 두고,
// 처음·끝에 닿으면 그쪽 버튼을 흐리게 한다. 손가락으로 밀어도 된다
function Slider({ head, children }: { head: React.ReactNode; children: React.ReactNode }) {
  const ref = useRef<HTMLOListElement>(null);
  const [edge, setEdge] = useState({ prev: false, next: false });
  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setEdge({ prev: el.scrollLeft > 4, next: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
  }, []);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [update]);
  // 한 번에 카드 한 장(176px + 간격 8px)씩
  const move = (dir: 1 | -1) => ref.current?.scrollBy({ left: dir * 184, behavior: "smooth" });
  // 넘길 카드가 남은 쪽 끝만 흐리게
  const mask = `linear-gradient(to right, ${edge.prev ? "transparent 0, #000 20px" : "#000 0"}, ${edge.next ? "#000 calc(100% - 40px), transparent 100%" : "#000 100%"})`;
  const arrow = "flex h-9 w-9 items-center justify-center rounded-full border border-foreground/15 hover:bg-foreground/[0.08] disabled:opacity-30 disabled:hover:bg-transparent pointer-coarse:h-11 pointer-coarse:w-11";
  return (
    <>
      <div className="mb-3 flex items-end justify-between gap-3">
        {head}
        {(edge.prev || edge.next) && (
          <div className="flex shrink-0 gap-1.5">
            <button type="button" onClick={() => move(-1)} disabled={!edge.prev} aria-label="앞 작품 보기" className={arrow}>
              <ChevronLeft className="h-5 w-5" aria-hidden />
            </button>
            <button type="button" onClick={() => move(1)} disabled={!edge.next} aria-label="다음 작품 보기" className={arrow}>
              <ChevronRight className="h-5 w-5" aria-hidden />
            </button>
          </div>
        )}
      </div>
      <ol ref={ref} onScroll={update} className="flex snap-x gap-2 overflow-x-auto pb-1 [scrollbar-width:none]" style={{ maskImage: mask, WebkitMaskImage: mask }}>
        {children}
      </ol>
    </>
  );
}

// 사이드 탭 '실시간': 봇 매매 — 최근 30분 봇 체결, 새것부터
export function BotTape({ listings, lives, limit = 15 }: { listings: Listing[]; lives: Record<string, Live>; limit?: number }) {
  const byId = new Map(listings.map((l) => [l.id, l]));
  const trades: BotTrade[] = listings.flatMap((l) => {
    const live = lives[l.id];
    const end = live && lastAt(live);
    return end === undefined ? [] : botTrades(l.id, live.minutes ?? [], end + MIN - 30 * MIN, end + MIN);
  });
  trades.sort((a, b) => b.at - a.at);
  const newest = trades[0]?.at ?? 0;
  if (!trades.length) return <p className="px-1 py-6 text-center text-sm text-muted">최근 30분 봇 거래가 없어요.</p>;
  return (
    <ol className="flex flex-col">
      {trades.slice(0, limit).map((t) => {
        const l = byId.get(t.listingId);
        const buy = t.side === "buy";
        const mins = Math.round((newest - t.at) / MIN);
        return (
          <li key={`${t.listingId}-${t.at}`}>
            <Link href={`/listing/${t.listingId}`} className="flex items-center gap-2 rounded-lg px-1 py-1.5 text-sm hover:bg-foreground/[0.05]">
              <span className={`shrink-0 rounded px-1 py-0.5 text-[11px] font-bold ${buy ? "bg-red-600/10 text-up" : "bg-blue-600/10 text-down"}`}>{buy ? "매수" : "매도"}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{l?.title ?? t.listingId}</span>
                <span className="block truncate text-xs text-muted">
                  {t.bot} · {groupDigits(t.qty)}주 · {won(t.price)}
                </span>
              </span>
              <span className="shrink-0 text-xs tabular-nums text-muted">{mins ? `${mins}분 전` : "방금"}</span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
