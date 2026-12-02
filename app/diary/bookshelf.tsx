"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Plus } from "lucide-react";
import { BOOK_COLORS, type NotebookCover } from "@/app/lib/notebook";
import { TitleArt } from "./cover";

// 다이어리 책장: 나무 선반에 책등이 꽂혀 있다. 선반은 '내가 만든 다이어리' 한 칸과 해마다 한 칸(달마다 한 권).
// 책 색 = 고른 책 색 → 제목 꾸미기 글씨 색 → 달마다 정해진 색. 책등 이름표 = 꾸민 제목(같은 글씨 모양), 이름이 없는 달 다이어리는 짧게 'M월'.
// 티켓이 많을수록 책이 두껍다. 세로 글씨의 숫자는 눕지 않게 똑바로 세운다 (text-orientation: upright)
// 누르면 책이 선반에서 들려 나와 앞표지를 보이며 가운데로 오고, 표지가 열린 뒤 그 다이어리로 들어간다 (동작 줄이기면 바로)

// 책 색을 고르지 않은 책: 책 색 목록을 달마다 돌려 쓴다 (어두운 책장에서도 밝게)
const MONTH_COLORS = BOOK_COLORS.map((c) => c.value);
const ymLabel = (ym: string) => `${ym.slice(0, 4)}년 ${Number(ym.slice(5, 7))}월`;

// 다이어리 머리에 보이는 제목과 같은 글 · 같은 색의 책 (달 다이어리 'YYYY-MM' 기준. 내가 만든 다이어리는 이름이 곧 제목)
export const bookTitle = (cover: NotebookCover, ym: string) => cover.title ?? `${ymLabel(ym)} 다이어리`;
export function bookColor(cover: NotebookCover, ym: string): string {
  return cover.book ?? cover.color ?? MONTH_COLORS[(Number(ym.slice(5, 7)) - 1) % MONTH_COLORS.length] ?? MONTH_COLORS[0];
}
// 책 위 글자색: 밝은 책이면 짙게, 어두운 책이면 밝게 (#rrggbb 만)
export function inkOn(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const lum = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum > 0.6 ? "#17130d" : "#f4efe6";
}

// 책등 이름표 글자 크기: 짧은 'M월'은 크게, 길수록 작게 (띠지가 있으면 이름표가 짧아 한 단계 더 작게, 가장 작아도 11px)
function titleSize(text: string, short: boolean, banded: boolean): string {
  if (short) return banded ? "text-[15px]" : "text-[17px]";
  const n = text.length + (banded ? 3 : 0);
  return n <= 6 ? "text-[13px]" : n <= 9 ? "text-[12px]" : "text-[11px]";
}
// 책 높이는 책마다 조금씩 다르게 (늘 같은 책은 같은 높이), 두께는 티켓 수만큼
const heightOf = (seed: string) => 200 + ([...seed].reduce((n, ch) => n * 31 + ch.charCodeAt(0), 7) % 5) * 9;
const widthOf = (count: number) => 46 + Math.min(count, 24) * 1.25;

// 책 한 권 (책장이 그릴 값만)
export interface ShelfBook {
  id: string; // 달 다이어리 'YYYY-MM' · 내가 만든 다이어리 'b_…'
  cover: NotebookCover;
  color: string;
  name: string; // 앞표지 이름 (다이어리 머리와 같은 제목)
  spine: string; // 책등 이름표 글
  short: boolean; // 'M월'처럼 짧은 이름 (크게)
  foot: string; // 책등 아래 작은 글 (연도 · 'n장')
  big?: string; // 앞표지 이름표 위의 큰 글 ('11월') — 내가 만든 다이어리는 없음
  count: number;
  label: string; // 화면 읽기 이름
  band?: string; // 예매 띠지
  marked: boolean; // 책갈피
  glow?: boolean; // 이번 달 금빛 점
}
export interface ShelfSection {
  key: string;
  label: string;
  books: ShelfBook[];
  add?: { label: string; onClick: () => void }; // 선반 끝 '+ 새 다이어리' 자리
  empty?: string; // 책이 없을 때 선반 위 안내
}

