"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Flame } from "lucide-react";
import { useMarket } from "@/app/lib/market";
import { changeRate } from "@/app/lib/explore";
import { compactWon, pct } from "@/app/lib/format";
import { CATEGORY_COLOR } from "@/app/lib/data";
import { changeClass } from "./ChangeBadge";
import { Term } from "./Term";

const SNAPSHOT_MS = 30_000;

type Ranks = Record<string, number>;

// 토스 '실시간 인기 검색어'처럼: 지금 거래가 가장 활발한 작품 TOP 10
// 순위는 최근 거래 열기(heat) 기준, 30초 전 순위와 비교해 ▲▼ / NEW 를 표시한다.
export function TopTraded({ limit = 10 }: { limit?: number }) {
  const { listings, lives } = useMarket();

  const ranked = useMemo(
    () =>
      listings
        .filter((l) => lives[l.id])
        .sort((a, b) => lives[b.id].heat - lives[a.id].heat)
        .slice(0, limit),
    [listings, lives, limit]
  );

  const [prev, setPrev] = useState<Ranks>(() => toRanks(ranked.map((l) => l.id)));
  // 작품 목록이 바뀌면(샘플 → 실제 작품) 그 순위부터 비교한다. 안 그러면 처음 30초 동안 모든 줄이 NEW 로 나온다
  const [seenListings, setSeenListings] = useState(listings);
  if (seenListings !== listings) {
    setSeenListings(listings);
    setPrev(toRanks(ranked.map((l) => l.id)));
  }
  const latest = useRef<string[]>([]);
  useEffect(() => {
    latest.current = ranked.map((l) => l.id);
  }, [ranked]);
  useEffect(() => {
    const t = setInterval(() => setPrev(toRanks(latest.current)), SNAPSHOT_MS);
    return () => clearInterval(t);
  }, []);

  return (
    <section className="rounded-2xl border border-foreground/10 p-5">
      <h2 className="flex items-center gap-1.5 font-bold">
        <Flame className="h-4 w-4 text-red-500" />
        지금 거래 활발한 작품 TOP {limit}
      </h2>
      <p className="mt-0.5 text-xs text-muted">
        최근 20초 거래 기준 · 30초 전 순위와 비교 · 아래 숫자는 오늘 <Term k="volume" />
      </p>

      <ol className="mt-3 flex flex-col">
        {ranked.map((l, i) => {
          const live = lives[l.id];
          const before = prev[l.id];
          return (
            <li key={l.id}>
              <Link
                href={`/listing/${l.id}`}
                className="flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-accent/[0.05]"
              >
                <span className="w-6 shrink-0 whitespace-nowrap text-center font-bold tabular-nums">{i + 1}</span>
                <span className="w-8 text-center text-xs font-medium tabular-nums">
                  <RankMove before={before} now={i + 1} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span
                      role="img"
                      aria-label={l.category}
                      title={l.category}
                      className="h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{ backgroundColor: CATEGORY_COLOR[l.category] }}
                    />
                    <span className="truncate text-sm font-medium">{l.title}</span>
                  </span>
                  <span className="block text-xs text-muted tabular-nums">
                    {compactWon(live.volume)}
                  </span>
                </span>
                <span
                  className={`text-xs font-medium tabular-nums ${changeClass(live.price, live.prevClose)}`}
                >
                  {pct(changeRate(live))}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function toRanks(ids: string[]): Ranks {
  return Object.fromEntries(ids.map((id, i) => [id, i + 1]));
}

function RankMove({ before, now }: { before?: number; now: number }) {
  if (before === undefined) return <span className="text-amber-500">NEW</span>;
  const d = before - now;
  if (d > 0) return <span className="text-up">▲{d}</span>;
  if (d < 0) return <span className="text-down">▼{-d}</span>;
  return <span className="text-muted">–</span>;
}
