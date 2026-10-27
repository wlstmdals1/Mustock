"use client";

import Link from "next/link";
import { useParams, useRouter, useSelectedLayoutSegment } from "next/navigation";
import { ChevronLeft, Columns2 } from "lucide-react";
import { useMarket } from "@/app/lib/market";
import { CATEGORY_COLOR, type Listing } from "@/app/lib/data";
import { compactWon } from "@/app/lib/format";
import { openLabel } from "@/app/lib/explore";
import { compareHref, loadCompare, saveCompare, withAdded } from "@/app/lib/compare";
import { Term } from "@/app/components/Term";
import { PriceHeadline } from "@/app/components/PriceHeadline";
import { OrderPanel } from "@/app/components/OrderPanel";
import { HoldingsPanel, OrdersPanel } from "@/app/components/MyPanel";
import { OrderBar } from "@/app/components/OrderBar";
import { SECTIONS } from "./sections";
import { PanelEditor } from "./PanelEditor";

// 작품 페이지 공통 틀: 머리글(제목·가격·메뉴) + 본문 + 주문.
// 차트·호가(기본 페이지)는 한 화면에 다 들어오게 높이를 창에 맞추고(창이 아주 낮아도 560px 까지는 창에 맞춘다 — 각 창은 안에서 스크롤),
// 정보 페이지는 오른쪽에 주문 창을 붙인다.
export function ListingShell({ children }: { children: React.ReactNode }) {
  const { id } = useParams<{ id: string }>();
  const segment = useSelectedLayoutSegment();
  const { listings, lives, listingsLoaded } = useMarket();
  const listing = listings.find((l) => l.id === id);
  const live = lives[id];
  const chart = segment === null;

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

  return (
    <main
      className={`mx-auto w-full max-w-[1600px] flex-1 px-4 pb-6 pt-3 sm:px-8 ${
        chart ? "xl:flex xl:h-[max(calc(100dvh-4rem),560px)] xl:flex-none xl:flex-col xl:pb-3" : ""
      }`}
    >
      <ListingHeader listing={listing} volume={live.volume} segment={segment} />

      {chart ? (
        children
      ) : (
        <div className="mt-4 grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0">{children}</div>
          <div className="hidden min-w-0 [scrollbar-width:thin] lg:sticky lg:top-20 lg:flex lg:max-h-[calc(100dvh-6rem)] lg:flex-col lg:gap-4 lg:overflow-y-auto">
            <OrderPanel id={id} />
            <HoldingsPanel id={id} />
            <OrdersPanel id={id} />
          </div>
        </div>
      )}
      <OrderBar id={id} />
    </main>
  );
}

function ListingHeader({ listing, volume, segment }: { listing: Listing; volume: number; segment: string | null }) {
  const router = useRouter();
  const { fundamentals } = useMarket();
  const fund = fundamentals[listing.id];
  const base = `/listing/${listing.id}`;
  const menu = [{ href: base, label: "차트·호가", active: segment === null }].concat(
    SECTIONS.map((s) => ({ href: `${base}/${s.key}`, label: s.label, active: segment === s.key }))
  );

  function addToCompare() {
    const ids = withAdded(loadCompare(), listing.id);
    saveCompare(ids);
    router.push(compareHref(ids));
  }

  return (
    // 한 줄 머리글: [← 제목 · 정보 · 가격 · 거래 규모] [메뉴] [비교 차트에 담기] — 화면이 좁으면 줄바꿈
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/explore"
            aria-label="작품 둘러보기"
            title="작품 둘러보기"
            className="-ml-1.5 rounded-lg p-1 text-muted hover:bg-foreground/[0.06] hover:text-foreground"
          >
            <ChevronLeft className="h-5 w-5" />
          </Link>
          <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: CATEGORY_COLOR[listing.category] }} />
          <h1 className="text-base font-bold tracking-tight">{listing.title}</h1>
          <span className="rounded-full border border-foreground/10 px-2 py-0.5 text-xs text-muted">
            {[listing.ticker, `${listing.info.origin ?? ""} ${listing.category}`.trim(), openLabel(listing)].join(" · ")}
          </span>
          {fund && (
            <span className="rounded-full border border-green-600/40 px-2 py-0.5 text-xs font-medium text-green-600">
              실데이터 {fund.source} #{fund.rank}
            </span>
          )}
        </div>
        <PriceHeadline id={listing.id} />
        <span className="text-sm text-muted">
          <Term k="volume" /> <span className="tabular-nums text-foreground">{compactWon(volume)}원</span>
        </span>
      </div>

      {/* 제목 옆 메뉴: 누르면 각 페이지로 */}
      <nav aria-label="작품 메뉴" className="-mx-1 flex max-w-full gap-1 overflow-x-auto px-1 [scrollbar-width:none]">
        {menu.map((m) => (
          <Link
            key={m.href}
            href={m.href}
            aria-current={m.active ? "page" : undefined}
            className={`shrink-0 whitespace-nowrap rounded-xl px-3 py-1.5 text-sm font-semibold transition-colors ${
              m.active ? "bg-foreground/[0.08] text-foreground" : "text-muted hover:bg-foreground/[0.04] hover:text-foreground"
            }`}
          >
            {m.label}
          </Link>
        ))}
      </nav>

      <div className="ml-auto flex shrink-0 items-center gap-2">
        {/* 창 켜고 끄기는 차트·호가 화면에서만 */}
        {segment === null && <PanelEditor />}
        <button
          type="button"
          onClick={addToCompare}
          className="flex items-center gap-1.5 rounded-full border border-foreground/15 px-3.5 py-1.5 text-sm font-medium hover:bg-accent/[0.06]"
        >
          <Columns2 className="h-4 w-4" />
          비교 차트에 담기
        </button>
      </div>
    </div>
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