export function BookShelf({ sections, onPick }: { sections: ShelfSection[]; onPick: (id: string) => void }) {
  const [pull, setPull] = useState<{ book: ShelfBook; rect: DOMRect } | null>(null);
  // 펼친 다이어리는 맨 위부터 (책장을 내려 보다가 고르면 다이어리 머리 줄이 화면 위로 가려졌다)
  const enter = (id: string) => {
    window.scrollTo({ top: 0 });
    onPick(id);
  };
  const pick = (book: ShelfBook, el: HTMLElement) => {
    if (pull) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return enter(book.id);
    setPull({ book, rect: el.getBoundingClientRect() });
  };
  return (
    <>
      {sections.map((sec) => (
        <section key={sec.key} aria-label={sec.label} className="mt-6">
          <h2 className="text-sm font-semibold text-muted">{sec.label}</h2>
          {/* 선반: 한 줄(268px)마다 아래 22px 에 나무 판이 지나간다 (globals.css .nb-shelf) */}
          <ul className="nb-shelf mt-2 flex flex-wrap items-end gap-x-[3px] px-3">
            {sec.books.map((b) => (
              <li key={b.id} className="flex h-[268px] items-end pb-[22px]">
                <Spine book={b} hidden={pull?.book.id === b.id} onClick={(el) => pick(b, el)} />
              </li>
            ))}
            {sec.add && (
              <li className="flex h-[268px] items-end pb-[22px]">
                <button
                  type="button"
                  onClick={sec.add.onClick}
                  className="flex h-[200px] w-[54px] flex-col items-center justify-center gap-2 rounded-[3px] border-2 border-dashed border-[#e0b75a]/45 text-[#e0b75a] transition-colors hover:border-[#e0b75a] hover:bg-[#e0b75a]/10"
                >
                  <Plus className="h-5 w-5" aria-hidden />
                  <span className="text-[12px] font-bold leading-tight [text-orientation:upright] [writing-mode:vertical-rl]">{sec.add.label}</span>
                </button>
              </li>
            )}
            {sec.empty && !sec.books.length && (
              <li className="flex h-[268px] min-w-0 flex-1 items-center pb-[22px] pl-2 text-sm text-[#f4efe6]/60">{sec.empty}</li>
            )}
          </ul>
        </section>
      ))}
      {pull && <PullOut book={pull.book} rect={pull.rect} onDone={() => enter(pull.book.id)} />}
    </>
  );
}

