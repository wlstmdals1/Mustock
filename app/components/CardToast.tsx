"use client";

import Link from "next/link";
import { useMarket } from "@/app/lib/market";
import { CARD_NAME, setsOf, type NewCard } from "@/app/lib/cards";
import { PosterCard } from "./PosterCard";
import { Sheet } from "./Sheet";

const SHOWN = 3;

// 이번 카드로 세트를 완성한 작품 (A석·R석이 같이 모였을 때)
function completedBy(cards: NewCard[], all: ReturnType<typeof useMarket>["cards"]) {
  return setsOf(all).filter((s) => s.complete && cards.some((c) => c.listingId === s.listingId && (c.kind === "normal" || c.kind === "curtain")));
}

// 가운데 창으로 축하할 만한 카드인가: S석 이상이 있거나 세트를 완성했을 때. A석(첫 투자마다 받는 흔한 카드)만이면 작은 알림으로
export function isBigCardNews(cards: NewCard[], all: ReturnType<typeof useMarket>["cards"]): boolean {
  return cards.some((c) => c.kind !== "normal") || completedBy(cards, all).length > 0;
}

// 새 포스터 카드: 체결 티켓 다음에 잠깐 (직접 닫을 때까지). 여러 장이면 3장까지 보여 주고 나머지는 수만
export function CardToast({ cards, onClose }: { cards: NewCard[]; onClose: () => void }) {
  const { listings, cards: all } = useMarket();
  const byId = new Map(listings.map((l) => [l.id, l]));
  const one = cards.length === 1 ? cards[0] : undefined;
  const title = (c: NewCard) => byId.get(c.listingId)?.title ?? c.title ?? "작품";
  // 이번 카드로 세트를 완성한 작품
  const completed = completedBy(cards, all);

  return (
    <Sheet label="새 포스터 카드" onClose={onClose} center>
      <div className="relative overflow-hidden rounded-2xl border border-foreground/10 bg-background p-5 text-center shadow-2xl">
        <span aria-hidden className="pointer-events-none absolute left-1/2 top-4 h-64 w-64 -translate-x-1/2 bg-[radial-gradient(circle,rgb(251_191_36/0.22),transparent_65%)]" />
        <p className="relative text-sm text-muted">새 카드를 받았어요</p>
        <ul className={`relative mx-auto mt-4 flex justify-center gap-2 ${one ? "w-36" : "w-full max-w-xs"}`}>
          {cards.slice(0, SHOWN).map((c, i) => (
            <li key={`${c.listingId}:${c.kind}`} className={`flex-1 ${one ? "-rotate-3" : i % 2 ? "rotate-2" : "-rotate-2"}`}>
              <PosterCard kind={c.kind} card={c} listing={byId.get(c.listingId)} size={one ? "lg" : "sm"} shine="loop" />
            </li>
          ))}
        </ul>
        <h2 className="relative mt-4 text-lg font-bold">
          {one ? `${title(one)} · ${CARD_NAME[one.kind]} 카드` : `포스터 카드 ${cards.length}장`}
        </h2>
        <p className="relative mt-1.5 text-sm leading-relaxed text-muted">
          {completed.length > 0
            ? `세트 완성! '${byId.get(completed[0].listingId)?.title ?? completed[0].cards.normal?.title ?? "이 작품"} 마니아' 배지를 받았어요.`
            : one?.kind === "normal"
              ? `${(byId.get(one.listingId)?.category ?? one.category) === "영화" ? "상영" : "공연"} 종료까지 갖고 있으면 ${CARD_NAME.curtain} 카드도 받아요.`
              : cards.length > SHOWN
                ? `${cards.length - SHOWN}장은 앨범에서 볼 수 있어요.`
                : "카드 앨범에 모아 뒀어요."}
        </p>
        <div className="relative mt-5 grid grid-cols-2 gap-2">
          <Link href="/portfolio/collection#cards" onClick={onClose} className="rounded-xl bg-foreground/[0.06] py-3 font-semibold hover:bg-foreground/[0.1]">
            앨범 보기
          </Link>
          <button type="button" onClick={onClose} className="rounded-xl bg-foreground py-3 font-bold text-background hover:opacity-90">
            좋아요
          </button>
        </div>
      </div>
    </Sheet>
  );
}
