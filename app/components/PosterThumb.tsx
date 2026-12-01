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
  // 홈 화환 순위 로비의 1위 포스터
  hero: "h-[120px] w-20 text-2xl @3xl:h-36 @3xl:w-24",
  // 작품 화면 머리글: 제목·정보·가격 세 줄 높이에 맞춘다 (더 크면 머리글이 길어져 차트·주문하기가 화면 밖으로 밀린다)
  head: "h-[120px] w-20 text-2xl [@media(max-height:820px)]:h-[84px] [@media(max-height:820px)]:w-14",
};

// 작품 썸네일: 포스터가 있으면 포스터, 없거나 이미지가 안 열리면 제목(작은 칸은 첫 글자, 분야 색).
// 포스터 아래에도 같은 대체 그림을 깔아 둔다 → 포스터를 받는 동안(KOPIS 가 느릴 때)이나 브라우저가 못 받을 때도 빈칸이 되지 않는다
export function PosterThumb({ l, size = "md" }: { l: Listing; size?: keyof typeof SIZE }) {
  // 안 열린 주소를 기억 → 다른 작품으로 바뀌면 다시 시도
  const [broken, setBroken] = useState<string>();
  const color = colorOf(l);
  const big = size === "hero" || size === "head";
  const face = (
    <span
      className={`absolute inset-0 flex text-foreground ${big ? "flex-col justify-between p-2 text-left" : "items-center justify-center font-bold"}`}
      style={{ backgroundColor: `${color}40` }}
      aria-hidden
    >
      {big ? (
        <>
          <span className="text-[11px] font-semibold text-foreground/70">{l.category}</span>
          <span className="line-clamp-4 break-keep text-sm font-bold leading-snug">{l.title}</span>
        </>
      ) : (
        l.title.slice(0, 1)
      )}
    </span>
  );
  const poster = l.poster && l.poster !== broken ? l.poster : undefined;
  return (
    <span className={`relative block shrink-0 overflow-hidden rounded-lg bg-background ${SIZE[size]}`}>
      {face}
      {poster && (
        // eslint-disable-next-line @next/next/no-img-element -- 외부(TMDB·KOPIS) 포스터, 작은 썸네일이라 최적화 불필요
        <img
          src={poster}
          alt=""
          loading="lazy"
          onError={() => setBroken(poster)}
          // 화면이 연결되기 전에 이미 못 받은 그림(서버가 그린 화면)은 onError 를 놓친다 → 붙는 순간 한 번 더 본다
          ref={(el) => {
            if (el?.complete && el.naturalWidth === 0) setBroken(poster);
          }}
          className="absolute inset-0 h-full w-full object-cover"
        />
      )}
    </span>
  );
}
