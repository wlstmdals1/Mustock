"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { NotebookDoc } from "@/app/lib/diary";
import { BOOK_COLORS, DEFAULT_COVER, type NotebookCover, type NotebookShelfItem } from "@/app/lib/notebook";
import { TitleArt } from "./cover";

// 다이어리 책장: 나무 선반에 달마다 한 권씩 책등이 꽂혀 있다. 책 색 = 제목 꾸미기에서 고른 색(없으면 달마다 정해진 색),
// 책등 이름표 = 꾸민 제목(같은 글씨 모양), 이름을 안 정했으면 짧게 'M월'만 크게 (연도는 책등 아래에). 티켓이 많은 달일수록 책이 두껍다.
// 세로 글씨의 숫자는 눕지 않게 똑바로 세운다 (text-orientation: upright)
// 누르면 책이 선반에서 들려 나와 앞표지를 보이며 가운데로 오고, 표지가 열린 뒤 그 다이어리로 들어간다 (동작 줄이기면 바로)

// 책 색을 고르지 않은 책: 책 색 목록을 달마다 돌려 쓴다 (어두운 책장에서도 밝게)
const MONTH_COLORS = BOOK_COLORS.map((c) => c.value);
const ymLabel = (ym: string) => `${ym.slice(0, 4)}년 ${Number(ym.slice(5, 7))}월`;

// 다이어리 머리에 보이는 제목과 같은 글 · 같은 색의 책
export const bookTitle = (cover: NotebookCover, ym: string) => cover.title ?? `${ymLabel(ym)} 다이어리`;
export function bookColor(cover: NotebookCover, ym: string): string {
  return cover.book ?? cover.color ?? MONTH_COLORS[(Number(ym.slice(5, 7)) - 1) % MONTH_COLORS.length];
}
// 책 위 글자색: 밝은 책이면 짙게, 어두운 책이면 밝게 (#rrggbb 만)
export function inkOn(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const lum = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum > 0.6 ? "#17130d" : "#f4efe6";
}

// 책등 이름표 글자 크기: 이름이 없으면 'M월'을 크게, 길수록 작게 (띠지가 있으면 이름표가 짧아 한 단계 더 작게, 가장 작아도 11px)
function titleSize(title: string | undefined, banded: boolean): string {
  if (!title) return banded ? "text-[15px]" : "text-[17px]";
  const n = title.length + (banded ? 3 : 0);
  return n <= 6 ? "text-[13px]" : n <= 9 ? "text-[12px]" : "text-[11px]";
}

// 책 높이는 달마다 조금씩 다르게 (늘 같은 달은 같은 높이), 두께는 티켓 수만큼
const heightOf = (ym: string) => 200 + ((Number(ym.slice(0, 4)) * 7 + Number(ym.slice(5, 7)) * 13) % 5) * 9;
const widthOf = (count: number) => 46 + Math.min(count, 24) * 1.25;

