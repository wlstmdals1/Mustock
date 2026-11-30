"use client";

import { useEffect, useRef, useState } from "react";
import { Star, StarHalf } from "lucide-react";
import { daysUntil, entryColor, seatGrade, stars, type DiaryEntry, type DiaryPlan } from "@/app/lib/diary-stats";
import { Ticket } from "@/app/components/Ticket";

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

// 포스터: 직접 올린 사진이 있으면 그것부터, 없으면 포스터, 둘 다 없거나 안 열리면 분야 손그림 포스터에 제목을 얹는다
// (그림일기 층 — 뮤지컬 막·마이크, 연극 가면·빈 의자, 영화 필름·스크린. 원본 assets/diary-doodle/posters.html.
//  같은 작품은 늘 같은 그림: 띄어쓰기를 뺀 제목으로 고른다. 제목은 그림이 아니라 화면 글자, 테두리는 분야·내 색)
const ART = { 뮤지컬: "musical", 연극: "play", 영화: "movie" } as const;
const posterArt = (e: Pick<DiaryEntry, "title" | "category">) => {
  let h = 0;
  for (const ch of e.title.replace(/\s+/g, "")) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return `/diary/poster-${ART[e.category]}-${h & 1 ? "b" : "a"}.webp`;
};
export function Poster({
  e,
  size = "md",
}: {
  e: Pick<DiaryEntry, "poster" | "photo" | "thumb" | "title" | "category" | "color">;
  size?: "sm" | "md" | "lg"; // sm·lg: 담는 상자를 꽉 채운다 (lg 는 손그림 포스터의 제목을 크게, 위에 — 달력 이달의 티켓)
}) {
  const [broken, setBroken] = useState<string>();
  const box = size === "md" ? "h-[72px] w-12" : "h-full w-full";
  const src = e.thumb ?? e.photo ?? e.poster;
  if (src && src !== broken) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- 직접 올린 사진(data URL)이거나 외부(KOPIS·TMDB) 포스터, 작은 썸네일
      <img
        src={src}
        alt=""
        loading="lazy"
        onError={() => setBroken(src)}
        // 화면이 연결되기 전에 이미 못 받은 그림(서버가 그린 화면)은 onError 를 놓친다 → 붙는 순간 한 번 더 본다
        ref={(el) => {
          if (el?.complete && el.naturalWidth === 0) setBroken(src);
        }}
        className={`shrink-0 rounded-md bg-foreground/[0.06] object-cover ${box}`}
      />
    );
  }
  const tone = entryColor(e);
  const lg = size === "lg";
  return (
    <span
      aria-hidden
      // 큰 포스터(달력 이달의 티켓)는 제목을 위에: 아래 가장자리는 '이달의 한 편' 띠가 덮는다
      className={`flex shrink-0 flex-col overflow-hidden rounded-md border bg-[#1d1810] bg-cover bg-center ${lg ? "justify-between" : "justify-end"} ${box}`}
      style={{ backgroundImage: `url(${posterArt(e)})`, borderColor: `${tone}59` }}
    >
      <span
        className={`line-clamp-3 font-extrabold leading-[1.15] text-foreground [overflow-wrap:anywhere] [text-shadow:0_1px_4px_rgb(0_0_0/0.9)] ${lg ? "px-2 pt-2 text-base" : "px-1 text-[11px]"}`}
      >
        {e.title}
      </span>
      <span className={`border-t border-dashed border-[#e0b75a]/45 ${lg ? "mx-2 mb-2 mt-1" : "mx-1 mb-1.5 mt-1"}`} />
    </span>
  );
}

