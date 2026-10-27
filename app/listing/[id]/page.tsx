"use client";

import { useEffect, useState } from "react";
import { Maximize2, Minimize2 } from "lucide-react";
import { useParams } from "next/navigation";
import { useMarket } from "@/app/lib/market";
import type { Listing } from "@/app/lib/data";
import type { Range } from "@/app/lib/series";
import { defaultUnit, MA_COLORS, SUPERTREND, UNIT_LABEL, unitsFor, type Unit } from "@/app/lib/chart";
import { useChartPrefs } from "@/app/lib/chart-prefs";
import { OrderPanel } from "@/app/components/OrderPanel";
import { HoldingsPanel, OrdersPanel } from "@/app/components/MyPanel";
import { OrderBook } from "@/app/components/OrderBook";
import { ValueChart } from "@/app/components/ValueChart";
import { ChartToolbar } from "@/app/components/ChartToolbar";
import { QuotesPanel } from "./QuotesTab";

// 차트·호가: 머리글·메뉴·하단 주문 바는 layout(ListingShell)이 그린다.
// 넓은 화면(xl)에서는 증권사 화면처럼 한 화면에 다 들어오게: 각 창이 안에서 스크롤
export default function ListingPage() {
  const { id } = useParams<{ id: string }>();
  const { listings } = useMarket();
  const listing = listings.find((l) => l.id === id);
  if (!listing) return null;

  // 창 배치 (토스증권처럼 열마다 비율을 맞춘다)
  //  lg : [차트 / 호가 / 시세·주문내역 | 주문·보유(고정)]
  //  xl : [차트 / 시세·주문내역 | 호가 | 주문 / 보유]
  //  2xl: [차트 / 시세 | 호가 | 주문 / 보유 | 주문내역]
  return (
    <div className="mt-3 grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px] xl:min-h-0 xl:flex-1 xl:grid-cols-[minmax(0,1fr)_340px_310px] xl:grid-rows-[minmax(0,1.1fr)_minmax(0,1fr)] xl:gap-3 2xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1.2fr)_minmax(0,1.05fr)_minmax(0,1fr)]">
      <div className="min-w-0 lg:col-start-1 lg:row-start-1 xl:min-h-0">
        <ChartCard listing={listing} />
      </div>
      <div className="min-w-0 lg:col-start-1 lg:row-start-2 xl:col-start-2 xl:row-span-2 xl:row-start-1 xl:min-h-0">
        <OrderBook listing={listing} />
      </div>
      {/* 차트 아래: 시세 · 주문 내역 (2xl 에서는 묶음을 풀어 주문 내역이 맨 오른쪽 열로) */}
      <div className="grid min-w-0 items-start gap-4 md:grid-cols-2 lg:col-start-1 lg:row-start-3 xl:row-start-2 xl:min-h-0 xl:grid-rows-[minmax(0,1fr)] xl:items-stretch xl:gap-3 2xl:contents">
        <div className="min-w-0 xl:flex xl:min-h-0 xl:flex-col 2xl:col-start-1 2xl:row-start-2">
          <QuotesPanel listing={listing} />
        </div>
        <div className="min-w-0 xl:flex xl:min-h-0 xl:flex-col 2xl:col-start-4 2xl:row-span-2 2xl:row-start-1">
          <OrdersPanel id={id} />
        </div>
        {/* 좁은 화면에서는 오른쪽 열이 없으므로 보유 주식을 여기 */}
        <div className="min-w-0 md:col-span-2 lg:hidden">
          <HoldingsPanel id={id} />
        </div>
      </div>
      {/* 주문 + 보유 주식: 주문은 내용만큼(넘치면 안에서 스크롤), 남는 높이는 보유 주식 / 좁은 화면은 하단 주문 바 */}
      <div className="hidden min-w-0 [scrollbar-width:thin] lg:sticky lg:top-20 lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:flex lg:max-h-[calc(100dvh-6rem)] lg:flex-col lg:gap-4 lg:self-start lg:overflow-y-auto xl:static xl:col-start-3 xl:row-span-2 xl:max-h-none xl:min-h-0 xl:gap-3 xl:self-stretch xl:overflow-visible">
        <div className="xl:min-h-0 xl:overflow-y-auto xl:rounded-2xl xl:[scrollbar-width:thin]">
          <OrderPanel id={id} />
        </div>
        <div className="xl:flex xl:min-h-[140px] xl:flex-1 xl:flex-col">
          <HoldingsPanel id={id} />
        </div>
      </div>
    </div>
  );
}

function ChartCard({ listing }: { listing: Listing }) {
  const { lives } = useMarket();
  const live = lives[listing.id];
  const [range, setRangeState] = useState<Range>("live");
  const [unit, setUnit] = useState<Unit>("tick");
  const [prefs, setPrefs] = useChartPrefs();
  const { kind, indicators } = prefs;
  const [expanded, setExpanded] = useState(false);

  // 크게 보기: Esc 로 닫고, 열려 있는 동안 뒤 페이지는 스크롤되지 않게
  useEffect(() => {
    if (!expanded) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setExpanded(false);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [expanded]);

  // 기간을 바꾸면 그 기간에 맞는 봉 단위로 (예: 1년 → 주봉)
  function setRange(r: Range) {
    setRangeState(r);
    if (!unitsFor(r).includes(unit)) setUnit(defaultUnit(r));
  }

  // 크게 보기는 같은 카드를 화면 전체로 띄운다 (기간·봉·지표·확대 상태가 그대로 이어진다)
  return (
    <>
      {expanded && <div aria-hidden className="fixed inset-0 z-40 bg-background/80 backdrop-blur-sm" onClick={() => setExpanded(false)} />}
      <section
        aria-label={expanded ? "차트 크게 보기" : undefined}
        aria-modal={expanded || undefined}
        role={expanded ? "dialog" : undefined}
        className={`flex flex-col rounded-2xl border border-foreground/10 bg-background p-4 ${
          expanded ? "fixed inset-2 z-50 shadow-2xl sm:inset-6" : "xl:h-full"
        }`}
      >
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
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
          </div>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-label={expanded ? "크게 보기 닫기" : "차트 크게 보기"}
            title={expanded ? "닫기 (Esc)" : "차트 크게 보기"}
            className="shrink-0 rounded-lg border border-foreground/10 p-2 text-muted hover:bg-foreground/[0.06] hover:text-foreground"
          >
            {expanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
        </div>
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
        {/* 좁은 화면은 고정 높이, 넓은 화면은 남는 높이를 다 채운다 (차트가 정보 줄을 뺀 실제 높이를 재서 그린다) */}
        <div className={`mt-2 ${expanded ? "min-h-0 flex-1" : "h-[334px] xl:h-auto xl:min-h-0 xl:flex-1"}`}>
          <ValueChart
            listing={listing}
            live={live}
            range={range}
            unit={unit}
            kind={kind}
            indicators={indicators}
            height={300}
            fill
          />
        </div>
        <p className={`mt-1 text-[11px] text-muted ${expanded ? "" : "xl:hidden"}`}>
          {range === "live"
            ? `오늘 실시간 가치예요. 점선은 어제 마감 가치, 봉 하나는 12초(${UNIT_LABEL.tick})예요.`
            : `${UNIT_LABEL[unit]} 차트예요. 마지막 봉은 오늘 실시간 값을 반영해요. 차트 모양과 지표는 다른 작품에서도 그대로 유지돼요.`}
          <br />
          마우스 휠로 확대·축소, 확대한 뒤에는 좌우로 끌어서 이동, 더블클릭하면 원래대로 돌아와요.
        </p>
      </section>
    </>
  );
}