export function BookShelf({
  items,
  books,
  thisYm,
  marks,
  bands,
  onPick,
}: {
  items: NotebookShelfItem[];
  books: Map<string, NotebookDoc>;
  thisYm: string;
  marks: Set<string>; // 책갈피가 꽂힌 달 (리본이 책 위로 나온다)
  bands: Map<string, string>; // 예매 띠지 ("D-12" · "오늘")
  onPick: (ym: string) => void;
}) {
  const [pull, setPull] = useState<{ ym: string; rect: DOMRect } | null>(null);
  const years = [...new Set(items.map((x) => x.ym.slice(0, 4)))];
  // 펼친 다이어리는 맨 위부터 (책장을 내려 보다가 고르면 다이어리 머리 줄이 화면 위로 가려졌다)
  const enter = (ym: string) => {
    window.scrollTo({ top: 0 });
    onPick(ym);
  };
  const pick = (ym: string, el: HTMLElement) => {
    if (pull) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return enter(ym);
    setPull({ ym, rect: el.getBoundingClientRect() });
  };
  return (
    <>
      {years.map((y) => (
        <section key={y} aria-label={`${y}년 다이어리`} className="mt-6">
          <h2 className="text-sm font-semibold text-muted">{y}년</h2>
          {/* 선반: 한 줄(268px)마다 아래 22px 에 나무 판이 지나간다 (globals.css .nb-shelf) */}
          <ul className="nb-shelf mt-2 flex flex-wrap items-end gap-x-[3px] px-3">
            {items
              .filter((x) => x.ym.startsWith(y))
              .map((x) => {
                const cover = books.get(x.ym)?.cover ?? DEFAULT_COVER;
                const title = bookTitle(cover, x.ym);
                const color = bookColor(cover, x.ym);
                const style: CSSProperties = { width: widthOf(x.count), height: heightOf(x.ym), backgroundColor: color };
                return (
                  <li key={x.ym} className="flex h-[268px] items-end pb-[22px]">
                    <button
                      type="button"
                      onClick={(e) => pick(x.ym, e.currentTarget)}
                      aria-label={`${title}, ${ymLabel(x.ym)} 다이어리, 기록 ${x.count}장${x.plans ? `, 예매 ${x.plans}편` : ""}${bands.get(x.ym) ? ` (가장 가까운 예매 ${bands.get(x.ym)})` : ""}${x.ym === thisYm ? ", 이번 달" : ""}${marks.has(x.ym) ? ", 책갈피 있음" : ""}`}
                      className={`nb-spine relative flex flex-col items-center rounded-[3px] px-[5px] pb-2 pt-2.5 transition-transform duration-200 hover:-translate-y-2 focus-visible:-translate-y-2 ${pull?.ym === x.ym ? "invisible" : ""}`}
                      style={style}
                    >
                      {/* 책갈피 리본: 마지막으로 본 장이 있으면 책 위로 삐져나온다 */}
                      {marks.has(x.ym) && <span aria-hidden className="nb-ribbon absolute -top-3 right-[24%] z-10 h-8 w-2.5" />}
                      {/* 위아래 금박 띠 */}
                      <span aria-hidden className="block h-[5px] w-full border-y border-[#e0b75a]/60" />
                      {/* 이름표: 꾸민 제목을 세로로, 이름이 없으면 'M월'만 크게 */}
                      <span aria-hidden className="my-2 flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden rounded-[2px] bg-[#f4efe6] py-2 shadow-[inset_0_0_0_1px_rgb(0_0_0/0.08)]">
                        <TitleArt
                          cover={cover}
                          text={cover.title ? cover.title.replace(/ /g, "\u2009") : `${Number(x.ym.slice(5, 7))}월`}
                          onPaper
                          className={`max-h-full overflow-hidden leading-tight [text-orientation:upright] [writing-mode:vertical-rl] !px-0.5 !py-1.5 whitespace-nowrap ${titleSize(cover.title, Boolean(bands.get(x.ym)))}`}
                        />
                      </span>
                      {/* 예매 띠지: 이름표 아래에 따로 자리를 내 책을 한 바퀴 두른 종이 띠 (이름표가 그만큼 짧아져 제목을 가리지 않는다) */}
                      {bands.get(x.ym) && (
                        <span aria-hidden className="-mx-[5px] mb-2 flex h-6 w-[calc(100%+10px)] shrink-0 items-center justify-center bg-[#f4efe6] text-[11px] font-extrabold tabular-nums text-[#b8483a] shadow-[0_2px_4px_rgb(0_0_0/0.35)]">
                          {bands.get(x.ym)}
                        </span>
                      )}
                      <span aria-hidden className="block h-[5px] w-full border-y border-[#e0b75a]/60" />
                      {/* 연도는 책등 아래에 작게 (이번 달이면 금빛 점) */}
                      <span aria-hidden className="mt-1 flex items-center gap-1 text-[11px] font-semibold tabular-nums" style={{ color: inkOn(color) }}>
                        {x.ym.slice(0, 4)}
                        {x.ym === thisYm && <span className="h-1.5 w-1.5 rounded-full bg-[#e0b75a] shadow-[0_0_6px_#e0b75a]" />}
                      </span>
                    </button>
                  </li>
                );
              })}
          </ul>
        </section>
      ))}
      {pull && <PullOut ym={pull.ym} rect={pull.rect} cover={books.get(pull.ym)?.cover ?? DEFAULT_COVER} onDone={() => enter(pull.ym)} />}
    </>
  );
}