export const monthLabel = (ym: string) => `${Number(ym.slice(5, 7))}월`;
export const dayLabel = (date: string) => {
  const [y, m, d] = date.split("-").map(Number);
  const dow = "일월화수목금토"[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${m}월 ${d}일 (${dow})`;
};

// 예매한 공연 한 장: 꼬리표에 D-day. 날짜가 지났으면 '관람 기록 남기기'로 (누르면 별점·메모를 채워 기록으로 바꾼다)
export function PlanRow({ p, today, onOpen }: { p: DiaryPlan; today: string; onOpen: (p: DiaryPlan) => void }) {
  const [y, m, d] = p.date.split("-").map(Number);
  const dow = "일월화수목금토"[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  const left = daysUntil(p.date, today);
  const stub = left > 0 ? { big: `D-${left}`, label: "예매" } : left === 0 ? { big: "오늘", label: "관람일" } : { big: "기록", label: "남기기" };
  return (
    <button type="button" onClick={() => onOpen(p)} className="block w-full rounded-xl transition-[filter] hover:brightness-125">
      <Ticket
        kicker={[left < 0 ? "다녀왔나요?" : "예매", p.category, p.venue].filter(Boolean).join(" · ")}
        title={p.title}
        poster={<Poster e={p} />}
        details={
          <>
            {p.cast.length > 0 && <span className="truncate text-foreground/85">{p.cast.join(" · ")}</span>}
            {p.seat && <span className="truncate">{p.seat}</span>}
          </>
        }
        memo={p.memo}
        stubText={stub}
        date={`${String(m).padStart(2, "0")}.${String(d).padStart(2, "0")}`}
        when={[dow, p.time].filter(Boolean).join(" ")}
      />
      <span className="sr-only">{left < 0 ? "관람 기록으로 남기기" : "예매 고치기"}</span>
    </button>
  );
}

// 기록 한 장 (티켓 모양, 누르면 고치기): 꼬리표에 회차·날짜·요일과 시각
export function EntryRow({
  e,
  round,
  badge,
  fresh = false,
  onOpen,
}: {
  e: DiaryEntry;
  round: number;
  badge?: string; // 기념 뱃지 (있으면 '통산 100번째' 처럼 도장으로)
  fresh?: boolean; // 방금 남긴 기록: 보이는 곳으로 옮기고 잠깐 금빛 테두리
  onOpen: (e: DiaryEntry) => void;
}) {
  const [y, m, d] = e.date.split("-").map(Number);
  const dow = "일월화수목금토"[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  const grade = seatGrade(e.seat);
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (fresh) ref.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [fresh]);
  // 올해가 아닌 기록은 연도까지 (작품별 화면에서 몇 해 전 기록이 섞여도 헷갈리지 않게)
  const md = `${String(m).padStart(2, "0")}.${String(d).padStart(2, "0")}`;
  const date = y === new Date().getFullYear() ? md : `${String(y).slice(2)}.${md}`;
  return (
    <button
      ref={ref}
      type="button"
      onClick={() => onOpen(e)}
      className={`block w-full rounded-xl transition-[filter,box-shadow] duration-700 hover:brightness-125 ${fresh ? "ring-2 ring-[#e0b75a]/70" : ""}`}
    >
      <Ticket
        kicker={[e.category, e.venue].filter(Boolean).join(" · ")}
        title={e.title}
        poster={<Poster e={e} />}
        details={
          <>
            {e.cast.length > 0 && <span className="truncate text-foreground/85">{e.cast.join(" · ")}</span>}
            {e.seat && (
              <span className="flex min-w-0 items-center gap-1 truncate">
                {grade && (
                  <span aria-hidden className="shrink-0 rounded px-1 text-[11px] font-bold" style={{ backgroundColor: `${grade.color}26`, color: grade.color }}>
                    {grade.label}
                  </span>
                )}
                {e.seat}
              </span>
            )}
            {e.rating !== undefined && <Stars rating={e.rating} />}
          </>
        }
        memo={e.memo}
        tags={e.tags}
        badge={badge}
        round={round}
        date={date}
        when={[dow, e.time].filter(Boolean).join(" ")}
      />
      <span className="sr-only">기록 고치기</span>
    </button>
  );
}
