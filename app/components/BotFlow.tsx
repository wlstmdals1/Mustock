"use client";

import Link from "next/link";
import type { Listing } from "@/app/lib/data";
import type { Live } from "@/app/lib/market";
import { botNet, botTrades, type BotTrade } from "@/app/lib/bots";
import { groupDigits, won } from "@/app/lib/format";

// 봇 투자자 화면 부품 (bots.ts): 모의 시장의 '봇'이라고 밝힌 투자자들의 거래. 가치에는 영향이 없다.
// '지금'은 그 작품 오늘 분봉의 마지막 시각으로 (그리는 중에 시계를 읽지 않게, 모든 화면이 같게)
const MIN = 60_000;
const lastAt = (live: Live) => live.minutes?.[live.minutes.length - 1]?.t;

// 작품 주문 창: 봇 순매수 막대 — 최근 3시간을 15분씩 12칸 (위 빨강 = 산 쪽이 많음, 아래 파랑 = 판 쪽이 많음)
const BUCKETS = 12;
const BUCKET_MIN = 15;
export function BotFlowBars({ listingId, live }: { listingId: string; live: Live }) {
  const end = lastAt(live);
  if (end === undefined) return null;
  const from = end + MIN - BUCKETS * BUCKET_MIN * MIN;
  const trades = botTrades(listingId, live.minutes ?? [], from, end + MIN);
  const nets = Array.from({ length: BUCKETS }, (_, j) => {
    const a = from + j * BUCKET_MIN * MIN;
    return botNet(trades.filter((t) => t.at >= a && t.at < a + BUCKET_MIN * MIN));
  });
  const total = nets.reduce((a, b) => a + b, 0);
  const max = Math.max(1, ...nets.map(Math.abs));
  return (
    <div className="text-[11px]">
      <p className="flex justify-between text-muted">
        <span>봇 순매수 · 최근 3시간</span>
        <span className={`font-semibold tabular-nums ${total > 0 ? "text-up" : total < 0 ? "text-down" : ""}`}>
          {total > 0 ? "+" : ""}
          {groupDigits(total)}주
        </span>
      </p>
      <div
        role="img"
        aria-label={`봇 순매수 최근 3시간 ${total > 0 ? "+" : ""}${total}주, 15분마다 ${nets.join(", ")}주`}
        className="mt-1 flex h-7 items-stretch gap-0.5"
      >
        {nets.map((n, j) => (
          <div key={j} className="flex flex-1 flex-col">
            <div className="flex flex-1 items-end">{n > 0 && <span className="w-full rounded-t-sm bg-red-600/80" style={{ height: `${(n / max) * 100}%` }} />}</div>
            <div className="h-px bg-foreground/20" />
            <div className="flex flex-1 items-start">{n < 0 && <span className="w-full rounded-b-sm bg-blue-600/80" style={{ height: `${(-n / max) * 100}%` }} />}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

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
    <section aria-labelledby="bot-hot" className="mb-8">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 id="bot-hot" className="text-lg font-bold">
          지금 봇이 몰린 작품
        </h2>
        <p className="text-xs text-muted">최근 1시간 · 모의 시장의 봇 거래예요 (가치에는 영향이 없어요)</p>
      </div>
      <ol className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
        {rows.map(({ l, net }, i) => (
          <li key={l.id} className="w-44 shrink-0">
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
      </ol>
    </section>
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
