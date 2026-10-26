"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ChevronLeft, Columns2 } from "lucide-react";
import { useMarket } from "@/app/lib/market";
import { CATEGORY_COLOR, type Listing } from "@/app/lib/data";
import { compactWon } from "@/app/lib/format";
import { openLabel } from "@/app/lib/explore";
import type { Range } from "@/app/lib/series";
import { defaultUnit, MA_COLORS, SUPERTREND, UNIT_LABEL, unitsFor, type Unit } from "@/app/lib/chart";
import { useChartPrefs } from "@/app/lib/chart-prefs";
import { compareHref, loadCompare, saveCompare, withAdded } from "@/app/lib/compare";
import { Term } from "@/app/components/Term";
import { PriceHeadline } from "@/app/components/PriceHeadline";
import { TradePanel } from "@/app/components/TradePanel";
import { OrderBar } from "@/app/components/OrderBar";
import { OrderBook } from "@/app/components/OrderBook";
import { ValueChart } from "@/app/components/ValueChart";
import { ChartToolbar } from "@/app/components/ChartToolbar";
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
    <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 pb-6 pt-6 sm:px-8">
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

      {/* lg: [차트+호가+탭 | 주문]  xl: [차트(고정) | 호가+탭 | 주문] */}
      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_420px_320px]">
        <div className="min-w-0 xl:sticky xl:top-20 xl:self-start">
          <ChartCard listing={listing} />
        </div>
        <div className="flex min-w-0 flex-col gap-6 lg:col-start-1 xl:col-start-2 xl:row-start-1">
          <OrderBook listing={listing} />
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
  const [range, setRangeState] = useState<Range>("live");
  const [unit, setUnit] = useState<Unit>("tick");
  const [prefs, setPrefs] = useChartPrefs();
  const { kind, indicators } = prefs;

  // 기간을 바꾸면 그 기간에 맞는 봉 단위로 (예: 1년 → 주봉)
  function setRange(r: Range) {
    setRangeState(r);
    if (!unitsFor(r).includes(unit)) setUnit(defaultUnit(r));
  }

  return (
    <section className="rounded-2xl border border-foreground/10 p-5">
      <ChartToolbar
        range={range}
        onRange={setRange}
        unit={unit}
        onUnit={setUnit}
        kind={kind}
        onKind={(k) => setPrefs({ kind: k })}
        indicators={indicators}
        onIndicators={(patch) => setPrefs({ indicators: { ...indicators, ...patch } })}
      />
      {(indicators.ma || indicators.bb || indicators.st) && (
        <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
          {indicators.ma &&
            (Object.entries(MA_COLORS) as [string, string][]).map(([n, c]) => (
              <span key={n} className="flex items-center gap-1">
                <span className="h-0.5 w-3 rounded-full" style={{ backgroundColor: c }} />
                이동평균 {n}
              </span>
            ))}
          {indicators.bb && <span>볼린저 밴드(회색 영역)</span>}
          {indicators.st && (
            <span className="flex items-center gap-1">
              <span className="h-0.5 w-3 rounded-full bg-red-500" />
              <span className="h-0.5 w-3 rounded-full bg-blue-500" />
              슈퍼트렌드 {SUPERTREND.period}·{SUPERTREND.multiplier} (▲매수 ▼매도 신호)
            </span>
          )}
        </div>
      )}
      <div className="mt-2">
        <ValueChart
          listing={listing}
          live={live}
          range={range}
          unit={unit}
          kind={kind}
          indicators={indicators}
          height={420}
        />
      </div>
      <p className="mt-2 text-xs text-muted">
        {range === "live"
          ? `오늘 실시간 가치예요. 점선은 어제 마감 가치, 봉 하나는 12초(${UNIT_LABEL.tick})예요.`
          : `${UNIT_LABEL[unit]} 차트예요. 마지막 봉은 오늘 실시간 값을 반영해요. 차트 모양과 지표는 다른 작품에서도 그대로 유지돼요.`}
        <br />
        마우스 휠로 확대·축소, 확대한 뒤에는 좌우로 끌어서 이동, 더블클릭하면 원래대로 돌아와요.
      </p>
    </section>
  );
}
