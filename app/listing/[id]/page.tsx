"use client";

import { useEffect, useState } from "react";
import { ChevronDown, CircleHelp, Maximize2, Minimize2 } from "lucide-react";
import { useParams } from "next/navigation";
import { useBeginner, useMarket } from "@/app/lib/market";
import { useAuth } from "@/app/lib/auth-context";
import { daysToListing, type Listing } from "@/app/lib/data";
import { intervalLabel, MA_COLORS, minutesOf, SUPERTREND, type Interval } from "@/app/lib/chart";
import { useChartPrefs } from "@/app/lib/chart-prefs";
import { usePanelPrefs } from "@/app/lib/panel-prefs";
import { OrderPanel } from "@/app/components/OrderPanel";
import { MyWorkPanel, OrdersPanel } from "@/app/components/MyPanel";
import { OrderBook } from "@/app/components/OrderBook";
import { ValueChart } from "@/app/components/ValueChart";
import { ChartToolbar } from "@/app/components/ChartToolbar";
import { QuotesPanel } from "./QuotesTab";
import { PanelControls } from "./PanelControls";
import { PresaleStage } from "./PresaleStage";
import { WhyCard } from "./WhyCard";

// 차트·호가: 머리글·메뉴·하단 주문 바는 layout(ListingShell)이 그린다.
// 본문이 넓으면(@page-xl, 본문 880px~) 증권사 화면처럼 한 화면에 다 들어오게: 각 창이 안에서 스크롤.
// 배치는 화면이 아니라 본문 폭 기준이라 오른쪽 사이드 탭을 펼쳐 좁아져도 한 화면에 맞춰 다시 정렬된다.
// 어떤 창을 보일지는 머리글의 '패널 편집'이나 각 창 제목 옆의 ✕·+ 로 고른다 (끈 창의 자리는 남은 창이 나눠 가진다). 차트는 늘 보인다.
export default function ListingPage() {
  const { id } = useParams<{ id: string }>();
  const { listings } = useMarket();
  const [prefs, toggle] = usePanelPrefs();
  const { user } = useAuth();
  // 좁은 본문(폰): 시세·대기 주문은 '자세한 거래 보기'를 눌러야 펼친다 (처음 온 사람에게는 차트와 '왜 이 가치?'가 먼저)
  const [trades, setTrades] = useState(false);
  const beginner = useBeginner();
  const listing = listings.find((l) => l.id === id);
  if (!listing) return null;
  const upcoming = daysToListing(listing) !== undefined;
  // 간단 모드(자세한 창을 하나도 안 켬)에서는 주문 창이 늘 보이고 창 닫기·추가 버튼도 없다.
  // 처음 온 사람이 주문 창 ✕ 한 번에 (배치는 모든 작품에 기억된다) 어느 작품에서도 투자하기를 못 찾았다. 창 편집은 '자세한 거래 보기'부터
  const simple = upcoming || !(prefs.quotes || prefs.book || prefs.orders);
  // 개봉·개막 전에는 거래가 없어 대기 주문·거래 기록·주문 내역 창이 비어 있다 → 자세한 창을 켜 두었어도 숨긴다
  const show = upcoming ? { ...prefs, quotes: false, book: false, orders: false, order: true } : simple ? { ...prefs, order: true } : prefs;
  const folded = trades ? "" : "hidden @page-lg:block"; // 접혔을 때 폰에서만 숨김 (넓은 본문은 늘 보임)

  // 열 구성 (토스증권처럼 열마다 비율을 맞추고, 보이는 창이 없는 열은 뺀다)
  //  A: 차트 / 시세   B: 호가 (/ 주문 내역)   C: 왜 이 가치? / 주문   D: 주문 내역
  //  좁은 본문 : 한 줄로 (차트 · 왜 이 가치? · 시세 · 주문 내역 · 호가, 주문은 하단 주문 바)
  //  @page-lg  : [A(+주문 내역) / B | C(고정)] — 페이지가 스크롤
  //  @page-xl  : [A | B / 주문 내역 | C]       — 한 화면, 열 폭은 비율이라 본문이 좁아지면 같이 줄어든다
  //  @page-2xl : [A | B | C | D]               — 한 화면, 주문 내역이 따로 한 열
  const right = show.order;
  const aWide = show.chart || show.quotes; // xl 부터 A 열에 남는 창 (주문 내역은 B·D 로 옮긴다)
  const aAny = aWide || show.orders; // 좁을 때·lg 에서는 주문 내역도 A 아래 묶음에
  const bXl = show.book || show.orders; // xl 에서 B 열 (호가 아래에 주문 내역)
  const belowLg = show.quotes || show.orders; // lg 에서 차트 아래 묶음에 남는 창
  const cols = (list: [boolean, string][]) =>
    list
      .filter(([on]) => on)
      .map(([, w]) => w)
      .join(" ") || "minmax(0,1fr)";
  const vars = {
    "--cols-lg": right ? "minmax(0,1fr) 320px" : "minmax(0,1fr)",
    // 호가·주문 열은 최소 폭만 지키고 비율로 줄어든다 (본문 1224px 에서 예전 340px·310px 과 같은 폭)
    "--cols-xl": cols([
      // 차트 열은 440px 아래로 줄이지 않는다 (사이드 탭을 펼치고 자세한 거래를 켜면 400px 까지 줄어 그림이 납작했다)
      [aWide, bXl || right ? "minmax(440px,1fr)" : "minmax(0,1fr)"],
      [bXl, aWide ? "minmax(210px,0.72fr)" : "minmax(0,1.2fr)"],
      [right, aWide ? "minmax(260px,0.66fr)" : "minmax(0,1fr)"],
    ]),
    "--cols-2xl": cols([
      [aWide, "minmax(0,1.5fr)"],
      [show.book, "minmax(0,1.2fr)"],
      [right, "minmax(0,1.05fr)"],
      [show.orders, "minmax(0,1fr)"],
    ]),
  } as React.CSSProperties;

  return (
    <div
      style={vars}
      className="mt-3 grid gap-4 @page-lg:grid-cols-[var(--cols-lg)] @page-xl:min-h-0 @page-xl:flex-1 @page-xl:grid-cols-[var(--cols-xl)] @page-xl:grid-rows-[minmax(0,1fr)] @page-xl:gap-3 @page-2xl:grid-cols-[var(--cols-2xl)]"
    >
      {/* A: 차트 / 시세 (좁을 때·lg 에서는 주문 내역·보유 주식도 여기) */}
      {aAny && (
        <div
          className={`flex min-w-0 flex-col gap-4 @page-lg:col-start-1 @page-lg:row-start-1 @page-xl:col-auto @page-xl:row-auto @page-xl:min-h-0 @page-xl:gap-3 ${
            aWide ? "" : "@page-xl:hidden"
          } ${show.chart || belowLg ? "" : "@page-lg:hidden"}`}
        >
          {/* 차트 1.3 : 시세 1 — 시세 창은 제목·탭·칸 이름만 170px 라 그보다 차트 쪽으로 기울면 낮은 창에서 내용 줄이 안 보인다 */}
          {show.chart && (
            <div className="min-w-0 @page-xl:min-h-0 @page-xl:flex-[1.3_1_0%]">
              {/* 개봉·개막 전: 거래가 없어 차트가 점 하나뿐 → 사전 예매 무대 */}
              {upcoming ? <PresaleStage listing={listing} /> : <ChartCard listing={listing} tools={!simple} />}
            </div>
          )}
          {/* 주문 열이 있는 넓은 화면에서는 주문 창 위에 (아래 C), 폰에서는 차트 아래 */}
          <div className={right ? "@page-lg:hidden" : ""}>
            <WhyCard listing={listing} />
          </div>
          {upcoming || beginner ? null : !show.quotes && !show.book && !show.orders ? (
            // 자세한 창을 모두 끈 상태(처음 기본값): 폰에서 한 번에 켠다 (넓은 본문은 메뉴 줄의 ShowDetails)
            <button
              type="button"
              onClick={() => {
                toggle("quotes", true);
                toggle("book", true);
                toggle("orders", true);
                toggle("order", true);
                setTrades(true);
              }}
              className="flex min-h-11 items-center justify-center gap-1 rounded-xl bg-foreground/[0.04] text-sm font-medium hover:bg-foreground/[0.07] @page-lg:hidden"
            >
              자세한 거래 보기 (대기 주문·거래 기록·주문 내역)
              <ChevronDown className="h-4 w-4" />
            </button>
          ) : (show.quotes || show.book) && (
            <button
              type="button"
              onClick={() => setTrades((v) => !v)}
              aria-expanded={trades}
              className="flex min-h-11 items-center justify-center gap-1 rounded-xl bg-foreground/[0.04] text-sm font-medium hover:bg-foreground/[0.07] @page-lg:hidden"
            >
              {trades ? "자세한 거래 접기" : "자세한 거래 보기 (거래 기록·대기 주문)"}
              <ChevronDown className={`h-4 w-4 transition-transform ${trades ? "rotate-180" : ""}`} />
            </button>
          )}
          {(show.quotes || show.orders) && (
            <div
              className={`grid min-w-0 items-start gap-4 @page-md:grid-cols-[repeat(auto-fit,minmax(260px,1fr))] @page-xl:min-h-0 @page-xl:flex-[1_1_0%] @page-xl:grid-cols-1 @page-xl:grid-rows-[minmax(0,1fr)] @page-xl:items-stretch @page-xl:gap-3 ${
                belowLg ? "" : "@page-lg:hidden"
              } ${show.quotes ? "" : "@page-xl:hidden"}`}
            >
              {show.quotes && (
                <div className={`min-w-0 @page-xl:flex @page-xl:min-h-0 @page-xl:flex-col ${folded}`}>
                  <QuotesPanel listing={listing} controls={<PanelControls panel="quotes" />} />
                </div>
              )}
              {show.orders && (
                // 로그인 전에는 '로그인하면 볼 수 있어요'뿐인 빈 창이라 폰에서는 숨긴다
                <div className={`min-w-0 @page-xl:hidden ${user ? "" : "hidden @page-lg:block"}`}>
                  <OrdersPanel id={id} controls={<PanelControls panel="orders" />} />
                </div>
              )}
            </div>
          )}
        </div>
      )}
      {/* B: 호가 (xl 에서는 아래에 주문 내역) */}
      {bXl && (
        <div
          className={`flex min-w-0 flex-col gap-4 @page-lg:col-start-1 @page-lg:row-start-2 @page-xl:col-auto @page-xl:row-auto @page-xl:min-h-0 @page-xl:gap-3 ${
            show.book ? "" : "hidden @page-xl:flex @page-2xl:hidden"
          }`}
        >
          {show.book && (
            <div className={`min-w-0 @page-xl:min-h-0 @page-xl:flex-[1.7_1_0%] ${folded}`}>
              <OrderBook listing={listing} controls={<PanelControls panel="book" />} />
            </div>
          )}
          {show.orders && (
            <div className="hidden min-w-0 @page-xl:flex @page-xl:min-h-0 @page-xl:flex-[1_1_0%] @page-xl:flex-col @page-2xl:hidden">
              <OrdersPanel id={id} controls={<PanelControls panel="orders" />} />
            </div>
          )}
        </div>
      )}
      {/* C: 왜 이 가치? + 주문 — 주문은 늘 제 높이 그대로 다 보이고, 모자라면 왜 이 가치?가 먼저 줄어 안에서 스크롤한다
          (로그인하면 주문 창에 슬라이더·투자 가능 줄, 보유 중이면 손익 줄이 붙어 주문 창이 스크롤됐다). 왜 이 가치?는 제목·오늘 등락 줄까지는 남긴다 (700px 이하는 제목 줄까지) */}
      {right && (
        <div className="hidden min-w-0 [scrollbar-width:thin] @page-lg:sticky @page-lg:top-20 @page-lg:col-start-2 @page-lg:row-span-2 @page-lg:row-start-1 @page-lg:flex @page-lg:max-h-[calc(100dvh-6rem)] @page-lg:flex-col @page-lg:gap-4 @page-lg:self-start @page-lg:overflow-y-auto @page-xl:static @page-xl:col-auto @page-xl:row-auto @page-xl:max-h-none @page-xl:min-h-0 @page-xl:gap-3 @page-xl:self-stretch @page-xl:overflow-visible">
          {/* 왜 이 가치?: 주문하기 위에 펼친 채로 (주문 전에 무엇을 보고 사는지 먼저). 옆 열에서는 짧게 그려 둘 다 스크롤 없이 보이게 */}
          {/* 본문 1180px 부터는 작품 머리글(WhyHead)에 있어 여기서는 뺀다 — 오른쪽 열은 주문하기만 */}
          <div className="shrink-0 @min-[1180px]:hidden @page-xl:min-h-[104px] @page-xl:shrink-[1000] @page-xl:[@media(max-height:700px)]:min-h-12 @page-xl:overflow-y-auto @page-xl:rounded-2xl @page-xl:[scrollbar-width:thin]">
            <WhyCard listing={listing} side />
          </div>
          {show.order && (
            // 그래도 모자라면(아주 낮은 화면) 주문 창이 안에서 스크롤 — 주문 버튼은 아래에 붙어 있다
            <div className="@page-xl:min-h-0 @page-xl:overflow-y-auto @page-xl:rounded-2xl @page-xl:[scrollbar-width:thin]">
              <OrderPanel id={id} controls={simple ? undefined : <PanelControls panel="order" align="right" className="rounded-lg bg-background" />} />
            </div>
          )}
          {/* 주문하기만 남는 넓은 본문(1180px~)에 높이도 넉넉하면(860px~): 아래 빈자리를 이 작품 내 보유·주문으로 채운다.
              로그인 전에는 빈 안내뿐이라 숨기고, 자세한 거래(주문 내역 창)를 켰으면 그 창이 따로 있어 겹치지 않게 뺀다 */}
          {user && !upcoming && !show.orders && (
            <div className="hidden min-h-0 flex-1 flex-col @min-[1180px]:[@media(min-height:860px)]:flex">
              <MyWorkPanel id={id} />
            </div>
          )}
        </div>
      )}
      {/* D: 주문 내역 (2xl 에서만 따로 한 열) */}
      {show.orders && (
        <div className="hidden min-w-0 @page-2xl:flex @page-2xl:min-h-0 @page-2xl:flex-col">
          <OrdersPanel id={id} controls={<PanelControls panel="orders" />} />
        </div>
      )}
    </div>
  );
}

