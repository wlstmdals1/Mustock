"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useMarket } from "@/app/lib/market";
import { AuthGate } from "@/app/components/AuthGate";
import { FillTicket } from "@/app/components/FillTicket";
import { Rail } from "@/app/components/HomeStories";
import { LevelCard } from "@/app/components/LevelBadge";
import { CardAlbum, EmptySlot, hint } from "@/app/components/CardAlbum";
import { SentWreaths } from "@/app/components/Wreath";
import { PosterCard } from "@/app/components/PosterCard";
import { CARD_KINDS, CARD_NAME } from "@/app/lib/cards";
import { PortfolioTabs } from "@/app/components/PortfolioTabs";
import { TERMS } from "@/app/lib/terms";

const TICKET_MAX = 30; // 내 티켓 줄에 그리는 최대 장수

// 내 계좌 · 수집 탭: 관객 레벨 · 내 티켓 · 포스터 카드 · 팬 배지 · 대표 칭호 (돈과 관련된 것은 자산 탭)
export default function CollectionPage() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      <AuthGate preview={<CollectionPreview />}>
        <Collection />
      </AuthGate>
    </main>
  );
}

// 로그인 전: 이렇게 모은다는 예시 앨범 (자산 탭의 예시 계좌처럼). 지금 거래가 많은 작품 두 편으로 — 하나는 세트 완성, 하나는 모으는 중
function CollectionPreview() {
  const { listings, lives } = useMarket();
  const [done, going] = listings
    .filter((l) => lives[l.id] && l.poster)
    .sort((a, b) => lives[b.id].volume - lives[a.id].volume);
  const card = { at: 0 };
  return (
    <>
      <h1 className="mb-4 text-2xl font-bold tracking-tight">{TERMS.portfolio.label}</h1>
      <PortfolioTabs />
      <p className="-mt-2 max-w-xl text-sm leading-relaxed text-muted">
        투자하면 체결 티켓과 그 작품의 포스터 카드를 모을 수 있어요. 공연·상영 종료까지 갖고 있으면 {CARD_NAME.curtain} 카드, 세트를 완성하면 경험치와 팬 배지를 받아요.
        매일 오늘의 미션과 거래로 레벨을 올리면 칭호도 생겨요. 아래는 예시예요.{" "}
        <Link href="/guide#game" className="underline underline-offset-2 hover:text-foreground">
          받는 법
        </Link>
      </p>
      {done && going && (
        <div className="mt-5 max-w-xl rounded-2xl border border-dashed border-foreground/20 p-4">
          <span className="rounded bg-foreground/[0.08] px-1.5 py-0.5 text-xs font-semibold text-muted">예시 앨범</span>
          <ul className="mt-3 flex flex-col gap-3">
            <li>
              <div className="flex items-center gap-2 text-sm">
                <span className="truncate font-semibold">{done.title}</span>
                <span className="shrink-0 rounded-full bg-green-600/15 px-2 py-0.5 text-xs font-bold text-good">세트 완성</span>
                <span className="ml-auto shrink-0 text-xs tabular-nums text-muted">2 / 4</span>
              </div>
              <div className="mt-2 grid grid-cols-4 gap-1.5">
                {CARD_KINDS.map((k) =>
                  k === "normal" || k === "curtain" ? (
                    <PosterCard key={k} kind={k} card={card} listing={done} caption={false} />
                  ) : (
                    <EmptySlot key={k} kind={k} text={hint(k, done, true)} />
                  )
                )}
              </div>
            </li>
            <li>
              <div className="flex items-center gap-2 text-sm">
                <span className="truncate font-semibold">{going.title}</span>
                <span className="ml-auto shrink-0 text-xs tabular-nums text-muted">1 / 4</span>
              </div>
              <div className="mt-2 grid grid-cols-4 gap-1.5">
                {CARD_KINDS.map((k) =>
                  k === "normal" ? <PosterCard key={k} kind={k} card={card} listing={going} caption={false} /> : <EmptySlot key={k} kind={k} text={hint(k, going, true)} />
                )}
              </div>
            </li>
          </ul>
        </div>
      )}
      <Link href="/login?next=/portfolio/collection" className="mt-5 inline-block rounded-full bg-accent px-6 py-3 font-semibold text-background hover:opacity-90">
        1,000만 원으로 시작하기
      </Link>
    </>
  );
}

function Collection() {
  const { listings, holdings, orders } = useMarket();
  // 내 티켓: 체결된 투자(매수)만, 최신순 (orders 는 이미 최신순).
  // 지금 작품 목록에서 빠진 작품(최종 막으로 정산·상장 폐지)의 티켓은 보여 주지 않는다 — 주문 기록은 그대로 남는다
  const listed = new Set(listings.map((l) => l.id));
  const tickets = orders.filter((o) => o.side === "buy" && o.status === "filled" && o.fillPrice !== undefined && listed.has(o.listingId));
  // 자산 탭 '표 N장' → ?work=작품id 로 그 작품 표만
  // (로그인을 확인한 뒤 브라우저에서만 그려지는 부분이라 주소를 바로 읽는다)
  const [ticketFor, setTicketFor] = useState<string | null>(() =>
    typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("work")
  );
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("work")) document.getElementById("my-tickets")?.scrollIntoView({ block: "start" });
  }, []);
  const shownTickets = ticketFor ? tickets.filter((o) => o.listingId === ticketFor) : tickets;

  return (
    <>
      <h1 className="mb-4 text-2xl font-bold tracking-tight">{TERMS.portfolio.label}</h1>
      <PortfolioTabs />
      <LevelCard />

      {/* 내 티켓: 다 회수한 작품의 표는 꼬리표를 뗀 모습 */}
      <h2 id="my-tickets" className="mb-1 mt-8 flex scroll-mt-24 flex-wrap items-baseline gap-x-2 font-semibold">
        내 티켓
        <span className="text-sm font-normal tabular-nums text-muted">{shownTickets.length}장</span>
        {ticketFor && (
          <span className="text-sm font-normal text-muted">
            · {listings.find((l) => l.id === ticketFor)?.title ?? "이 작품"} 표만{" "}
            <button type="button" onClick={() => setTicketFor(null)} className="hit-44 font-medium text-foreground underline-offset-4 hover:underline">
              전체 보기
            </button>
          </span>
        )}
      </h2>
      {tickets.length === 0 ? (
        <p className="mt-2 rounded-xl border border-dashed border-foreground/15 p-6 text-center text-sm text-muted">
          작품에 투자하면 체결 티켓이 여기에 모여요.
        </p>
      ) : (
        <>
          {/* 표마다 아래 여백(pb-4): 다 회수한 표의 내려앉은 꼬리표가 가로 스크롤 칸에 잘리지 않게 */}
          <Rail key={ticketFor ?? "all"} label="내 티켓" arrowTop="top-[60px]">
            {shownTickets.slice(0, TICKET_MAX).map((o) => (
              <li key={o.id} className="w-80 shrink-0 snap-start pb-4 pt-1">
                <FillTicket order={o} listing={listings.find((l) => l.id === o.listingId)} link kept={holdings[o.listingId] ? "held" : "used"} />
              </li>
            ))}
          </Rail>
          {shownTickets.length > TICKET_MAX && <p className="mt-1 text-xs text-muted">최근 {TICKET_MAX}장만 보여요.</p>}
        </>
      )}

      {/* 포스터 카드 앨범 · 내 수집 (팬 배지 · 대표 칭호) */}
      <CardAlbum />
      <SentWreaths />
    </>
  );
}
