"use client";

import { useState } from "react";
import { Star, StarHalf } from "lucide-react";
import { stars, type DiaryEntry } from "@/app/lib/diary-stats";
import { CATEGORY_COLOR } from "@/app/lib/data";

// 관람 일지 화면 조각: 날짜 글자, 기록 한 줄, 별점 표시, 포스터 썸네일

export function Stars({ rating, className = "mt-1" }: { rating: number; className?: string }) {
  const s = stars(rating);
  return (
    <span role="img" aria-label={s.label} className={`flex items-center gap-0.5 text-warn ${className}`}>
      {Array.from({ length: 5 }, (_, i) =>
        i < s.full ? (
          <Star key={i} className="h-3.5 w-3.5 fill-current" aria-hidden />
        ) : i === s.full && s.half ? (
          <StarHalf key={i} className="h-3.5 w-3.5 fill-current" aria-hidden />
        ) : (
          <Star key={i} className="h-3.5 w-3.5 text-foreground/20" aria-hidden />
        )
      )}
    </span>
  );
}

// 포스터 (없거나 안 열리면 분야 색 바탕에 첫 글자)
export function Poster({ e, size = "md" }: { e: Pick<DiaryEntry, "poster" | "title" | "category">; size?: "sm" | "md" }) {
  const [broken, setBroken] = useState<string>();
  const box = size === "sm" ? "h-full w-full text-xs" : "h-[72px] w-12 text-lg";
  if (e.poster && e.poster !== broken) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- 외부(KOPIS·TMDB) 포스터, 작은 썸네일
      <img src={e.poster} alt="" loading="lazy" onError={() => setBroken(e.poster)} className={`shrink-0 rounded-md bg-foreground/[0.06] object-cover ${box}`} />
    );
  }
  return (
    <span
      aria-hidden
      className={`flex shrink-0 items-center justify-center rounded-md font-bold ${box}`}
      style={{ backgroundColor: `${CATEGORY_COLOR[e.category]}40` }}
    >
      {e.title.slice(0, 1)}
    </span>
  );
}

export const monthLabel = (ym: string) => `${Number(ym.slice(5, 7))}월`;
export const dayLabel = (date: string) => {
  const [y, m, d] = date.split("-").map(Number);
  const dow = "일월화수목금토"[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${m}월 ${d}일 (${dow})`;
};

// 기록 한 줄 (누르면 고치기)
export function EntryRow({ e, round, onOpen }: { e: DiaryEntry; round: number; onOpen: (e: DiaryEntry) => void }) {
  const where = [e.venue, e.seat].filter(Boolean).join(" · ");
  return (
    <button
      type="button"
      onClick={() => onOpen(e)}
      className="flex w-full gap-3 rounded-2xl border border-foreground/10 p-3 text-left hover:bg-foreground/[0.03]"
    >
      <Poster e={e} />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="truncate font-semibold">{e.title}</span>
          {round >= 2 && (
            <span className="shrink-0 rounded-full bg-accent/15 px-2 py-0.5 text-xs font-bold text-accent">{round}회차</span>
          )}
        </span>
        <span className="mt-0.5 block text-sm text-muted">
          {dayLabel(e.date)}
          {e.time && ` ${e.time}`} · {e.category}
        </span>
        {where && <span className="block truncate text-sm text-muted">{where}</span>}
        {e.cast.length > 0 && <span className="mt-1 block truncate text-sm">{e.cast.join(", ")}</span>}
        {e.rating !== undefined && <Stars rating={e.rating} />}
        {e.memo && <span className="mt-1 line-clamp-2 block text-sm text-muted">“{e.memo}”</span>}
      </span>
    </button>
  );
}
