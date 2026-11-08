"use client";

import { useEffect, useRef, useState } from "react";
import { CATEGORY_COLOR, type Category, type Listing } from "@/app/lib/data";
import { Sparkle, Star } from "lucide-react";
import { CARD_NAME, posterFor, RARITY, type Card, type CardKind } from "@/app/lib/cards";

// 희귀도 별 (A석 1 · S석 2 · R석 3 · VIP석 4, cards.ts RARITY). 화면 읽기 프로그램에는 '희귀도 n'
export function Rarity({ kind, size = "h-2.5 w-2.5", className = "", color = "fill-amber-300 text-amber-300" }: { kind: CardKind; size?: string; className?: string; color?: string }) {
  return (
    <span className={`inline-flex gap-px ${className}`}>
      {Array.from({ length: RARITY[kind] }, (_, i) => (
        <Star key={i} aria-hidden className={`${size} ${color}`} strokeWidth={0} />
      ))}
      <span className="sr-only">희귀도 {RARITY[kind]}</span>
    </span>
  );
}

// 포스터 카드 한 장: 종류마다 테두리 (A석 회색 · S석 은색 · R석 붉은 막 · VIP석 금색)
const FRAME: Record<CardKind, string> = {
  normal: "bg-[#2a2a2e]",
  premiere: "bg-[linear-gradient(135deg,#e5e7eb,#9ca3af_40%,#f3f4f6_60%,#6b7280)]",
  curtain: "curtain-valance",
  gold: "bg-[linear-gradient(135deg,#fde68a,#b45309_35%,#fcd34d_55%,#92400e)] shadow-[0_0_18px_rgb(251_191_36/0.3)]",
};
const TAG: Record<CardKind, string> = {
  normal: "bg-black/75 text-zinc-100",
  premiere: "bg-zinc-100 text-zinc-900",
  curtain: "bg-red-900 text-red-100",
  gold: "bg-amber-400 text-[#2a1c00]",
};
// 등급 테두리 견본 (이용 안내): 카드 모양 작은 칸에 그 등급 테두리
export function CardSwatch({ kind }: { kind: CardKind }) {
  return (
    <span aria-hidden className={`inline-block h-7 w-[18px] shrink-0 rounded-[5px] p-[3px] ${FRAME[kind]}`}>
      <span className="block h-full rounded-[2px] bg-[#1c1c20]" />
    </span>
  );
}

// VIP석 반짝임 자리 (별 근처, 카드 크기에 비례)
const SPARKS = [
  { left: "44%", top: "9%", delay: "0s" },
  { left: "74%", top: "22%", delay: "0.55s" },
  { left: "22%", top: "36%", delay: "1.1s" },
];