function Spine({ book: b, hidden, onClick }: { book: ShelfBook; hidden: boolean; onClick: (el: HTMLElement) => void }) {
  const style: CSSProperties = { width: widthOf(b.count), height: heightOf(b.id), backgroundColor: b.color };
  return (
    <button
      type="button"
      onClick={(e) => onClick(e.currentTarget)}
      aria-label={b.label}
      className={`nb-spine relative flex flex-col items-center rounded-[3px] px-[5px] pb-2 pt-2.5 transition-transform duration-200 hover:-translate-y-2 focus-visible:-translate-y-2 ${hidden ? "invisible" : ""}`}
      style={style}
    >
      {/* 책갈피 리본: 마지막으로 본 장이 있으면 책 위로 삐져나온다 */}
      {b.marked && <span aria-hidden className="nb-ribbon absolute -top-3 right-[24%] z-10 h-8 w-2.5" />}
      {/* 위아래 금박 띠 */}
      <span aria-hidden className="block h-[5px] w-full border-y border-[#e0b75a]/60" />
      {/* 이름표: 꾸민 제목을 세로로 (띄어쓰기는 좁은 빈칸 — 세로로 세우면 빈칸이 글자 한 칸만큼 벌어졌다) */}
      <span aria-hidden className="my-2 flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden rounded-[2px] bg-[#f4efe6] py-2 shadow-[inset_0_0_0_1px_rgb(0_0_0/0.08)]">
        <TitleArt
          cover={b.cover}
          text={b.spine.replace(/ /g, " ")}
          onPaper
          className={`max-h-full overflow-hidden leading-tight [text-orientation:upright] [writing-mode:vertical-rl] !px-0.5 !py-1.5 whitespace-nowrap ${titleSize(b.spine, b.short, Boolean(b.band))}`}
        />
      </span>
      {/* 예매 띠지: 이름표 아래에 따로 자리를 내 책을 한 바퀴 두른 종이 띠 (이름표가 그만큼 짧아져 제목을 가리지 않는다) */}
      {b.band && (
        <span aria-hidden className="-mx-[5px] mb-2 flex h-6 w-[calc(100%+10px)] shrink-0 items-center justify-center bg-[#f4efe6] text-[11px] font-extrabold tabular-nums text-[#b8483a] shadow-[0_2px_4px_rgb(0_0_0/0.35)]">
          {b.band}
        </span>
      )}
      <span aria-hidden className="block h-[5px] w-full border-y border-[#e0b75a]/60" />
      {/* 책등 아래 작은 글 (연도 · n장), 이번 달이면 금빛 점 */}
      <span aria-hidden className="mt-1 flex items-center gap-1 whitespace-nowrap text-[11px] font-semibold tabular-nums" style={{ color: inkOn(b.color) }}>
        {b.foot}
        {b.glow && <span className="h-1.5 w-1.5 rounded-full bg-[#e0b75a] shadow-[0_0_6px_#e0b75a]" />}
      </span>
    </button>
  );
}

// 책 뽑아서 펼치기: 책등 자리에서 위로 들린 뒤 돌아 앞표지를 보이며 가운데로 → 앞표지가 왼쪽으로 열리고 → 다이어리로 들어간다
function PullOut({ book: b, rect, onDone }: { book: ShelfBook; rect: DOMRect; onDone: () => void }) {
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
  return (
    <div aria-hidden className="fixed inset-0 z-50" style={{ perspective: 1600 }}>
      <div ref={shadeRef} className="absolute inset-0 bg-black/55 opacity-0" />
      <div ref={bookRef} className="absolute" style={{ ...{ left: rect.left, top: rect.top, width: rect.width, height: rect.height }, transformStyle: "preserve-3d" }}>
        {/* 안쪽: 첫 장 (줄 종이에 그 달 숫자) */}
        <div className="nb-paper absolute inset-0 flex items-start rounded-r-lg p-4 shadow-[0_20px_40px_rgb(0_0_0/0.6)]">
          {b.big && <span className="font-[family-name:var(--font-ticket)] text-5xl leading-none text-[#e0b75a]">{parseInt(b.big, 10) || ""}</span>}
        </div>
        {/* 앞표지: 책 색 + 이름표 (다이어리 머리와 같은 제목) */}
        <div ref={coverRef} className="absolute inset-0 origin-left rounded-r-lg shadow-[0_20px_40px_rgb(0_0_0/0.6)]" style={{ backgroundColor: b.color, backfaceVisibility: "hidden", transformStyle: "preserve-3d" }}>
          <span className="absolute inset-y-0 left-0 w-3 bg-black/25" />
          <span className="absolute inset-x-[12%] top-[14%] block rounded-sm bg-[#f4efe6] px-3 py-3 text-center shadow-sm">
            {b.big && <span className="block border-b border-dashed border-[#17130d]/25 pb-1.5 font-[family-name:var(--font-ticket)] text-3xl leading-none text-[#17130d]">{b.big}</span>}
            <span className={`block text-[13px] leading-snug ${b.big ? "mt-2" : ""}`}>
              <TitleArt cover={b.cover} text={b.name} onPaper className="inline-block max-w-full [overflow-wrap:anywhere]" />
            </span>
          </span>
          <span className="absolute inset-x-[12%] bottom-[10%] block h-[6px] border-y border-[#e0b75a]/60" />
        </div>
      </div>
    </div>
  );
}
