"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CircleHelp, Maximize2, Minimize2 } from "lucide-react";
import { useParams } from "next/navigation";
import { useBeginner, useMarket } from "@/app/lib/market";
import { useAuth } from "@/app/lib/auth-context";
import { daysToListing, type Listing } from "@/app/lib/data";
import { intervalLabel, MA_COLORS, minutesOf, SUPERTREND, type Interval } from "@/app/lib/chart";
import { DEFAULT_CHART_PREFS, useChartPrefs } from "@/app/lib/chart-prefs";
import { OrderPanel } from "@/app/components/OrderPanel";
import { MyWorkPanel } from "@/app/components/MyPanel";
import { ValueChart } from "@/app/components/ValueChart";
import { ChartToolbar } from "@/app/components/ChartToolbar";
import { PresaleStage } from "./PresaleStage";
import { WhyCard } from "./WhyCard";

// 차트·주문: 머리글·메뉴·하단 주문 바는 layout(ListingShell)이 그린다.
//  좁은 본문(폰) : 차트 · 왜 이 가치? · (로그인하면) 내 보유·주문 — 주문은 하단 주문 바
//  @page-lg      : [차트 | 오른쪽 열 320px(고정)] — 페이지가 스크롤
//  @page-xl      : [차트 | 오른쪽 열] 한 화면(본문 880px~), 열 폭은 비율. 본문 1000px 부터 왜 이 가치?는 머리글(WhyHead)로
// 배치는 화면이 아니라 본문 폭 기준이라 오른쪽 사이드 탭을 펼쳐 좁아져도 다시 맞춰진다.
// '자세한 거래 보기'(시세·호가·주문 내역 창과 창 편집)는 뺐다 (12월 1일) — 내 주문은 '내 보유·주문' 칸에서 본다
export default function ListingPage() {
  const { id } = useParams<{ id: string }>();
  const { listings } = useMarket();
  const { user, ready } = useAuth();
  const listing = listings.find((l) => l.id === id);
  if (!listing) return null;
  const upcoming = daysToListing(listing) !== undefined;
  const mine = Boolean(user) && !upcoming; // 로그인 전에는 빈 안내뿐, 개봉·개막 전에는 거래가 없어 내 보유·주문 칸을 뺀다

  return (
    <div className="mt-3 grid gap-4 @page-lg:grid-cols-[minmax(0,1fr)_320px] @page-xl:min-h-0 @page-xl:flex-1 @page-xl:grid-cols-[minmax(440px,1fr)_minmax(260px,0.66fr)] @page-xl:grid-rows-[minmax(0,1fr)] @page-xl:gap-3">
      <div className="flex min-w-0 flex-col gap-4 @page-xl:min-h-0">
        <div className="min-w-0 @page-xl:min-h-0 @page-xl:flex-1">
          {/* 개봉·개막 전: 거래가 없어 차트가 점 하나뿐 → 사전 예매 무대 */}
          {upcoming ? <PresaleStage listing={listing} /> : <ChartCard listing={listing} />}
        </div>
        {/* 폰에서는 차트 아래 (넓은 화면은 오른쪽 열이나 머리글) */}
        <div className="@page-lg:hidden">
          <WhyCard listing={listing} />
        </div>
        {mine && (
          <div className="@page-lg:hidden">
            <MyWorkPanel id={id} />
          </div>
        )}
      </div>
      {/* 오른쪽 열: 왜 이 가치? + 주문 — 주문은 늘 제 높이 그대로 다 보이고, 모자라면 왜 이 가치?가 먼저 줄어 안에서 스크롤한다
          (로그인하면 주문 창에 슬라이더·투자 가능 줄, 보유 중이면 손익 줄이 붙는다). 왜 이 가치?는 제목·오늘 등락 줄까지는 남긴다 (700px 이하는 제목 줄까지) */}
      <div className="hidden min-w-0 [scrollbar-width:thin] @page-lg:sticky @page-lg:top-20 @page-lg:flex @page-lg:max-h-[calc(100dvh-6rem)] @page-lg:flex-col @page-lg:gap-4 @page-lg:self-start @page-lg:overflow-y-auto @page-xl:static @page-xl:max-h-none @page-xl:min-h-0 @page-xl:gap-3 @page-xl:self-stretch @page-xl:overflow-visible">
        {/* 본문 1000px 부터는 작품 머리글(WhyHead)에 있어 여기서는 뺀다 — 오른쪽 열은 주문하기만 */}
        <div className="shrink-0 @min-[960px]:hidden @page-xl:min-h-[104px] @page-xl:shrink-[1000] @page-xl:[@media(max-height:700px)]:min-h-12 @page-xl:overflow-y-auto @page-xl:rounded-2xl @page-xl:[scrollbar-width:thin]">
          <WhyCard listing={listing} side />
        </div>
        {/* 그래도 모자라면(아주 낮은 화면) 주문 창이 안에서 스크롤 — 주문 버튼은 아래에 붙어 있다 */}
        <div className="@page-xl:min-h-0 @page-xl:overflow-y-auto @page-xl:rounded-2xl @page-xl:[scrollbar-width:thin]">
          <OrderPanel id={id} />
        </div>
        {/* 주문하기만 남는 넓은 본문(960px~)에 높이도 넉넉하면(860px~): 아래 빈자리를 이 작품 내 보유·주문으로 채운다 */}
        {mine && (
          <div className="hidden min-h-0 flex-1 flex-col @min-[960px]:[@media(min-height:860px)]:flex">
            <MyWorkPanel id={id} />
          </div>
        )}
        {/* 로그인 전: 같은 빈자리에 모의투자 안심 안내 (투자하기를 누르기 직전, 진짜 돈이 아니라는 걸 여기서 알게) */}
        {ready && !user && !upcoming && (
          <div className="hidden @min-[960px]:[@media(min-height:860px)]:block">
            <GuestNote id={id} />
          </div>
        )}
      </div>
    </div>
  );
}