// 희귀도 반짝임 (globals.css card-*): A석 없음 · S석 은빛 숨쉬기 · R석 빛 줄기 · VIP석 금박 빛 + 테두리 금빛 + 별 옆 반짝임.
// shine "loop": 카드 한 장이 주인공인 곳(새 카드 알림·크게 보기)에서 계속. "once": 앨범처럼 여러 장일 때 화면에 들어오면 한 번, 마우스를 올리면 다시 한 번
export function PosterCard({
  kind,
  card,
  listing,
  size = "sm",
  shine = "once",
  clean = false,
  caption = true,
}: {
  kind: CardKind;
  card: Card;
  listing?: Listing;
  size?: "sm" | "lg";
  shine?: "loop" | "once";
  clean?: boolean; // 카드 위 글자(등급·별·제목·출처) 없이 포스터만
  caption?: boolean; // 아래 제목 (앨범처럼 줄 제목이 따로 있으면 뺀다)
}) {
  const title = listing?.title ?? card.title ?? "작품";
  // 받을 때 저장한 등급 포스터를 그대로 (TMDB 포스터 순서가 바뀌어도 그림이 안 바뀌게). 대표 포스터만 저장된 예전 카드는 지금 목록의 등급 포스터로
  const poster = card.poster && card.poster !== listing?.poster ? card.poster : (posterFor(listing, kind) ?? card.poster);
  const category: Category | undefined = listing?.category ?? card.category;
  const lg = size === "lg";
  const loop = shine === "loop";
  const ref = useRef<HTMLDivElement>(null);
  const [run, setRun] = useState(loop ? 1 : 0); // 바뀔 때마다 반짝임을 처음부터 (0: 아직 화면에 안 들어옴)
  useEffect(() => {
    if (loop || kind === "normal" || !ref.current) return;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      setRun((r) => r || 1);
      io.disconnect();
    }, { threshold: 0.6 });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [loop, kind]);
  const on = run > 0 && kind !== "normal";
  return (
    <div
      ref={ref}
      onPointerEnter={loop || kind === "normal" ? undefined : () => setRun((r) => r + 1)}
      className={`relative aspect-[2/3] w-full ${lg ? "rounded-2xl p-1.5" : "rounded-xl p-1"} ${FRAME[kind]}`}
      style={{ "--shine-n": loop ? "infinite" : 1 } as React.CSSProperties}
    >
      {on && (kind === "premiere" || kind === "gold") && (
        <span
          key={`g${run}`}
          aria-hidden
          className={`card-glow pointer-events-none absolute inset-0 rounded-[inherit] ${
            kind === "premiere" ? "shadow-[0_0_22px_rgb(229_231_235/0.6)]" : "shadow-[0_0_28px_rgb(251_191_36/0.65)]"
          }`}
        />
      )}
      {on && kind === "curtain" && (
        // 빛 줄기: 붉은 막 테두리 위 (안쪽 포스터가 가려서 테두리에서만 보인다)
        <span key={`b${run}`} aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
          <span className="card-sweep absolute inset-y-0 -left-1/2 w-[200%] bg-[linear-gradient(115deg,transparent_42%,rgb(255_241_242/0.95)_50%,transparent_58%)]" />
        </span>
      )}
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
        {on && (kind === "curtain" || kind === "gold") && (
          // 카드 면을 쓸고 가는 빛: R석은 옅은 빛, VIP석은 금박
          <span
            key={`f${run}`}
            aria-hidden
            className={`card-sweep pointer-events-none absolute inset-y-0 -left-1/2 w-[200%] ${
              kind === "gold"
                ? "mix-blend-screen [--shine-d:2.4s] bg-[linear-gradient(115deg,transparent_38%,rgb(255_247_209/0.7)_48%,rgb(255_255_255/0.35)_52%,transparent_62%)]"
                : "bg-[linear-gradient(115deg,transparent_38%,rgb(241_245_249/0.4)_50%,transparent_62%)]"
            }`}
          />
        )}
        {!clean && caption && <span aria-hidden className="absolute inset-0 bg-gradient-to-b from-transparent from-50% to-black/85" />}
        {on &&
          kind === "gold" &&
          SPARKS.map((s, i) => (
            <Sparkle
              key={`s${run}-${i}`}
              aria-hidden
              strokeWidth={0}
              className={`card-twinkle pointer-events-none absolute fill-amber-50 drop-shadow-[0_0_3px_rgb(253_230_138)] ${lg ? "h-4 w-4" : "h-2.5 w-2.5"}`}
              style={{ left: s.left, top: s.top, animationDelay: s.delay }}
            />
          ))}
        {!clean && (
          <>
            {/* 등급 이름표 안에 별 (포스터 위에 바로 두면 밝은 포스터에서 묻힌다). 작은 카드는 폭이 좁아 별을 둘째 줄에 */}
            <span
              className={`absolute font-extrabold tracking-wide ${
                lg ? "left-2.5 top-2.5 flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px]" : "left-1.5 top-1.5 flex flex-col items-start gap-px rounded px-1 py-0.5 text-[11px] leading-none"
              } ${TAG[kind]}`}
            >
              {CARD_NAME[kind]}
              <Rarity kind={kind} size={lg ? "h-3 w-3" : "h-2 w-2"} color="fill-current" />
            </span>
            {caption && (
              <span className={`absolute inset-x-0 bottom-0 ${lg ? "p-2.5" : "p-1.5"}`}>
                <span className={`block truncate font-bold leading-tight text-white ${lg ? "text-sm" : "text-[11px]"}`}>{title}</span>
                {lg && (
                  <span className="mt-0.5 flex justify-between text-[10px] text-white/75">
                    <span>{category}</span>
                    <span>포스터 {category === "영화" ? "TMDB" : "KOPIS"}</span>
                  </span>
                )}
              </span>
            )}
          </>
        )}
      </div>
    </div>
  );
}
