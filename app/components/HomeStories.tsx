"use client";

// 홈 첫머리의 오늘 이야기: 막 오른 작품 · 곧 막 내리는 작품 · 상장 예정 (포스터 줄, 옆으로 넘겨 본다)
// 173편 순위표보다 먼저 "지금 무대에서 무슨 일이 있는지"를 보여 준다. 해당 작품이 없는 줄은 숨긴다

import Link from "next/link";
import { daysToListing, type Listing } from "@/app/lib/data";
import type { Live } from "@/app/lib/market";
import { changeRate, openLabel } from "@/app/lib/explore";
import { pct, won } from "@/app/lib/format";
import { signClass } from "./ChangeBadge";
import { PosterThumb } from "./PosterThumb";

const MAX = 10;
const WEEK = 7;

interface Story {
  id: string;
  title: string;
  note: string;
  items: Listing[];
  meta: (l: Listing) => string;
  ipo?: boolean; // 아직 거래 전: 흥행 등락 대신 예매가
}

function stories(tradable: Listing[]): Story[] {
  const opened = tradable
    .filter((l) => daysToListing(l) === undefined && l.status !== "상영 종료" && (l.info.openDay ?? 1) <= 0 && (l.info.openDay ?? 1) > -WEEK)
    .sort((a, b) => (b.info.openDay ?? 0) - (a.info.openDay ?? 0));
  const closing = tradable
    .filter((l) => l.delistIn !== undefined && l.delistIn <= WEEK)
    .sort((a, b) => (a.delistIn ?? 0) - (b.delistIn ?? 0));
  const upcoming = tradable
    .filter((l) => daysToListing(l) !== undefined)
    .sort((a, b) => (daysToListing(a) ?? 0) - (daysToListing(b) ?? 0));
  const all: Story[] = [
    { id: "opened", title: "막 오른 작품", note: "개봉·개막 7일 이내", items: opened, meta: openLabel },
    { id: "closing", title: "곧 막 내리는 작품", note: "상장 폐지 7일 이내 · 마지막 거래 기회", items: closing, meta: (l) => `상장 폐지 D-${l.delistIn}` },
    { id: "upcoming", title: "개봉·개막 예정", note: "개봉·개막일부터 거래 · 지금은 사전 예매", items: upcoming, meta: (l) => `${l.category === "영화" ? "개봉" : "개막"} D-${daysToListing(l)}`, ipo: true },
  ];
  return all.filter((s) => s.items.length > 0);
}

export function HomeStories({ tradable, lives }: { tradable: Listing[]; lives: Record<string, Live> }) {
  const list = stories(tradable);
  if (list.length === 0) return null;
  return (
    <div className="flex flex-col gap-7">
      {list.map((s) => (
        <section key={s.id} aria-labelledby={`story-${s.id}`}>
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
            <h2 id={`story-${s.id}`} className="text-lg font-bold">
              {s.title}
              <span className="ml-1.5 text-sm font-medium tabular-nums text-muted">{s.items.length}편</span>
            </h2>
            <p className="text-xs text-muted">{s.note}</p>
          </div>
          {/* 폰에서는 화면 끝까지 넘겨 보고 다음 포스터가 살짝 보인다 (더 있다는 표시) */}
          <ul className="-mx-4 mt-3 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:-mx-8 sm:scroll-px-8 sm:px-8">
            {s.items.slice(0, MAX).map((l) => {
              const live = lives[l.id];
              return (
                <li key={l.id} className="snap-start">
                  <Link href={`/listing/${l.id}`} className="group flex w-28 flex-col gap-1 rounded-lg @3xl:w-36">
                    <PosterThumb l={l} size="xl" />
                    <span className="mt-1 truncate text-sm font-semibold group-hover:underline">{l.title}</span>
                    <span className="text-xs text-muted">{s.meta(l)}</span>
                    <span className="text-xs tabular-nums">
                      <span className="font-medium">{won(live.price)}</span>{" "}
                      {s.ipo ? (
                        <span className="text-muted">예매가</span>
                      ) : (
                        <span className={signClass(changeRate(live))}>{pct(changeRate(live))}</span>
                      )}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
