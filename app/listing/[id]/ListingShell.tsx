"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSelectedLayoutSegment } from "next/navigation";
import { Activity, CalendarClock, Check, ChevronLeft, Columns2, Heart, NotebookPen, Share2, TriangleAlert } from "lucide-react";
import { useBeginner, useMarket, type Live } from "@/app/lib/market";
import { ACTIVE_TRADING, closingIn, daysToListing, listingTitle, runProgress, statusText, type Listing } from "@/app/lib/data";
import { countWatched, kindOf } from "@/app/lib/diary";
import { useAuth } from "@/app/lib/auth-context";
import { openLabel } from "@/app/lib/explore";
import { people } from "@/app/lib/format";
import { daySummary } from "@/app/lib/day-summary";
import { compareHref, loadCompare, saveCompare, withAdded } from "@/app/lib/compare";
import { pushRecent, useWatchlist } from "@/app/lib/lists";
import { useMoney, type Money } from "@/app/lib/currency";
import { Term } from "@/app/components/Term";
import { arrow, changeClass } from "@/app/components/ChangeBadge";
import { OrderPanel } from "@/app/components/OrderPanel";
import { HoldingsPanel, OrdersPanel } from "@/app/components/MyPanel";
import { OrderBar } from "@/app/components/OrderBar";
import { WreathChip } from "@/app/components/Wreath";
import { PosterThumb } from "@/app/components/PosterThumb";
import { TopTraded } from "@/app/components/TopTraded";
import { PriceAlertButton } from "@/app/components/PriceAlertButton";
import { RangeBar } from "@/app/components/RangeBar";
import { SECTIONS } from "./sections";
import { CARD_NAME, cardKey } from "@/app/lib/cards";
import { Rarity } from "@/app/components/PosterCard";
import { PanelEditor, ShowDetails } from "./PanelEditor";

// 작품 페이지 공통 틀: 머리글(제목·가격·메뉴) + 본문 + 주문.
// 차트·호가(기본 페이지)는 한 화면에 다 들어오게 높이를 창에 맞추고(창이 900px 보다 낮으면 900px 로 두고 페이지가 스크롤 — 포스터 머리글이 커져서 그보다 낮으면 시세 창에 한 줄도 안 보였다. 각 창은 안에서 스크롤),
// 정보 페이지는 오른쪽에 주문 창을 붙인다.
// preview: 서버가 찾아 준 작품 이름·줄거리 (layout.tsx). 작품 목록을 받기 전에 보여 줘서 검색 로봇이 읽는 HTML 에도 들어간다
export interface ListingPreview {
  title: string;
  category: string;
  status?: string;
  summary: string;
}

