"use client";

import { useState } from "react";
import { CATEGORY_COLOR, type Listing } from "@/app/lib/data";

const OVERSEAS_COLOR = "#0284c7";

const colorOf = (l: Listing) =>
  l.category === "영화" && l.info.origin === "해외" ? OVERSEAS_COLOR : CATEGORY_COLOR[l.category];

// 포스터 비율(2:3) 그대로 → 잘리지 않게. 포스터가 없을 때의 첫 글자 칸도 같은 크기로 맞춰 줄이 가지런하게
const SIZE = {
  md: "h-12 w-8 text-sm",
  lg: "h-[60px] w-10 text-lg",
  hero: "h-[120px] w-20 text-2xl @3xl:h-36 @3xl:w-24", // 작품 화면 머리글
  xl: "h-[168px] w-28 text-3xl @3xl:h-[216px] @3xl:w-36", // 홈 이야기 줄 (넓은 본문에서는 포스터를 키워 줄이 화면을 채우게)
};

// 작품 썸네일: 포스터가 있으면 포스터, 없거나 이미지가 안 열리면 제목 첫 글자 (분야 색)
export function PosterThumb({ l, size = "md" }: { l: Listing; size?: keyof typeof SIZE }) {
  // 안 열린 주소를 기억 → 다른 작품으로 바뀌면 다시 시도
  const [broken, setBroken] = useState<string>();
  if (l.poster && l.poster !== broken) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- 외부(TMDB·KOPIS) 포스터, 작은 썸네일이라 최적화 불필요
      <img
        src={l.poster}
        alt=""
        loading="lazy"
        onError={() => setBroken(l.poster)}
        className={`shrink-0 rounded-lg bg-foreground/[0.06] object-cover ${SIZE[size]}`}
      />
    );
  }
  const color = colorOf(l);
  if (size === "hero" || size === "xl") {
    return (
      <span
        className={`flex shrink-0 flex-col justify-between overflow-hidden rounded-lg p-2 text-left text-foreground ${SIZE[size]}`}
        style={{ backgroundColor: `${color}40` }}
        aria-hidden
      >
        <span className="text-[11px] font-semibold text-foreground/70">{l.category}</span>
        <span className="line-clamp-4 break-keep text-sm font-bold leading-snug">{l.title}</span>
      </span>
    );
  }
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-lg font-bold text-foreground ${SIZE[size]}`}
      style={{ backgroundColor: `${color}40` }}
      aria-hidden
    >
      {l.title.slice(0, 1)}
    </span>
  );
}