// 책 뽑아서 펼치기: 책등 자리에서 위로 들린 뒤 돌아 앞표지를 보이며 가운데로 → 앞표지가 왼쪽으로 열리고 → 다이어리로 들어간다
function PullOut({ ym, rect, cover, onDone }: { ym: string; rect: DOMRect; cover: NotebookCover; onDone: () => void }) {
  const bookRef = useRef<HTMLDivElement>(null);
  const coverRef = useRef<HTMLDivElement>(null);
  const shadeRef = useRef<HTMLDivElement>(null);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    const book = bookRef.current!;
    const front = coverRef.current!;
    const W = Math.min(260, window.innerWidth * 0.62);
    const H = W * 1.36;
    const x = window.innerWidth / 2 - W / 2;
    const y = window.innerHeight / 2 - H / 2;
    const at = (l: number, t: number, w: number, h: number) => ({ left: `${l}px`, top: `${t}px`, width: `${w}px`, height: `${h}px` });
    const runs: Animation[] = [];
    let alive = true;
    (async () => {
      runs.push(shadeRef.current!.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, fill: "forwards" }));
      const lift = book.animate(
        [
          { ...at(rect.left, rect.top, rect.width, rect.height), transform: "rotateY(78deg)" },
          { ...at(rect.left, rect.top - 30, rect.width, rect.height), transform: "rotateY(78deg)", offset: 0.28 },
          { ...at(x, y, W, H), transform: "rotateY(0deg)" },
        ],
        { duration: 680, easing: "cubic-bezier(0.3, 0.7, 0.2, 1)", fill: "forwards" }
      );
      runs.push(lift);
      await lift.finished;
      const open = front.animate([{ transform: "rotateY(0deg)" }, { transform: "rotateY(-165deg)" }], { duration: 560, easing: "cubic-bezier(0.45, 0.05, 0.3, 1)", fill: "forwards" });
      runs.push(open);
      await open.finished;
      if (alive) done.current();
    })().catch(() => {}); // 화면을 떠나 애니메이션이 취소되면 조용히
    return () => {
      alive = false;
      runs.forEach((a) => a.cancel());
    };
  }, [rect]);
  const color = bookColor(cover, ym);
  return (
    <div aria-hidden className="fixed inset-0 z-50" style={{ perspective: 1600 }}>
      <div ref={shadeRef} className="absolute inset-0 bg-black/55 opacity-0" />
      <div ref={bookRef} className="absolute" style={{ ...{ left: rect.left, top: rect.top, width: rect.width, height: rect.height }, transformStyle: "preserve-3d" }}>
        {/* 안쪽: 첫 장 (줄 종이에 그 달 숫자) */}
        <div className="nb-paper absolute inset-0 flex items-start rounded-r-lg p-4 shadow-[0_20px_40px_rgb(0_0_0/0.6)]">
          <span className="font-[family-name:var(--font-ticket)] text-5xl leading-none text-[#e0b75a]">{Number(ym.slice(5, 7))}</span>
        </div>
        {/* 앞표지: 책 색 + 이름표 (다이어리 머리와 같은 제목) */}
        <div ref={coverRef} className="absolute inset-0 origin-left rounded-r-lg shadow-[0_20px_40px_rgb(0_0_0/0.6)]" style={{ backgroundColor: color, backfaceVisibility: "hidden", transformStyle: "preserve-3d" }}>
          <span className="absolute inset-y-0 left-0 w-3 bg-black/25" />
          <span className="absolute inset-x-[12%] top-[14%] block rounded-sm bg-[#f4efe6] px-3 py-3 text-center shadow-sm">
            <span className="block border-b border-dashed border-[#17130d]/25 pb-1.5 font-[family-name:var(--font-ticket)] text-3xl leading-none text-[#17130d]">{Number(ym.slice(5, 7))}월</span>
            <span className="mt-2 block text-[13px] leading-snug">
              <TitleArt cover={cover} text={bookTitle(cover, ym)} onPaper className="inline-block max-w-full [overflow-wrap:anywhere]" />
            </span>
          </span>
          <span className="absolute inset-x-[12%] bottom-[10%] block h-[6px] border-y border-[#e0b75a]/60" />
        </div>
      </div>
    </div>
  );
}