// 로그인 전 주문 칸 아래: 모의투자라 진짜 돈이 들지 않는다는 것과 시작 방법 (값은 orders.ts·시작 잔고와 같다)
function GuestNote({ id }: { id: string }) {
  return (
    <section aria-label="모의투자 안내" className="rounded-2xl border border-foreground/10 p-4">
      <p className="font-semibold">모의투자예요 · 진짜 돈은 들지 않아요</p>
      <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 text-sm text-muted marker:text-foreground/30">
        <li>로그인하면 가상 투자금 1,000만 원으로 바로 시작해요.</li>
        <li>작품이 흥행할수록 가치가 오르고, 번 돈으로 응원 화환을 보낼 수 있어요.</li>
        <li>산 지 1시간 안에 회수하면 단타비용 0.5%가 붙어요.</li>
      </ul>
      <Link href={`/login?next=${encodeURIComponent(`/listing/${id}`)}`} className="mt-3 flex h-11 items-center justify-center rounded-xl bg-foreground/[0.06] text-sm font-semibold hover:bg-foreground/[0.1]">
        로그인하고 시작하기
      </Link>
    </section>
  );
}

// 차트 한 칸의 길이를 말로: 툴바 이름(일·주·월·년)을 그대로 쓰면 "한 칸이 일이에요"처럼 어색했다
const CELL_WORD: Record<string, string> = { 일: "하루", 주: "일주일", 월: "한 달", 년: "1년" };
const cellLabel = (i: Parameters<typeof intervalLabel>[0]) => CELL_WORD[intervalLabel(i)] ?? intervalLabel(i);
// 받침이 있으면 '이에요', 없으면 '예요' (하루예요 · 한 달이에요)
const josaIeyo = (w: string) => ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? "이에요" : "예요");

function ChartCard({ listing }: { listing: Listing }) {
  const { lives } = useMarket();
  const beginner = useBeginner();
  const live = lives[listing.id];
  // 처음에는 일봉: 1분봉은 모의 시세의 잔 흔들림이 커 보여 처음 온 사람이 놀라기 쉽다
  const [interval, setChartInterval] = useState<Interval>("day");
  const [prefs, setPrefs] = useChartPrefs();
  const [expanded, setExpanded] = useState(false);
  // 처음 온 사람(로그인 전·첫 주문 전)은 차트 모양·지표 메뉴가 숨어 있으니 기본 선 차트로 — 예전에 이 브라우저에서 골라 둔
  // 캔들·이동평균선이 메뉴 없이 그려져 바꿀 길이 없었다. 크게 보기에서는 메뉴가 보여 고른 값을 그대로 쓴다
  const { kind, indicators } = beginner && !expanded ? DEFAULT_CHART_PREFS : prefs;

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
