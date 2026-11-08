"use client";

import { CATEGORY_COLOR, type Category, type Listing } from "@/app/lib/data";
import { Star } from "lucide-react";
import { CARD_NAME, RARITY, type Card, type CardKind } from "@/app/lib/cards";

// 희귀도 별 (A석 1 · S석 2 · R석 3 · VIP석 4). 화면 읽기 프로그램에는 '희귀도 n'
export function Rarity({ kind, size = "h-2.5 w-2.5", className = "" }: { kind: CardKind; size?: string; className?: string }) {
  return (
    <span className={`inline-flex gap-px ${className}`}>
      {Array.from({ length: RARITY[kind] }, (_, i) => (
        <Star key={i} aria-hidden className={`${size} fill-amber-300 text-amber-300`} strokeWidth={0} />
      ))}
      <span className="sr-only">희귀도 {RARITY[kind]}</span>
    </span>
  );
}

// 포스터 카드 한 장: 종류마다 테두리 (일반 회색 · 프리미어 은색 · 커튼콜 붉은 막 · 골드 금색)
const FRAME: Record<CardKind, string> = {
  normal: "bg-[#2a2a2e]",
  premiere: "bg-[linear-gradient(135deg,#e5e7eb,#9ca3af_40%,#f3f4f6_60%,#6b7280)]",
  curtain: "curtain-valance",
  gold: "bg-[linear-gradient(135deg,#fde68a,#b45309_35%,#fcd34d_55%,#92400e)] shadow-[0_0_18px_rgb(251_191_36/0.3)]",
};
const TAG: Record<CardKind, string> = {
  normal: "bg-black/55 text-zinc-200",
  premiere: "bg-zinc-100 text-zinc-900",
  curtain: "bg-red-900 text-red-100",
  gold: "bg-amber-400 text-[#2a1c00]",
};

export function PosterCard({
  kind,
  card,
  listing,
  size = "sm",
}: {
  kind: CardKind;
  card: Card;
  listing?: Listing;
  size?: "sm" | "lg";
}) {
  const title = listing?.title ?? card.title ?? "작품";
  const poster = listing?.poster ?? card.poster;
  const category: Category | undefined = listing?.category ?? card.category;
  const lg = size === "lg";
  return (
    <div className={`aspect-[2/3] w-full ${lg ? "rounded-2xl p-1.5" : "rounded-xl p-1"} ${FRAME[kind]}`}>
      <div className={`relative h-full overflow-hidden ${lg ? "rounded-xl" : "rounded-lg"}`} style={{ backgroundColor: `${category ? CATEGORY_COLOR[category] : "#52525b"}55` }}>
        {poster ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- 외부(TMDB·KOPIS) 포스터 */}
            <img src={poster} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-125 object-cover opacity-50 blur-lg" loading="lazy" />
            {/* eslint-disable-next-line @next/next/no-img-element -- 외부(TMDB·KOPIS) 포스터 */}
            <img src={poster} alt="" className="absolute inset-0 h-full w-full object-contain" loading="lazy" />
          </>
        ) : (
          <span aria-hidden className="absolute inset-0 flex items-center justify-center text-3xl font-black text-foreground/60">
            {title.slice(0, 1)}
          </span>
        )}
        {kind === "gold" && <span aria-hidden className="absolute inset-0 bg-[linear-gradient(115deg,transparent_30%,rgb(255_255_255/0.28)_45%,transparent_60%)]" />}
        <span aria-hidden className="absolute inset-0 bg-gradient-to-b from-transparent from-50% to-black/85" />
        <span className={`absolute flex flex-col items-start ${lg ? "left-2.5 top-2.5 gap-1" : "left-1.5 top-1.5 gap-0.5"}`}>
          <span className={`font-extrabold tracking-wide ${lg ? "rounded-md px-1.5 py-0.5 text-[11px]" : "rounded px-1 text-[11px]"} ${TAG[kind]}`}>{CARD_NAME[kind]}</span>
          <Rarity kind={kind} size={lg ? "h-3.5 w-3.5" : "h-2.5 w-2.5"} className="drop-shadow-[0_1px_1px_rgb(0_0_0/0.9)]" />
        </span>
        <span className={`absolute inset-x-0 bottom-0 ${lg ? "p-2.5" : "p-1.5"}`}>
          <span className={`block truncate font-bold leading-tight text-white ${lg ? "text-sm" : "text-[11px]"}`}>{title}</span>
          {lg && (
            <span className="mt-0.5 flex justify-between text-[10px] text-white/75">
              <span>{category}</span>
              <span>포스터 {category === "영화" ? "TMDB" : "KOPIS"}</span>
            </span>
          )}
        </span>
      </div>
    </div>
  );
}