// 차트 한 칸의 길이를 말로: 툴바 이름(일·주·월·년)을 그대로 쓰면 "한 칸이 일이에요"처럼 어색했다
const CELL_WORD: Record<string, string> = { 일: "하루", 주: "일주일", 월: "한 달", 년: "1년" };
const cellLabel = (i: Parameters<typeof intervalLabel>[0]) => CELL_WORD[intervalLabel(i)] ?? intervalLabel(i);
// 받침이 있으면 '이에요', 없으면 '예요' (하루예요 · 한 달이에요)
const josaIeyo = (w: string) => ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? "이에요" : "예요");

function ChartCard({ listing, tools }: { listing: Listing; tools: boolean }) {
  const { lives } = useMarket();
  const beginner = useBeginner();
  const live = lives[listing.id];
  // 처음에는 일봉: 1분봉은 모의 시세의 잔 흔들림이 커 보여 처음 온 사람이 놀라기 쉽다
  const [interval, setChartInterval] = useState<Interval>("day");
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

  // 크게 보기는 같은 카드를 화면 전체로 띄운다 (기간·봉·지표·확대 상태가 그대로 이어진다)
  return (
    <>
      {expanded && <div aria-hidden className="fixed inset-0 z-40 bg-background/80 backdrop-blur-sm" onClick={() => setExpanded(false)} />}
      <section
        aria-label={expanded ? "차트 크게 보기" : undefined}
        aria-modal={expanded || undefined}
        role={expanded ? "dialog" : undefined}
        className={`group/panel flex flex-col rounded-2xl border border-foreground/10 bg-background p-4 ${
          expanded ? "fixed inset-2 z-50 shadow-2xl sm:inset-6" : "@page-xl:h-full"
        }`}
      >
        <h2 className="sr-only">가치 차트</h2>
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <ChartToolbar
              interval={interval}
              onInterval={setChartInterval}
              kind={kind}
              onKind={(k) => setPrefs({ kind: k })}
              indicators={indicators}
              onIndicators={(patch) => setPrefs({ indicators: { ...indicators, ...patch } })}
              simple={!expanded}
              basic={beginner && !expanded}
            />
          </div>
          {/* 창 추가는 넓은 본문에서만 (폰은 '자세한 거래 보기'), 간단 모드에서는 빼 둔다 */}
          {!expanded && tools && (
            <span className="hidden @page-lg:contents">
              <PanelControls panel="chart" align="right" />
            </span>
          )}
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-label={expanded ? "크게 보기 닫기" : "차트 크게 보기"}
            title={expanded ? "닫기 (Esc)" : "차트 크게 보기"}
            className="hit-44 shrink-0 rounded-lg border border-foreground/10 p-2 text-muted hover:bg-foreground/[0.06] hover:text-foreground"
          >
            {expanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
        </div>
        {/* 지표 범례는 크게 보기에서만 — 평소에는 차트 위 정보 줄이 같은 색으로 값을 보여 주니 세로 공간을 차트에 준다 */}
        {expanded && (indicators.ma || indicators.bb || indicators.st) && (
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
                슈퍼트렌드 {SUPERTREND.period}·{SUPERTREND.multiplier} (▲투자 ▼회수 신호)
              </span>
            )}
          </div>
        )}
        {/* 좁은 화면은 고정 높이, 넓은 화면은 남는 높이를 다 채운다 (차트가 정보 줄을 뺀 실제 높이를 재서 그린다) */}
        <div className={`mt-2 ${expanded ? "min-h-0 flex-1" : "h-[334px] @page-xl:h-auto @page-xl:min-h-0 @page-xl:flex-1"}`}>
          <ValueChart
            listing={listing}
            live={live}
            range="live"
            interval={interval}
            kind={kind}
            indicators={indicators}
            height={300}
            fill
            simpleTools={!expanded}
          />
        </div>
        <details className={`group/help mt-1 text-xs text-muted ${expanded ? "" : "@page-xl:hidden"}`}>
          <summary className="hit-44 flex min-h-8 w-fit cursor-pointer list-none items-center gap-1 hover:text-foreground [&::-webkit-details-marker]:hidden">
            <CircleHelp className="h-3.5 w-3.5" aria-hidden />
            차트 보는 법
          </summary>
          <p className="pb-1">
          {minutesOf(interval)
            ? `한 칸이 ${cellLabel(interval)}이고, 최근 이틀치예요. 점선은 어제 마감 가치, 가로선만 있는 칸은 거래가 없던 구간이에요.`
            : `한 칸이 ${cellLabel(interval)}${josaIeyo(cellLabel(interval))}. 마지막 칸은 오늘 실시간 값을 반영해요. 차트 모양과 지표는 다른 작품에서도 그대로 유지돼요.`}
          <br />
          {/* 터치 화면에는 마우스 휠이 없다 */}
          <span className="[@media(pointer:coarse)]:hidden">
            마우스 휠로 확대·축소, 확대한 뒤에는 좌우로 끌어서 이동, 더블클릭하면 원래대로 돌아와요.
          </span>
          <span className="hidden [@media(pointer:coarse)]:inline">
            ＋·－ 버튼으로 확대·축소, 확대한 뒤에는 좌우로 끌어서 이동, ↺ 버튼을 누르면 원래대로 돌아와요.
          </span>
          </p>
        </details>
      </section>
    </>
  );
}