export function ListingShell({ children, preview }: { children: React.ReactNode; preview?: ListingPreview }) {
  const { id } = useParams<{ id: string }>();
  const segment = useSelectedLayoutSegment();
  const { listings, lives, listingsLoaded } = useMarket();
  const listing = listings.find((l) => l.id === id);
  const live = lives[id];
  const chart = segment === null;
  const found = Boolean(listing);

  // 사이드 탭 '최근 본'에 남긴다
  useEffect(() => {
    if (found) pushRecent(id);
  }, [id, found]);

  // 브라우저 탭 제목을 작품 이름으로. 보통은 서버 metadata(layout.tsx)가 정하지만, 서버가 작품 목록을 제때 못 받았을 때를 위해 화면에서도
  // (서버와 같은 모양으로). 떠나면 되돌린다
  // 탭 페이지는 '관객 토론 · 작품 제목' (서버 제목과 같게 — sections.ts sectionTitle)
  const tab = SECTIONS.find((s) => s.key === segment)?.label;
  const title = listing && `${tab ? `${tab} · ` : ""}${listingTitle(listing.title, listing.category)}`;
  useEffect(() => {
    if (!title) return;
    const before = document.title;
    document.title = title;
    return () => {
      document.title = before;
    };
  }, [title]);

  if (!listing || !live) {
    // '없음'은 작품 목록을 다 받았는데 이 작품이 없을 때만. 그 전에는 머리글 자리를 비워 두고 기다린다
    const missing = listingsLoaded && !listing;
    return (
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8" aria-busy={!missing}>
        <BackLink />
        {missing ? (
          // 없는 작품: 이유와 갈 곳, 그리고 지금 거래가 활발한 작품을 바로 고를 수 있게
          <div className="mx-auto mt-10 max-w-md text-center">
            <h1 className="text-xl font-bold">작품을 찾을 수 없어요</h1>
            <p className="mt-2 text-[15px] leading-relaxed text-muted">
              최종 막이 내려 거래가 끝났거나 주소가 바뀌었을 수 있어요. 작품 둘러보기에서 제목·배우·감독으로 찾아보세요.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              <Link href="/explore" className="rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-background hover:opacity-90">
                작품 둘러보기
              </Link>
              <Link href="/stock" className="rounded-full border border-foreground/15 px-5 py-2.5 text-sm font-medium hover:bg-foreground/[0.06]">
                홈으로 가기
              </Link>
            </div>
            <div className="mt-10 text-left">
              <TopTraded limit={5} />
            </div>
          </div>
        ) : preview ? (
          // 서버가 알려 준 작품: 이름·분야·줄거리는 바로, 가격·포스터 자리는 받을 때까지 비워 둔다
          <div className="mt-4 flex gap-4">
            <span className="sr-only">시세를 불러오는 중이에요</span>
            <div aria-hidden className="h-20 w-14 shrink-0 animate-pulse rounded-lg bg-foreground/[0.08] motion-reduce:animate-none" />
            <div className="min-w-0 flex-1 pt-1">
              <p className="text-sm text-muted">{[preview.category, preview.status].filter(Boolean).join(" · ")}</p>
              <h1 className="mt-0.5 text-xl font-bold tracking-tight">{preview.title}</h1>
              <div aria-hidden className="mt-2 h-7 w-40 animate-pulse rounded bg-foreground/[0.08] motion-reduce:animate-none" />
              {preview.summary && <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-muted">{preview.summary}</p>}
            </div>
          </div>
        ) : (
          <div className="mt-4 flex animate-pulse gap-4 motion-reduce:animate-none">
            <span className="sr-only">작품 정보를 불러오는 중이에요</span>
            <div aria-hidden className="h-20 w-14 shrink-0 rounded-lg bg-foreground/[0.08]" />
            <div aria-hidden className="flex flex-1 flex-col gap-2.5 pt-1">
              <div className="h-5 w-40 rounded bg-foreground/[0.08]" />
              <div className="h-7 w-52 rounded bg-foreground/[0.08]" />
              <div className="h-4 w-32 rounded bg-foreground/[0.06]" />
            </div>
          </div>
        )}
      </main>
    );
  }

  return (
    <main
      className={`mx-auto w-full max-w-[1600px] flex-1 px-4 pb-6 pt-3 sm:px-8 ${
        chart ? "@page-xl:flex @page-xl:h-[max(calc(100dvh-4rem),900px)] @page-xl:flex-none @page-xl:flex-col @page-xl:pb-3" : ""
      }`}
    >
      <a href="#order" className="sr-only hidden @page-lg:block focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-accent focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-background">
        {daysToListing(listing) !== undefined ? "사전 예매" : "주문"} 바로가기
      </a>
      <ListingHeader listing={listing} live={live} segment={segment} />

      {chart ? (
        children
      ) : (
        <div className="mt-4 grid items-start gap-4 @page-lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0">{children}</div>
          <div className="hidden min-w-0 [scrollbar-width:thin] @page-lg:sticky @page-lg:top-20 @page-lg:flex @page-lg:max-h-[calc(100dvh-6rem)] @page-lg:flex-col @page-lg:gap-4 @page-lg:overflow-y-auto">
            {/* 창마다 제 높이 그대로 쌓고, 넘치면 이 열이 스크롤한다. 창들은 차트 화면(한 화면 배치)용으로 남은 높이를 나눠 갖게
                되어 있어서, 감싸지 않으면 주문 창이 길 때 보유 주식·주문 내역이 납작하게 눌린다 */}
            <div className="shrink-0">
              <OrderPanel id={id} />
            </div>
            <div className="shrink-0">
              <HoldingsPanel id={id} />
            </div>
            <div className="shrink-0">
              <OrdersPanel id={id} />
            </div>
          </div>
        </div>
      )}
      <OrderBar id={id} />
    </main>
  );
}

// 머리글 (토스증권 배치)
//  1행: [← ● 제목 · 상태]                              [1일·52주 범위 | 거래 규모·체결강도] [비교] [$|원]
//       [가격 · 어제보다 ±차이 (등락률)]
//  2행: [차트·호가 기본 정보 투자 지표 뉴스·공시 관객 토론]                                        [패널 편집]
// 내가 이 작품을 다이어리에 기록했으면 '내 일지 · n회차 관람' (다이어리 → 증권 연결). 내 화면에만 보이고 공개하지 않는다.
// 기록 수만 센다(문서를 읽지 않는다). 다이어리 잠금(간편 인증)이 풀려 있을 때만 — 잠근 일지의 내용이 다른 화면에 새지 않게
function MyDiaryChip({ listing }: { listing: Listing }) {
  const { user, unlocked } = useAuth();
  const uid = user && unlocked ? user.id : undefined;
  const [seen, setSeen] = useState<{ key: string; n: number } | null>(null);
  const key = `${uid}|${listing.title}|${listing.category}`;
  useEffect(() => {
    if (!uid) return;
    let alive = true;
    countWatched(uid, listing.title, listing.category)
      .then((n) => alive && setSeen({ key, n }))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [uid, listing.title, listing.category, key]);
  const n = seen?.key === key ? seen.n : 0;
  if (!n) return null;
  return (
    <Link
      href="/diary/works"
      title="뮤즈다이어리에 남긴 내 관람 기록 (나만 보여요)"
      className="hit-44 flex items-center gap-1 rounded-full border border-[#e0b75a]/40 py-0.5 pl-1.5 pr-2 text-xs font-medium text-[#e0b75a] hover:bg-[#e0b75a]/10"
    >
      <NotebookPen className="h-3.5 w-3.5" aria-hidden />내 일지 · {n}회차 관람
    </Link>
  );
}

function ListingHeader({ listing, live, segment }: { listing: Listing; live: Live; segment: string | null }) {
  const router = useRouter();
  const { fundamentals } = useMarket();
  const m = useMoney();
  const beginner = useBeginner(); // 처음 온 사람에게는 비교·알림·창 편집을 첫 주문 뒤에
  // 좁은 폭에서 메뉴가 옆으로 넘칠 때 지금 탭이 오른쪽에 잘리지 않게 (예: 관객 토론으로 바로 들어오면 '관객'만 보였다)
  const navRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = navRef.current;
    const cur = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !cur) return;
    const over = cur.getBoundingClientRect().right - nav.getBoundingClientRect().right + 32; // 32: 오른쪽 흐림 폭
    if (over > 0) nav.scrollLeft += over;
    nav.toggleAttribute("data-scrolled", nav.scrollLeft > 4);
  }, [segment]);
  const fund = fundamentals[listing.id];
  const dday = daysToListing(listing);
  const base = `/listing/${listing.id}`;
  const menu = [{ href: base, label: "차트·주문", active: segment === null }].concat(
    SECTIONS.map((s) => ({ href: `${base}/${s.key}`, label: s.label, active: segment === s.key }))
  );
  const diff = live.price - live.prevClose;
  const rate = live.prevClose ? (diff / live.prevClose) * 100 : 0;
  const day = daySummary(live.minutes ?? [], live.price, live.prevClose);

  function addToCompare() {
    const ids = withAdded(loadCompare(), listing.id);
    saveCompare(ids);
    router.push(compareHref(ids));
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        {/* ← 버튼은 제목 줄 높이에 맞춰 제목 바로 옆에 두되, 왼쪽 따로 한 칸이라
            제목 첫 글자와 가격 첫 숫자는 같은 세로줄에서 시작한다 */}
        {/* 본문 1000px 부터는 오른쪽 지표·버튼을 첫 줄에 두고, 제목·가격 줄이 남는 폭 안에서 줄바꿈한다 (머리글 전체가 두 줄로 밀리지 않게) */}
        <div className="flex min-w-0 items-start gap-0.5 @min-[1000px]:flex-[1_1_0%]">
          <Link
            href="/explore"
            aria-label="작품 둘러보기"
            title="작품 둘러보기"
            className="hit-44 -mb-1.5 -ml-3 -mr-1.5 -mt-[7px] shrink-0 rounded-lg p-2 text-muted hover:bg-foreground/[0.06] hover:text-foreground"
          >
            <ChevronLeft className="h-5 w-5" />
          </Link>
          {/* 포스터가 머리글의 주인공: 제목·공연 정보·가격 옆 왼쪽 한 칸 (종목이 아니라 작품으로 보이게) */}
          <div className="ml-1.5 mr-4 shrink-0">
            <PosterThumb l={listing} size="hero" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold leading-snug tracking-tight @3xl:text-xl">{listing.title}</h1>
              <ShareButton listing={listing} />
            </div>
            <WorkFacts listing={listing} />
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
              <RunChips listing={listing} />
              {fund && (
                <span
                  title={`${fund.source} 실제 ${fund.source === "KOBIS" ? "박스오피스" : "예매"} ${fund.rank}위 작품이에요. 순위·관객은 하루 한 번 실제 데이터로 바뀌고, 4초마다 움직이는 가치는 그 흐름을 따라가는 모의 가치예요.`}
                  className="rounded-full border border-green-600/40 px-2 py-0.5 text-xs font-medium text-good"
                >
                  {fund.source === "KOBIS" ? "어제 박스오피스" : "최근 7일 예매"} {fund.rank}위 · 실제
                </span>
              )}
              <WreathChip listingId={listing.id} />
              <MyDiaryChip listing={listing} />
              {dday !== undefined ? (
                <span
                  title={`${listing.category === "영화" ? "개봉일" : "개막일"}부터 거래할 수 있어요. 그 전날까지 예매가로 사전 예매할 수 있어요.`}
                  className="flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-bold text-warn"
                >
                  <CalendarClock className="h-3.5 w-3.5" />
                  {listing.category === "영화" ? "개봉" : "개막"} D-{dday}
                </span>
              ) : (
                // 상영·공연 중은 RunChips 가 '개막 n일째·공연 종료 D-n'으로 보여 준다
                !fund &&
                listing.status &&
                listing.status !== "상영 중" && (
                  <span className="rounded-full border border-foreground/15 px-2 py-0.5 text-xs font-medium text-muted">
                    {statusText(listing)}
                  </span>
                )
              )}
              {listing.delistIn !== undefined && (
                // 조건 설명: 마우스·터치(초점)·키보드·화면 읽기 모두 닿게 (title 은 마우스로만 보였다)
                <Term
                  bare
                  align="left"
                  note={
                    <span className="text-muted">
                      {listing.category !== "영화"
                        ? "막을 내린 공연은 최고 예매 순위에 따라 1~3위 12주, 4~10위 8주, 그 아래 4주 동안 거래된 뒤 최종 막이 내려요. 실거래가 활발하면 최종 막 없이 계속 거래돼요."
                        : listing.status === "상영 종료"
                          ? "박스오피스 10위 밖으로 밀려나 관객 수 기준에 못 미치면 최종 막이 내려요. 다시 10위 안에 들거나 실거래가 활발하면 최종 막 없이 계속 거래돼요."
                          : "개봉 첫 주 안에 박스오피스 10위에 들지 못하면 최종 막이 내려요."}
                    </span>
                  }
                >
                  <span className="flex items-center gap-1 rounded-full bg-red-600/10 px-2 py-0.5 text-xs font-bold text-danger">
                    <TriangleAlert className="h-3.5 w-3.5" aria-hidden />
                    {listing.category === "영화" ? "흥행 부진 시 " : ""}최종 막 D-{listing.delistIn}
                  </span>
                </Term>
              )}
              {listing.tradeActive && (
                <Term
                  bare
                  align="left"
                  note={
                    <span className="text-muted">
                      최근 {ACTIVE_TRADING.days}일 동안 회원 {listing.tradeActive.traders}명이 {listing.tradeActive.trades}번 거래해서 최종 막 없이 계속 거래돼요. 거래가 줄면 원래 기준대로 최종 막이 내릴 수 있어요.
                    </span>
                  }
                >
                  <span className="flex items-center gap-1 rounded-full bg-green-600/10 px-2 py-0.5 text-xs font-bold text-good">
                    <Activity className="h-3.5 w-3.5" aria-hidden />
                    실거래 활발 · 계속 거래
                  </span>
                </Term>
              )}
            </div>
            <RunBar listing={listing} />
            <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="text-2xl font-bold tabular-nums tracking-tight">{m.amount(live.price)}</span>
              {dday !== undefined ? (
                <span className="text-sm text-muted">· 예매가</span>
              ) : (
                <>
                  {/* '어제보다'와 등락은 한 덩어리로 줄을 바꾼다 (폰에서 '· 어제보다'만 혼자 남지 않게) */}
                  <span className="whitespace-nowrap text-sm">
                    <span className="text-muted">· 어제보다 </span>
                    <span className={`font-medium tabular-nums ${changeClass(live.price, live.prevClose)}`}>
                      {/* 다른 화면과 같은 등락 표기: 화살표 + 부호 (색만으로 구분하지 않게) */}
                      {arrow(live.price, live.prevClose)} {m.signed(diff)} ({rate > 0 ? "+" : ""}
                      {rate.toFixed(2)}%)
                    </span>
                  </span>
                  {/* 오른쪽 지표 묶음이 숨는 중간 폭(본문 860~1000px)에서만 가격 줄에. 폰에서는 차트 아래 '왜 이 가치?' 카드가 보여 준다 */}
                  <span className="hidden text-sm text-muted @page-lg:@max-[1000px]:contents">
                    <span className="flex items-baseline gap-x-1.5 whitespace-nowrap">
                      · <Term k="volume" align="left" />
                      <span className="font-medium tabular-nums text-foreground">{m.compact(live.volume)}</span>
                    </span>
                  </span>
                </>
              )}
            </div>
            {/* 오늘 흐름 한 줄: 차트를 읽지 않아도 언제 오르고 내렸는지 */}
            {/* '오전 최저 +1.4%'·'→ 저녁 최고 +4.8%'는 각각 한 덩어리로 (숫자만 다음 줄로 떨어지지 않게) */}
            {dday === undefined && day && (
              <p className="mt-1 text-sm text-muted">
                {day.text.split(" → ").map((part, i) => (
                  <span key={i} className="whitespace-nowrap">
                    {i > 0 && " → "}
                    {part}
                    {" "}
                  </span>
                ))}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <HeaderStats listing={listing} live={live} m={m} />
          <div className="flex items-center gap-2">
            {!beginner && (
            <button
              type="button"
              onClick={addToCompare}
              aria-label="비교 차트에 담기"
              title="비교 차트에 담기"
              className="hit-44 flex h-9 items-center justify-center gap-1.5 rounded-xl bg-foreground/[0.06] px-3 text-muted hover:bg-foreground/[0.1] hover:text-foreground @min-[1000px]:w-9 @min-[1000px]:px-0"
            >
              <Columns2 className="h-4 w-4" />
              <span className="text-xs font-medium @min-[1000px]:hidden">비교</span>
            </button>
            )}
            <WatchButton listing={listing} />
            {dday === undefined && !beginner && <PriceAlertButton id={listing.id} />}
            {/* 뮤즈다이어리로: 이 작품 이름·분야를 채운 기록하기 시트가 열린다 (개봉·개막 전 작품은 아직 볼 수 없어 숨긴다).
                작품 코드(KOPIS·KOBIS)가 있으면 같이 넘겨 출연진 목록을 받아 온다 → 그날 캐스트를 누르기만, 아직 못 본 캐스트도 */}
            {dday === undefined && (
              <Link
                href={`/diary?record=${encodeURIComponent(listing.title)}&kind=${kindOf(listing.category)}&category=${encodeURIComponent(listing.category)}${listing.code ? `&code=${encodeURIComponent(listing.code)}` : ""}`}
                aria-label="뮤즈다이어리 관람 일지에 기록하기"
                title="관람 일지에 기록하기"
                className="hit-44 flex h-9 items-center justify-center gap-1.5 rounded-xl bg-foreground/[0.06] px-3 text-muted hover:bg-foreground/[0.1] hover:text-foreground"
              >
                <NotebookPen className="h-4 w-4" aria-hidden />
                <span className="text-xs font-medium">일지에 기록</span>
              </Link>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2">
        {/* 메뉴: 누르면 각 페이지로 */}
        {/* 좁은 본문에서는 메뉴가 옆으로 넘친다: 오른쪽 끝을 흐리게 해서 더 있다는 걸 보여 준다 (다 들어오는 폭에서는 흐림 없음) */}
        <nav
          ref={navRef}
          aria-label="작품 메뉴"
          onScroll={(e) => e.currentTarget.toggleAttribute("data-scrolled", e.currentTarget.scrollLeft > 4)}
          className="-mx-1 flex min-w-0 gap-1 overflow-x-auto px-1 [mask-image:linear-gradient(to_right,#000_calc(100%-2rem),transparent)] [scrollbar-width:none] data-scrolled:[mask-image:linear-gradient(to_right,transparent,#000_2rem,#000_calc(100%-2rem),transparent)] @min-[34rem]:[mask-image:none]"
        >
          {menu.map((x) => (
            <Link
              key={x.href}
              href={x.href}
              aria-current={x.active ? "page" : undefined}
              className={`flex shrink-0 items-center whitespace-nowrap rounded-xl px-3 py-1.5 text-sm font-semibold transition-colors pointer-coarse:min-h-11 ${
                x.active ? "bg-foreground/[0.08] text-foreground" : "text-muted hover:bg-foreground/[0.04] hover:text-foreground"
              }`}
            >
              {x.label}
            </Link>
          ))}
        </nav>
        {/* 창 켜고 끄기는 차트·호가 화면에서만 */}
        {segment === null && !beginner && (
          <div className="flex shrink-0 items-center gap-2">
            {dday === undefined && <ShowDetails />}
            {/* 폰에서는 아래 창을 '자세한 거래 보기'로 한 번에 켠다 → 패널 편집은 넓은 본문에서만 (차트 위 버튼을 줄이려고) */}
            <span className="hidden @page-lg:contents">
              <PanelEditor />
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

// 작품 정보: 어디서·누가 (공연: 분야·공연장, 영화: 국내/해외·감독) + 출연 앞 3명. 전부는 '기본 정보'에
function WorkFacts({ listing }: { listing: Listing }) {
  const i = listing.info;
  const where =
    listing.category === "영화"
      ? [i.origin && `${i.origin} 영화`, i.director].filter(Boolean).join(" · ")
      : [listing.category, i.venue].filter(Boolean).join(" · ");
  const cast = i.cast.slice(0, 3).join(" · ") + (i.cast.length > 3 ? " 외" : "");
  return (
    <div className="mt-0.5 text-sm text-muted">
      {where && <p className="truncate">{where}</p>}
      {cast && <p className="truncate">{cast}</p>}
    </div>
  );
}

// 지금 무대에 올라 있는 작품의 시간: 공연 종료까지(공연 기간이 있을 때 — 거래가 끝나는 '최종 막'과 다른 날) · 개봉·개막 며칠째 · 영화 누적 관객
function RunChips({ listing }: { listing: Listing }) {
  if (listing.status !== "상영 중") return null;
  if (listing.category !== "영화" && runProgress(listing)) return null; // 공연 기간을 알면 아래 기간 막대가 '공연 n일째·공연 종료 D-n'을 보여 준다
  const left = listing.category === "영화" ? undefined : closingIn(listing);
  const chip = "rounded-full border border-foreground/15 px-2 py-0.5 text-xs font-medium text-muted";
  return (
    <>
      {left !== undefined && left >= 0 ? (
        <span
          title={`공연 기간 ${listing.info.period}`}
          className={left <= 14 ? "rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-bold text-warn" : chip}
        >
          {left === 0 ? "오늘 마지막 공연" : `공연 종료 D-${left}`}
        </span>
      ) : (
        listing.info.openDay !== undefined && <span className={chip}>{openLabel(listing)}</span>
      )}
      {listing.category === "영화" && listing.info.audience ? (
        <span className={chip}>누적 관객 {people(listing.info.audience)}</span>
      ) : null}
    </>
  );
}

// 공연 기간 막대: 개막부터 공연 종료까지 오늘이 어디쯤인지 (공연 n일째 · 공연 종료 D-n). 영화는 끝나는 날이 없어 칩('개봉 n일째')만
const md = (day: number) => {
  const t = new Date(day * 86400000);
  return `${t.getUTCMonth() + 1}/${t.getUTCDate()}`;
};
function RunBar({ listing }: { listing: Listing }) {
  const { holdings, cards } = useMarket();
  if (listing.status !== "상영 중" || listing.category === "영화") return null;
  const r = runProgress(listing);
  if (!r) return null;
  const near = r.left <= 14; // 공연 종료가 2주 안이면 끝을 노랗게 (예전 칩과 같은 기준)
  const pct = Math.round(r.ratio * 100);
  return (
    <div className="mt-2 w-full max-w-72 text-xs" title={`공연 기간 ${listing.info.period} (개막 ${md(r.start)})`}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-semibold tabular-nums">공연 {r.day}일째</span>
        <span className={`tabular-nums ${near ? "font-bold text-warn" : "text-muted"}`}>
          {r.left <= 0 ? "오늘 마지막 공연" : `공연 종료 ${md(r.end)} · D-${r.left}`}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label="공연 기간 중 지난 날"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-valuetext={r.left <= 0 ? `공연 ${r.day}일째, 오늘 마지막 공연` : `공연 ${r.day}일째, 공연 종료까지 ${r.left}일`}
        className="relative mt-1.5 h-1 rounded-full bg-foreground/[0.12]"
      >
        <span className={`absolute inset-y-0 left-0 rounded-full bg-gradient-to-r ${near ? "from-amber-700 to-amber-400" : "from-red-900 to-red-500"}`} style={{ width: `${pct}%` }} />
        <span aria-hidden className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-foreground" style={{ left: `${pct}%` }} />
      </div>
      {r.left <= 7 && !cards[cardKey(listing.id, "curtain")] && (
        <p className="mt-1.5 flex flex-wrap items-center gap-x-1 text-warn">
          {holdings[listing.id] ? "공연 종료까지 갖고 있으면" : r.left <= 0 ? "오늘 투자해 공연 종료까지 갖고 있으면" : "지금 투자해 공연 종료까지 갖고 있으면"}
          <Link href="/guide#game" className="inline-flex items-center gap-1 font-semibold underline underline-offset-2">
            {CARD_NAME.curtain} 카드
            <Rarity kind="curtain" size="h-3 w-3" />
          </Link>
        </p>
      )}
    </div>
  );
}

// 머리글 오른쪽 요약: 1일 범위 · 거래 규모 (넓은 화면에서만). 객석 반응은 '왜 이 가치?' 카드, 긴 기간 최고·최저는 투자 지표에
function HeaderStats({ listing, live, m }: { listing: Listing; live: Live; m: Money }) {
  // 1일 범위는 오늘 0시부터 (history 는 최근 90틱 ≈ 6분뿐이라 분봉이 없을 때만)
  const day = daySummary(live.minutes ?? [], live.price, live.prevClose);
  const dayLo = day?.low ?? Math.min(live.price, ...live.history);
  const dayHi = day?.high ?? Math.max(live.price, ...live.history);
  if (daysToListing(listing) !== undefined) return null; // 상장 전에는 범위·거래 규모가 없다

  return (
    // 본문 1000px 부터 오른쪽에 (그보다 좁으면 거래 규모는 가격 줄에)
    <div className="hidden items-center gap-x-4 text-xs @min-[1000px]:flex">
      {/* 범위 막대는 본문이 좁으면(사이드 탭을 펼쳤을 때 등) 짧게 — 머리글이 한 줄에 들어오게 */}
      <div className="grid grid-cols-[auto_auto_40px_auto] items-center gap-x-2 gap-y-1 tabular-nums @min-[1240px]:grid-cols-[auto_auto_64px_auto]">
        <span className="text-muted">오늘 범위</span>
        <span className="text-right">{m.amount(dayLo)}</span>
        <RangeBar lo={dayLo} hi={dayHi} value={live.price} />
        <span>{m.amount(dayHi)}</span>
      </div>
      <span aria-hidden className="h-8 w-px bg-foreground/10" />
      <div className="grid grid-cols-[auto_auto] gap-x-3 gap-y-1 tabular-nums">
        <span className="text-muted">
          <Term k="volume" />
        </span>
        <span className="text-right">{m.compact(live.volume)}</span>
      </div>
    </div>
  );
}

// ♡ 관심 작품 담기·빼기 (홈 대시보드·사이드 탭과 같은 목록)
function WatchButton({ listing }: { listing: Listing }) {
  const [ids, setPicked] = useWatchlist();
  const on = ids.includes(listing.id);
  return (
    <button
      type="button"
      onClick={() => setPicked(on ? ids.filter((x) => x !== listing.id) : [...ids, listing.id])}
      aria-pressed={on}
      aria-label={on ? "관심 작품에서 빼기" : "관심 작품에 담기"}
      title={on ? "관심 작품에서 빼기" : "관심 작품에 담기"}
      className={`hit-44 flex h-9 items-center justify-center gap-1.5 rounded-xl bg-foreground/[0.06] px-3 hover:bg-foreground/[0.1] @min-[1000px]:w-9 @min-[1000px]:px-0 ${
        on ? "text-red-500" : "text-muted hover:text-foreground"
      }`}
    >
      <Heart className={`h-4 w-4 ${on ? "fill-current" : ""}`} />
      <span className="text-xs font-medium @min-[1000px]:hidden">관심</span>
    </button>
  );
}

// 작품 링크 공유: 폰은 공유 창(카카오톡 등), 공유 창이 없으면 링크 복사. 미리보기 그림은 포스터 (layout.tsx openGraph)
function ShareButton({ listing }: { listing: Listing }) {
  const [copied, setCopied] = useState<"ok" | "fail" | null>(null);
  async function share() {
    const url = `${window.location.origin}/listing/${listing.id}`;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: listing.title, text: `${listing.title} · 뮤즈증권`, url });
      } catch {
        // 공유 창을 닫은 경우
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied("ok");
    } catch {
      setCopied("fail");
    }
    setTimeout(() => setCopied(null), 2500);
  }
  const status = copied === "ok" ? "링크를 복사했어요" : copied === "fail" ? "링크를 복사하지 못했어요. 주소창의 주소를 복사해 주세요." : "";
  return (
    <button
      type="button"
      onClick={share}
      aria-label="작품 링크 공유"
      title={status || "작품 링크 공유"}
      className="hit-44 -my-1 shrink-0 rounded-lg p-1.5 text-muted hover:bg-foreground/[0.06] hover:text-foreground"
    >
      {copied === "ok" ? <Check className="h-4 w-4 text-good" aria-hidden /> : <Share2 className="h-4 w-4" aria-hidden />}
      <span role="status" className="sr-only">
        {status}
      </span>
    </button>
  );
}

function BackLink() {
  return (
    <Link href="/explore" className="inline-flex items-center self-start text-sm text-muted hover:text-foreground">
      <ChevronLeft className="h-4 w-4" />
      작품 둘러보기
    </Link>
  );
}
