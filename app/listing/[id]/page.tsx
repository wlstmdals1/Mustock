"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ChevronLeft, Columns2 } from "lucide-react";
import { useMarket } from "@/app/lib/market";
import { CATEGORY_COLOR, type Listing } from "@/app/lib/data";
import { compactWon } from "@/app/lib/format";
import { openLabel } from "@/app/lib/explore";
import { RANGES, type Range } from "@/app/lib/series";
import { compareHref, loadCompare, saveCompare, withAdded } from "@/app/lib/compare";
import { Term } from "@/app/components/Term";
import { PriceHeadline } from "@/app/components/PriceHeadline";
import { TradePanel } from "@/app/components/TradePanel";
import { OrderBar } from "@/app/components/OrderBar";
import { ValueChart, type ChartKind } from "@/app/components/ValueChart";
import { WorkTabs } from "./WorkTabs";

export default function ListingPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const router = useRouter();
  const { listings, lives, listingsLoaded, fundamentals } = useMarket();

  const listing = listings.find((l) => l.id === id);
  const live = lives[id];

  if (!listing || !live) {
    return (
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <BackLink />
        <div className="mt-10 text-center text-muted">
          {listingsLoaded ? "작품을 찾을 수 없어요. 종영됐을 수 있어요." : "불러오는 중…"}
        </div>
      </main>
    );
  }

  const fund = fundamentals[id];

  function addToCompare() {
    const ids = withAdded(loadCompare(), id);
    saveCompare(ids);
    router.push(compareHref(ids));
  }

  return (
    <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 pb-32 pt-6 sm:px-8 lg:pb-6">
      <BackLink />

      {/* 작품 헤더 */}
      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="inline-block h-3 w-3 rounded-full"
              style={{ backgroundColor: CATEGORY_COLOR[listing.category] }}
            />
            <h1 className="text-2xl font-bold tracking-tight">{listing.title}</h1>
            <span className="rounded-full border border-foreground/10 px-2 py-0.5 text-xs text-muted">
              {[listing.ticker, `${listing.info.origin ?? ""} ${listing.category}`.trim(), openLabel(listing)].join(" · ")}
            </span>
            {fund && (
              <span className="rounded-full border border-green-600/40 px-2 py-0.5 text-xs font-medium text-green-600">
                실데이터 {fund.source} #{fund.rank}
              </span>
            )}
          </div>
          <div className="mt-2 flex flex-wrap items-baseline gap-x-5 gap-y-1">
            <PriceHeadline id={id} />
            <span className="text-sm text-muted">
              <Term k="volume" /> <span className="tabular-nums text-foreground">{compactWon(live.volume)}원</span>
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={addToCompare}
          className="flex items-center gap-1.5 rounded-full border border-foreground/15 px-4 py-2 text-sm font-medium hover:bg-accent/[0.06]"
        >
          <Columns2 className="h-4 w-4" />
          비교 차트에 담기
        </button>
      </div>

      {/* lg: [차트+탭 | 주문]  xl: [차트(고정) | 탭 | 주문] */}
      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_420px_320px]">
        <div className="min-w-0 xl:sticky xl:top-20 xl:self-start">
          <ChartCard listing={listing} />
        </div>
        <div className="min-w-0 lg:col-start-1 xl:col-start-2 xl:row-start-1">
          <WorkTabs listing={listing} />
        </div>
        {/* 넓은 화면: 오른쪽 고정 주문 패널 / 좁은 화면: 하단 고정 주문 바 */}
        <div className="hidden lg:sticky lg:top-20 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:block lg:self-start xl:col-start-3 xl:row-span-1">
          <TradePanel id={id} />
        </div>
      </div>
      <OrderBar id={id} />
    </main>
  );
}

function BackLink() {
  return (
    <Link href="/explore" className="inline-flex items-center text-sm text-muted hover:text-foreground">
      <ChevronLeft className="h-4 w-4" />
      작품 둘러보기
    </Link>
  );
}

function ChartCard({ listing }: { listing: Listing }) {
  const { lives } = useMarket();
  const live = lives[listing.id];
  const [range, setRange] = useState<Range>("live");
  const [kind, setKind] = useState<ChartKind>("candle");

  return (
    <section className="rounded-2xl border border-foreground/10 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1">
          {RANGES.map((r) => (
            <button
              key={r.key}
              type="button"
              onClick={() => setRange(r.key)}
              className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors ${
                range === r.key ? "bg-foreground/[0.08] text-foreground" : "text-muted hover:text-foreground"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
        {range !== "live" && (
          <div className="flex rounded-lg border border-foreground/10 p-0.5 text-xs">
            {(["line", "candle"] as ChartKind[]).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setKind(k)}
                className={`rounded-md px-2.5 py-1 ${
                  kind === k ? "bg-foreground text-background" : "text-muted hover:text-foreground"
                }`}
              >
                {k === "line" ? "라인" : "캔들"}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="mt-4">
        <ValueChart listing={listing} live={live} range={range} kind={kind} height={420} />
      </div>
      <p className="mt-2 text-xs text-muted">
        {range === "live"
          ? "오늘 실시간 가치예요. 점선은 어제 마감 가치, 4초마다 갱신돼요."
          : "일별 가치와 거래 규모(아래 막대)예요. 마지막 칸은 오늘 실시간 값이에요."}
      </p>
    </section>
  );
}
