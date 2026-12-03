"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import Link from "next/link";
import { BookPlus, Check, ChevronDown, ChevronLeft, ChevronRight, Library, Pencil, Plus, Settings2, Share2, Sticker, X } from "lucide-react";
import { createBook, loadEntryPhoto, saveBookCover, saveBookStickers, setBookPick, useCustomBooks, useNotebooks, type CustomBookDoc, type NotebookDoc } from "@/app/lib/diary";
import {
  bookNo,
  byDate,
  daysUntil,
  defaultEntryDate,
  DIARY_CATEGORY_COLOR,
  monthCells,
  perWork,
  searchEntries,
  seatGrade,
  sortPlans,
  summarize,
  workKey,
  type DiaryEntry,
  type DiaryPlan,
} from "@/app/lib/diary-stats";
import {
  BOOK_COLORS,
  BOOKS_MAX,
  bookEntries,
  DEFAULT_COVER,
  describeBook,
  isCustomId,
  monthBest,
  notebookDefaultDate,
  notebookEntries,
  notebookShelf,
  STICKER_KINDS,
  type CustomBook,
  type NotebookCover,
  type PlacedSticker,
  type StickerKind,
} from "@/app/lib/notebook";
import { won } from "@/app/lib/format";
import { Ticket } from "@/app/components/Ticket";
import { useDiaryPage } from "./DiaryShell";
import { EntrySheet } from "./EntrySheet";
import { TicketShareSheet } from "./ShareImage";
import { dayLabel, Poster, Stars } from "./parts";
import { HeartSticker, StarSticker, TodayCircle } from "./doodles";
import { StickerArt, STICKER_NAME } from "./stickers";
import { TitleArt, TitleEditor } from "./cover";
import { BookShelf, bookColor, bookTitle, type ShelfSection } from "./bookshelf";
import { BookSheet } from "./book-sheet";
import { WorkCast } from "./work-cast";
import { Sheet } from "@/app/components/Sheet";
import { MoveRow, SearchBox, SeasonChallenges } from "./shelf-parts";
import { ImportSheet } from "./ImportSheet";
import { DiaryTutorial } from "./tutorial";

// 뮤즈다이어리 = 한 달짜리 다이어리. 달마다 한 권 (그 달 기록·예매로 정해져 따로 저장하지 않는다 — app/lib/notebook.ts)
//   첫 장: 그 달 달력 → 기록마다 한 장(티켓을 스크랩하고 메모를 적은 장) → 빈 장(새 기록을 여기에 바로 쓴다) → 뒷장(이달 작품별·이달 결산)
// 한 달이 지나면 새 다이어리가 생기고, 지난 다이어리는 책장에서 꺼내 읽고 고치고 꾸민다.
// 넓은 화면(1024px~)은 두 장을 펼쳐 놓고, 폰은 한 장씩. 장을 넘기면 종이가 등을 축으로 넘어간다 (globals.css nb-turn-*, 동작 줄이기면 그냥 바뀐다)
// 기록하기·고치기는 시트를 띄우지 않고 다이어리 장 안에 직접 펼친다 (EntrySheet inline). 쓰는 동안에는 장을 넘기지 않는다 (쓰던 내용이 사라지지 않게)

type PageKind = "cal" | "cover" | "entry" | "write" | "back" | "end";
type Page = { key: string; kind: PageKind; entry?: DiaryEntry };
type Flip = { dir: "next" | "prev"; from: number; to: number };

const TURN_MS = 700;
const WIDE = "(min-width: 1024px)";
const REDUCE = "(prefers-reduced-motion: reduce)";
function useMedia(q: string): boolean {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(q);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(q).matches,
    () => false
  );
}

// 책갈피: 다이어리마다 마지막으로 본 장 (이 기기에만 — 브라우저 저장소, 회원마다 따로). 첫 장(달력)이면 꽂지 않는다
const markKey = (uid: string) => `mustock.diary.mark:${uid}`;
function readMarks(uid: string): Record<string, string> {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(markKey(uid)) ?? "{}");
    return v && typeof v === "object" ? (v as Record<string, string>) : {};
  } catch {
    return {};
  }
}
function writeMark(uid: string, ym: string, key: string | undefined) {
  try {
    const marks = readMarks(uid);
    if (!key || key === "cal") delete marks[ym];
    else marks[ym] = key;
    localStorage.setItem(markKey(uid), JSON.stringify(marks));
  } catch {}
}

const ymLabel = (ym: string) => `${ym.slice(0, 4)}년 ${Number(ym.slice(5, 7))}월`;

export function Notebook() {
  const { entries, rounds, badges, fresh, plans, today, open, uid, editing, close, saved } = useDiaryPage();
  const wide = useMedia(WIDE);
  const reduce = useMedia(REDUCE);
  const thisYm = today.slice(0, 7);
  const [ym, setYm] = useState(thisYm);
  // 첫 화면은 책장. /diary?open=now (연말 결산의 '이번 달 다이어리')면 이번 달 다이어리를 바로 펼친다.
  // 기록하기·고치기로 오면 그 다이어리로 바로. 이 화면은 로그인 확인 뒤 브라우저에서만 그려져 주소를 바로 읽어도 된다
  const [shelf, setShelf] = useState(() => typeof window === "undefined" || new URLSearchParams(window.location.search).get("open") !== "now");
  const [at, setAt] = useState(0); // 지금 보는 장 (넓은 화면은 이 장이 든 펼친 면)
  const [flip, setFlip] = useState<Flip | null>(null);
  // 그 다이어리가 그려지면 펼칠 장 (연말 결산에서 '이번 달 다이어리'로 바로 왔으면 이번 달 책갈피 장)
  const [focus, setFocus] = useState<{ ym: string; key: string; scrap?: boolean } | null>(() => {
    const key = !shelf ? readMarks(uid)[thisYm] : undefined;
    return key ? { ym: thisYm, key } : null;
  });
  const [scrap, setScrap] = useState<string | null>(null); // 방금 스크랩한 기록 (티켓이 날아와 붙는다)
  const [sharing, setSharing] = useState<DiaryEntry | null>(null);
  const [importing, setImporting] = useState(false);
  // 내가 만든 다이어리 ('b_…'): 만들기·설정 창, 펼친 다이어리
  const [bookSheet, setBookSheet] = useState<{ edit?: string; picks?: string[] } | null>(null);
  const { books: customs, loaded: customsLoaded } = useCustomBooks(uid);
  const custom = isCustomId(ym) ? customs.get(ym) : undefined;

  // 이 다이어리에 든 기록: 달 다이어리는 그 달, 내가 만든 다이어리는 조건에 맞거나 담은 기록
  const monthEntries = useMemo(() => (custom ? bookEntries(entries, custom.book) : notebookEntries(entries, ym)), [entries, ym, custom]);
  // 자동 스티커 '이달의 한 편': 끝난 달 다이어리에만 (이번 달은 아직 정해지지 않았다)
  const bestId = useMemo(() => (!isCustomId(ym) && ym < thisYm ? monthBest(monthEntries) : undefined), [ym, thisYm, monthEntries]);
  // 넓은 화면에서 결산 장(뒷장)이 펼친 면 왼쪽에 혼자 남으면 오른쪽에 '한 달 마무리' 장을 붙인다 (마지막 펼친 면이 반쯤 비지 않게)
  const pages: Page[] = useMemo(() => {
    const mine = isCustomId(ym);
    const list: Page[] = [
      mine ? { key: "cover", kind: "cover" } : { key: "cal", kind: "cal" },
      ...monthEntries.map((e) => ({ key: e.id, kind: "entry" as const, entry: e })),
      ...(mine ? [] : [{ key: "write", kind: "write" as const }]),
      { key: "back", kind: "back" },
    ];
    if (wide && (list.length - 1) % 2 === 0) list.push({ key: "end", kind: "end" });
    return list;
  }, [monthEntries, wide, ym]);
  const last = pages.length - 1;
  const cur = Math.min(at, last);
  const curKey = pages[cur]?.key;
  useEffect(() => {
    if (!shelf && !flip) writeMark(uid, ym, curKey);
  }, [shelf, flip, uid, ym, curKey]);
  const unit = (i: number) => (wide ? Math.floor(i / 2) : i); // 펼친 면 번호

  // 장 넘기기: 같은 면이면 그냥, 다른 면이면 종이가 넘어간다 (쓰는 중·넘기는 중에는 넘기지 않는다)
  const turnTo = (to: number, animate = true) => {
    const t = Math.max(0, Math.min(last, to));
    if (unit(t) !== unit(cur) && animate && !reduce) setFlip({ dir: unit(t) > unit(cur) ? "next" : "prev", from: cur, to: t });
    setAt(t);
  };
  useEffect(() => {
    if (!flip) return;
    const t = setTimeout(() => setFlip(null), TURN_MS);
    return () => clearTimeout(t);
  }, [flip]);
  const locked = Boolean(editing);
  const step = (d: number) => {
    if (locked || flip) return;
    turnTo(wide ? (unit(cur) + d) * 2 : cur + d);
  };

  // 기록하기·고치기가 열리면: 그 기록이 든 다이어리의 그 장(고치기) 또는 빈 장(새 기록·예매)으로
  const [seenEditing, setSeenEditing] = useState(editing);
  if (editing !== seenEditing) {
    setSeenEditing(editing);
    if (editing) {
      const date = editing.entry?.date ?? editing.plan?.date ?? editing.date;
      const here = isCustomId(ym) && editing.entry && monthEntries.some((x) => x.id === editing.entry!.id);
      const target = here ? ym : date ? date.slice(0, 7) : isCustomId(ym) ? thisYm : ym;
      setShelf(false);
      setFocus({ ym: target, key: editing.entry?.id ?? "write" });
      if (target !== ym) {
        setYm(target);
        setAt(0);
      }
    }
  }
  // 방금 남긴 기록: 그 다이어리의 그 장을 펼치고 티켓을 스크랩한다 (저장 직후 아직 목록에 없으면 들어올 때까지 기다린다)
  const [pendingFresh, setPendingFresh] = useState<string | null>(null);
  const [seenFresh, setSeenFresh] = useState(fresh);
  if (fresh !== seenFresh) {
    setSeenFresh(fresh);
    if (fresh) setPendingFresh(fresh);
  }
  if (pendingFresh) {
    const e = entries.find((x) => x.id === pendingFresh);
    const p = !e ? plans.find((x) => x.id === pendingFresh) : undefined;
    if (e || p) {
      setPendingFresh(null);
      // 내가 만든 다이어리에서 고친 기록이 그대로 들어 있으면 그 다이어리에 머문다
      const stay = isCustomId(ym) && e && monthEntries.some((x) => x.id === e.id);
      const target = stay ? ym : (e ?? p)!.date.slice(0, 7);
      setFocus({ ym: target, key: e ? e.id : "cal", scrap: Boolean(e) });
      if (target !== ym) {
        setYm(target);
        setAt(0);
      }
    }
  }
  if (focus && focus.ym === ym) {
    const i = pages.findIndex((p) => p.key === focus.key);
    setFocus(null);
    if (focus.scrap) setScrap(focus.key);
    if (i >= 0 && i !== cur) turnTo(i, !shelf);
  }
  useEffect(() => {
    if (!scrap) return;
    const t = setTimeout(() => setScrap(null), 2400);
    return () => clearTimeout(t);
  }, [scrap]);

  // ← → 키 (글을 쓰는 중이거나 창이 열려 있으면 넘기지 않는다)
  const stepRef = useRef(step);
  useEffect(() => {
    stepRef.current = step;
  });
  useEffect(() => {
    if (shelf) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key !== "ArrowLeft" && ev.key !== "ArrowRight") return;
      const t = ev.target as HTMLElement;
      if (t.closest("input, textarea, select, [contenteditable], dialog, [data-sticker]")) return;
      stepRef.current(ev.key === "ArrowRight" ? 1 : -1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shelf]);

  // 내 다이어리들의 스티커·꾸민 제목 (책장 표지에도 제목이 보여서 한 번에)
  const { books, saveStickers, saveCover } = useNotebooks(uid);
  const docNow = custom ? custom.doc : books.get(ym);
  const stickers = docNow?.stickers ?? [];
  const cover = docNow?.cover ?? DEFAULT_COVER;
  const heading = custom ? custom.book.title : `${ymLabel(ym)} 다이어리`; // 꾸민 제목이 없을 때의 제목
  const workTitle = (key?: string) => (key ? entries.find((x) => workKey(x) === key)?.title : undefined);
  const describe = custom ? describeBook(custom.book, workTitle(custom.book.work)) : ymLabel(ym);
  const saveSt = (list: PlacedSticker[]) => (custom ? saveBookStickers(uid, ym, list) : saveStickers(ym, list));
  const saveCv = (c: NotebookCover) => (custom ? saveBookCover(uid, ym, c) : saveCover(ym, c));
  const openBook = (id: string, key?: string) => {
    setShelf(false);
    setTitling(false);
    setYm(id);
    setAt(0);
    const target = key ?? readMarks(uid)[id];
    if (target) setFocus({ ym: id, key: target });
  };
  // 뒷장 '이 작품 다이어리 만들기': 같은 작품만 고른 다이어리가 이미 있으면 그걸 펼친다
  const makeWorkBook = async (work: string, title: string) => {
    const same = [...customs.values()].find(({ book: b }) => b.mode === "rule" && b.work === work && !b.category && !b.actor && !b.from && !b.to);
    if (same) return openBook(same.book.id);
    try {
      openBook(await createBook(uid, { title: title.slice(0, 20), mode: "rule", work, picks: [], bookColor: BOOK_COLORS[(customs.size * 3) % BOOK_COLORS.length].value }));
    } catch {
      // 규칙 게시 전 등: 만들지 못하면 그대로
    }
  };
  // 펼친 내가 만든 다이어리가 지워졌으면 책장으로
  if (isCustomId(ym) && customsLoaded && !custom) {
    setYm(thisYm);
    setShelf(true);
  }
  const [titling, setTitling] = useState(false); // 제목 꾸미기 판
  // 스티커: 꾸미기를 켜면 고칠 사본(draft)을 만들고, '다 붙였어요'에 저장한다
  const [draft, setDraft] = useState<PlacedSticker[] | null>(null);
  const [armed, setArmed] = useState<StickerKind | null>(null);
  const [justStuck, setJustStuck] = useState<number | null>(null);
  const [saveError, setSaveError] = useState(false);
  const deco = draft !== null;
  const shown = draft ?? stickers;
  const startDeco = () => {
    setDraft(stickers);
    setArmed(null);
    setSaveError(false);
  };
  const endDeco = async (keep: boolean) => {
    if (keep && draft) {
      try {
        await saveSt(draft);
      } catch {
        setSaveError(true);
        return;
      }
    }
    setDraft(null);
    setArmed(null);
  };
  const place = (pageKey: string, x: number, y: number) => {
    if (!draft || !armed) return;
    const r = ((draft.length * 37) % 25) - 12; // 붙일 때마다 조금씩 다르게 비뚤게
    setDraft([...draft, { k: armed, p: pageKey, x: Math.round(x), y: Math.round(y), r }]);
    setJustStuck(draft.length);
  };

  // 폰: 옆으로 밀어 넘기기 (꾸미는 중·쓰는 중 제외)
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const onDown = (ev: ReactPointerEvent) => {
    swipe.current = ev.pointerType === "mouse" || deco || locked ? null : { x: ev.clientX, y: ev.clientY };
  };
  const onUp = (ev: ReactPointerEvent) => {
    const s = swipe.current;
    swipe.current = null;
    if (!s) return;
    const dx = ev.clientX - s.x;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(ev.clientY - s.y) * 1.5) step(dx < 0 ? 1 : -1);
  };

  const ctx: PageCtx = {
    ym,
    thisYm,
    today,
    entries,
    monthEntries,
    plans,
    rounds,
    badges,
    open,
    turnTo: (i) => !locked && turnTo(i),
    pageOf: (key) => pages.findIndex((p) => p.key === key),
    scrap,
    bestId,
    onShare: setSharing,
    editing,
    uid,
    close,
    saved,
    stickers: shown,
    deco,
    armed,
    justStuck,
    place,
    moveSticker: (i, x, y) => draft && setDraft(draft.map((s, k) => (k === i ? { ...s, x: Math.round(Math.max(0, Math.min(100, x))), y: Math.round(Math.max(0, Math.min(100, y))) } : s))),
    removeSticker: (i) => draft && setDraft(draft.filter((_, k) => k !== i)),
    custom: custom?.book,
    cover,
    describe,
    pickBooks: [...customs.values()].map((x) => x.book).filter((b) => b.mode === "pick"),
    openSettings: () => custom && setBookSheet({ edit: custom.book.id }),
    openNewBook: (picks) => setBookSheet({ picks }),
    makeWorkBook,
    workBookOf: (work) => [...customs.values()].find(({ book: b }) => b.mode === "rule" && b.work === work && !b.category && !b.actor && !b.from && !b.to)?.book.id,
  };
  const sheet = bookSheet && (
    <BookSheet
      uid={uid}
      entries={entries}
      book={bookSheet.edit ? customs.get(bookSheet.edit)?.book : undefined}
      preset={bookSheet.picks ? { mode: "pick", picks: bookSheet.picks } : undefined}
      // 새 다이어리는 만든 수만큼 책 색을 돌려 처음 색으로 (책장에 같은 색이 나란히 서지 않게)
      bookColor={bookSheet.edit ? customs.get(bookSheet.edit)?.doc.cover.book : BOOK_COLORS[(customs.size * 3) % BOOK_COLORS.length].value}
      onClose={() => setBookSheet(null)}
      onSaved={(id) => {
        setBookSheet(null);
        if (id !== ym) openBook(id);
      }}
      onDeleted={() => {
        setBookSheet(null);
        setYm(thisYm);
        setShelf(true);
      }}
    />
  );

  if (shelf) {
    return (
      <>
        <Shelf
          entries={entries}
          plans={plans}
          today={today}
          current={thisYm}
          books={books}
          customs={customs}
          uid={uid}
          onOpen={openBook}
          onNewBook={() => setBookSheet({})}
          onImport={() => setImporting(true)}
        />
        {importing && <ImportSheet entries={entries} today={today} onClose={() => setImporting(false)} />}
        {sheet}
        {/* 처음 안내: 기록이 하나도 없으면 책장에서 한 번 */}
        <DiaryTutorial />
      </>
    );
  }

  // 펼친 면: 넓은 화면은 [왼쪽, 오른쪽], 폰은 [한 장]
  const sides = (i: number): number[] => (wide ? [Math.floor(i / 2) * 2, Math.floor(i / 2) * 2 + 1] : [i]);
  const view = sides(cur);
  const range = wide ? `${view[0] + 1}${view[1] <= last ? `–${view[1] + 1}` : ""}` : `${cur + 1}`;

  return (
    <div {...(wide && { "data-wide": "" })} className="overflow-x-clip">
      {/* 머리 줄: 책장으로 · 이 다이어리 이름 · 꾸미기 · 기록하기 */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setShelf(true)}
          disabled={locked || deco}
          className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl border border-foreground/15 px-3 text-sm font-semibold hover:bg-foreground/[0.06] disabled:opacity-40"
        >
          <Library className="h-4 w-4" aria-hidden />
          책장
        </button>
        {/* 다이어리 제목: 누르면 제목 꾸미기 (글·모양·색). 꾸민 제목이면 아래에 몇 년 몇 월인지 작게 */}
        <h1 className="min-w-0 flex-1 text-center tracking-tight">
          <button
            type="button"
            onClick={() => setTitling(!titling)}
            disabled={locked || deco}
            aria-expanded={titling}
            aria-label={`${cover.title ?? heading} — 제목·책 색 꾸미기`}
            className="group mx-auto flex max-w-full flex-col items-center rounded-xl px-2 py-1 hover:bg-foreground/[0.05] disabled:hover:bg-transparent"
          >
            <span className="flex max-w-full items-center gap-1.5 text-lg sm:text-xl">
              <TitleArt cover={cover} text={cover.title ?? heading} className="truncate" />
              {ym === thisYm && !cover.title && <span className="shrink-0 text-xs font-semibold text-[#e0b75a]">이번 달</span>}
              <Pencil aria-hidden className="h-3.5 w-3.5 shrink-0 text-muted opacity-70 group-hover:opacity-100" />
            </span>
            {(cover.title || custom) && (
              <span className="max-w-full truncate text-xs font-medium text-muted">
                {custom ? describe : ymLabel(ym)}
                {ym === thisYm && <span className="ml-1 font-semibold text-[#e0b75a]">이번 달</span>}
              </span>
            )}
          </button>
        </h1>
        <button
          type="button"
          onClick={deco ? () => endDeco(true) : () => (setTitling(false), startDeco())}
          disabled={locked}
          aria-pressed={deco}
          className={`flex h-11 shrink-0 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold disabled:opacity-40 ${deco ? "bg-[#e0b75a] text-[#17130d]" : "border border-foreground/15 hover:bg-foreground/[0.06]"}`}
        >
          <Sticker className="h-4 w-4" aria-hidden />
          {deco ? "다 붙였어요" : "꾸미기"}
        </button>
        <button
          type="button"
          onClick={() => open({})}
          disabled={locked || deco}
          className="hidden h-11 shrink-0 items-center gap-1.5 rounded-xl border border-[#e0b75a]/50 px-4 font-semibold text-[#e0b75a] hover:bg-[#e0b75a]/10 disabled:opacity-40 md:flex"
        >
          <Plus className="h-4 w-4" aria-hidden />
          기록하기
        </button>
      </div>

      {/* 다이어리: 화면 높이에 맞춘 책 한 권 (머리글·머리 줄만 빼고). 넘기기 버튼·쪽수는 책 아래 여백 안에,
          제목 꾸미기·스티커 판은 책 위에 떠 있다 — 판을 열어도 책이 화면 밖으로 밀리지 않게 */}
      <div
        className={`nb-book relative mx-auto mt-3 ${wide ? "grid grid-cols-2" : ""} h-[max(400px,calc(100dvh-17rem))] md:h-[max(360px,calc(100dvh-14.5rem))]`}
        onPointerDown={onDown}
        onPointerUp={onUp}
        onPointerCancel={() => (swipe.current = null)}
      >
        {!flip ? (
          view.map((i, k) => <PaperPage key={pages[i]?.key ?? `blank${k}`} page={pages[i]} side={wide ? (k === 0 ? "left" : "right") : "single"} ctx={ctx} />)
        ) : (
          <FlipLayer flip={flip} wide={wide} pages={pages} sides={sides} ctx={ctx} />
        )}

        {/* 제목·책 색 꾸미기 판: 책 위 오른쪽(폰은 위쪽 전체)에 떠 있다 */}
        {titling && !deco && !locked && (
          <div className="absolute inset-x-2 top-2 z-30 max-h-[calc(100%-1rem)] overflow-y-auto overscroll-contain rounded-2xl shadow-[0_16px_40px_rgb(0_0_0/0.6)] sm:left-auto sm:right-3 sm:w-[26rem] [&>section]:mt-0">
            <TitleEditor
              key={ym}
              cover={cover}
              ym={ym}
              fallback={heading}
              onCancel={() => setTitling(false)}
              onSave={async (c) => {
                await saveCv(c);
                setTitling(false);
              }}
            />
          </div>
        )}

        {/* 스티커 판: 책 아래쪽에 떠 있다. 고르고 붙일 곳을 누른다 */}
        {deco && (
          <div className="absolute inset-x-2 bottom-2 z-30 rounded-2xl border border-[#e0b75a]/30 bg-[#17130d]/95 p-3 shadow-[0_-8px_30px_rgb(0_0_0/0.5)] backdrop-blur">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold" role="status">
                {saveError ? "스티커를 저장하지 못했어요. 다시 눌러 주세요." : armed ? `‘${STICKER_NAME[armed]}’ 스티커를 붙일 곳을 다이어리에서 눌러요` : "붙일 스티커를 골라요. 붙인 스티커는 끌어서 옮기고 ×로 떼요."}
              </p>
              <button type="button" onClick={() => endDeco(false)} className="flex h-9 items-center rounded-lg border border-foreground/15 px-3 text-sm font-semibold text-muted hover:text-foreground pointer-coarse:h-11">
                그만두기
              </button>
            </div>
            <ul className="mt-2 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]" aria-label="스티커">
              {STICKER_KINDS.map((k) => (
                <li key={k} className="shrink-0">
                  <button
                    type="button"
                    aria-pressed={armed === k}
                    aria-label={`${STICKER_NAME[k]} 스티커`}
                    onClick={() => {
                      // 키보드로 이미 고른 스티커를 한 번 더 누르면 지금 장 가운데에 붙인다
                      if (armed === k) place(pages[view[0]].key, 50, 45);
                      else setArmed(k);
                    }}
                    className={`flex h-14 min-w-14 items-center justify-center rounded-xl px-2 ${armed === k ? "bg-[#e0b75a]/20 ring-2 ring-[#e0b75a]" : "hover:bg-foreground/[0.06]"}`}
                  >
                    <StickerArt kind={k} />
                  </button>
                </li>
              ))}
            </ul>
          </div>

        )}

        {/* 넘기기: 책 아래 여백 안의 앞·뒤 버튼과 쪽수 (쓰는 중·꾸미는 중에는 숨긴다 — 쓰는 칸의 저장 줄을 가리지 않게) */}
        {!deco && !locked && (
          <nav aria-label="다이어리 넘기기" className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-center justify-between gap-2 px-2 pb-2">
            <button
              type="button"
              onClick={() => step(-1)}
              disabled={unit(cur) === 0}
              aria-label="앞 장"
              className="pointer-events-auto flex h-10 items-center gap-0.5 rounded-full bg-black/40 pl-2 pr-3 text-sm font-semibold backdrop-blur hover:bg-black/60 disabled:invisible pointer-coarse:h-11"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden />앞 장
            </button>
            <p aria-live="polite" className="rounded-full bg-black/40 px-3 py-1 text-xs tabular-nums text-muted backdrop-blur">
              {range} / {pages.length}쪽
            </p>
            <button
              type="button"
              onClick={() => step(1)}
              disabled={unit(cur) === unit(last)}
              aria-label="다음 장"
              className="pointer-events-auto flex h-10 items-center gap-0.5 rounded-full bg-black/40 pl-3 pr-2 text-sm font-semibold backdrop-blur hover:bg-black/60 disabled:invisible pointer-coarse:h-11"
            >
              다음 장<ChevronRight className="h-5 w-5" aria-hidden />
            </button>
          </nav>
        )}
      </div>

      {sharing && <TicketShareSheet e={sharing} round={rounds.get(sharing.id) ?? 1} badge={badges.get(sharing.id)} no={bookNo(entries, sharing.id)} onClose={() => setSharing(null)} />}
    </div>
  );
}

// 넘어가는 종이 한 장: 아래에는 넘긴 뒤의 면을 깔고, 그 위로 넘어가는 장의 앞·뒤를 그린다 (넘기는 동안은 모두 읽기만 — 칸·버튼 없이)
function FlipLayer({ flip, wide, pages, sides, ctx }: { flip: Flip; wide: boolean; pages: Page[]; sides: (i: number) => number[]; ctx: PageCtx }) {
  const ghost = { ...ctx, ghost: true };
  const P = (i: number, side: Side) => <PaperPage page={pages[i]} side={side} ctx={ghost} />;
  const [fl, fr] = sides(flip.from);
  const [tl, tr] = sides(flip.to);
  if (!wide) {
    return (
      <>
        {P(flip.dir === "next" ? flip.to : flip.from, "single")}
        <div inert aria-hidden className={`nb-leaf inset-0 origin-left ${flip.dir === "next" ? "nb-turn-next" : "nb-turn-in"}`}>
          <div className="nb-face">{P(flip.dir === "next" ? flip.from : flip.to, "single")}</div>
          <div className="nb-face nb-face-back nb-paper rounded-2xl" />
        </div>
      </>
    );
  }
  return (
    <>
      {flip.dir === "next" ? P(fl, "left") : P(tl, "left")}
      {flip.dir === "next" ? P(tr, "right") : P(fr, "right")}
      <div inert aria-hidden className={`nb-leaf top-0 bottom-0 w-1/2 ${flip.dir === "next" ? "left-1/2 origin-left nb-turn-next" : "left-0 origin-right nb-turn-prev"}`}>
        <div className="nb-face">{flip.dir === "next" ? P(fr, "right") : P(fl, "left")}</div>
        <div className="nb-face nb-face-back">{flip.dir === "next" ? P(tl, "left") : P(tr, "right")}</div>
      </div>
    </>
  );
}

type Side = "left" | "right" | "single";
interface PageCtx {
  ym: string;
  thisYm: string;
  today: string;
  entries: DiaryEntry[];
  monthEntries: DiaryEntry[];
  plans: DiaryPlan[];
  rounds: Map<string, number>;
  badges: Map<string, string>;
  open: ReturnType<typeof useDiaryPage>["open"];
  turnTo: (i: number) => void;
  pageOf: (key: string) => number;
  scrap: string | null;
  bestId?: string; // 이달의 한 편 (끝난 달)
  onShare: (e: DiaryEntry) => void;
  editing: ReturnType<typeof useDiaryPage>["editing"];
  uid: string;
  close: () => void;
  saved: ReturnType<typeof useDiaryPage>["saved"];
  stickers: PlacedSticker[];
  deco: boolean;
  armed: StickerKind | null;
  justStuck: number | null;
  place: (pageKey: string, x: number, y: number) => void;
  moveSticker: (i: number, x: number, y: number) => void;
  removeSticker: (i: number) => void;
  ghost?: boolean; // 넘어가는 중인 종이: 읽기만
  custom?: CustomBook; // 내가 만든 다이어리면
  cover: NotebookCover;
  describe: string; // 내가 만든 다이어리의 조건을 말로
  pickBooks: CustomBook[]; // 직접 담는 다이어리들 (기록 장의 '담기')
  openSettings: () => void;
  openNewBook: (picks?: string[]) => void;
  makeWorkBook: (work: string, title: string) => void;
  workBookOf: (work: string) => string | undefined;
}

// 다이어리 한 장: 줄 노트 종이 + 장 번호 + 붙인 스티커
function PaperPage({ page, side, ctx }: { page?: Page; side: Side; ctx: PageCtx }) {
  const round = side === "left" ? "rounded-l-2xl" : side === "right" ? "rounded-r-2xl" : "rounded-2xl";
  return (
    <div className={`nb-paper nb-${side} relative h-full min-w-0 overflow-hidden ${round}`}>
      {page && (
        <div className={`h-full overflow-y-auto overscroll-contain px-4 pt-4 [scrollbar-width:thin] sm:px-6 ${ctx.editing && !ctx.ghost ? "pb-4" : "pb-14"} ${side === "left" ? "sm:pr-8" : side === "right" ? "sm:pl-8" : ""}`}>
          {page.kind === "cal" && <CalendarPage ctx={ctx} />}
          {page.kind === "cover" && <CoverPage ctx={ctx} />}
          {page.kind === "entry" && page.entry && <EntryPage e={page.entry} ctx={ctx} />}
          {page.kind === "write" && <WritePage ctx={ctx} />}
          {page.kind === "back" && <BackPage ctx={ctx} />}
          {page.kind === "end" && <EndPage ctx={ctx} />}
        </div>
      )}
      {page && <StickerLayer pageKey={page.key} ctx={ctx} />}
    </div>
  );
}

// 붙인 스티커 층: 평소에는 꾸밈(누를 수 없음), 꾸미는 중에는 눌러서 붙이고 끌어서 옮기고 ×로 뗀다
function StickerLayer({ pageKey, ctx }: { pageKey: string; ctx: PageCtx }) {
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{ i: number; id: number } | null>(null);
  const live = ctx.deco && !ctx.ghost;
  const list = ctx.stickers.map((s, i) => ({ s, i })).filter((x) => x.s.p === pageKey);
  const pos = (ev: { clientX: number; clientY: number }) => {
    const r = ref.current!.getBoundingClientRect();
    return { x: ((ev.clientX - r.left) / r.width) * 100, y: ((ev.clientY - r.top) / r.height) * 100 };
  };
  return (
    <div
      ref={ref}
      // 스티커를 골라 둔 동안만 장 전체가 눌린다 (붙일 곳). 붙인 스티커 버튼은 꾸미는 동안 늘 눌린다 (pointer-events-auto)
      className={`absolute inset-0 ${live && ctx.armed ? "cursor-copy" : "pointer-events-none"}`}
      onClick={(ev) => {
        if (!live || !ctx.armed || ev.target !== ev.currentTarget) return;
        const p = pos(ev);
        ctx.place(pageKey, p.x, p.y);
      }}
    >
      {list.map(({ s, i }) => {
        const style: CSSProperties = { left: `${s.x}%`, top: `${s.y}%`, transform: `translate(-50%, -50%) rotate(${s.r}deg)` };
        if (!live) {
          return (
            <span key={i} aria-hidden className="absolute" style={style}>
              <StickerArt kind={s.k} />
            </span>
          );
        }
        return (
          <span key={i} className="pointer-events-auto absolute" style={style}>
            <button
              type="button"
              data-sticker
              aria-label={`${STICKER_NAME[s.k]} 스티커 — 화살표로 옮기고 Delete 로 떼요`}
              className={`block touch-none cursor-grab rounded-lg outline-offset-2 active:cursor-grabbing ${ctx.justStuck === i ? "nb-stick" : ""}`}
              onPointerDown={(ev) => {
                ev.stopPropagation();
                ev.currentTarget.setPointerCapture(ev.pointerId);
                drag.current = { i, id: ev.pointerId };
              }}
              onPointerMove={(ev) => {
                if (drag.current?.i !== i) return;
                const p = pos(ev);
                ctx.moveSticker(i, p.x, p.y);
              }}
              onPointerUp={() => (drag.current = null)}
              onKeyDown={(ev) => {
                const d = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] }[ev.key];
                if (d) {
                  ev.preventDefault();
                  ctx.moveSticker(i, s.x + d[0], s.y + d[1]);
                } else if (ev.key === "Delete" || ev.key === "Backspace") {
                  ev.preventDefault();
                  ctx.removeSticker(i);
                }
              }}
            >
              <StickerArt kind={s.k} />
            </button>
            <button
              type="button"
              onClick={() => ctx.removeSticker(i)}
              aria-label={`${STICKER_NAME[s.k]} 스티커 떼기`}
              className="absolute -right-3 -top-3 flex h-6 w-6 items-center justify-center rounded-full bg-background text-foreground shadow ring-1 ring-foreground/20 pointer-coarse:h-8 pointer-coarse:w-8"
            >
              <X className="h-3.5 w-3.5" aria-hidden />
            </button>
          </span>
        );
      })}
    </div>
  );
}

// ── 첫 장: 이달 달력 ──
function CalendarPage({ ctx }: { ctx: PageCtx }) {
  const { ym, today, monthEntries, plans, badges } = ctx;
  const [y, m] = ym.split("-").map(Number);
  const cells = monthCells(y, m);
  const days = useMemo(() => byDate(monthEntries), [monthEntries]);
  const monthPlans = useMemo(() => sortPlans(plans.filter((p) => p.date.startsWith(ym)), today), [plans, ym, today]);
  const planDays = useMemo(() => {
    const map = new Map<string, DiaryPlan[]>();
    for (const p of monthPlans) map.set(p.date, [...(map.get(p.date) ?? []), p]);
    return map;
  }, [monthPlans]);
  const works = new Set(monthEntries.map(workKey)).size;
  const rows = Math.ceil(cells.length / 7);
  const ghost = ctx.ghost;
  return (
    <div className="flex h-full min-h-[320px] flex-col">
      <div className="flex items-end justify-between gap-2">
        <h2 className="flex items-baseline gap-2">
          <span className="font-[family-name:var(--font-ticket)] text-5xl leading-none text-[#e0b75a]">{m}</span>
          <span className="text-sm font-semibold text-muted">{y} · 이달의 달력</span>
        </h2>
        <p className="text-right text-sm text-muted">
          {monthEntries.length ? (
            <>
              <span className="font-bold tabular-nums text-foreground">{monthEntries.length}</span>번 객석에 · 작품 {works}편
            </>
          ) : (
            "아직 빈 달이에요"
          )}
        </p>
      </div>
      <div className="mt-3 grid grid-cols-7 text-center text-xs text-muted" aria-hidden>
        {"일월화수목금토".split("").map((d, i) => (
          <span key={d} className={i === 0 ? "text-[#d4949a]" : ""}>
            {d}
          </span>
        ))}
      </div>
      <div className="mt-1 grid flex-1 grid-cols-7 border-t border-foreground/15" style={{ gridTemplateRows: `repeat(${rows}, minmax(2.75rem, 1fr))` }}>
        {cells.map((date, i) => {
          if (!date) return <span key={i} className="border-b border-foreground/10" />;
          const list = days.get(date) ?? [];
          const dayPlans = planDays.get(date) ?? [];
          const d = Number(date.slice(8));
          const top = list.some((e) => e.rating === 10);
          const badge = list.map((e) => badges.get(e.id)).find(Boolean);
          const titles = [...list.map((e) => ({ t: e.title, seen: true })), ...dayPlans.map((p) => ({ t: p.title, seen: false }))].slice(0, 2);
          const label = `${date === today ? "오늘, " : ""}${dayLabel(date)}${list.length ? `, ${list.length}번 관람 · ${list.map((e) => e.title).join(", ")} — 눌러서 그 장으로` : ""}${dayPlans.length ? `, 예매 ${dayPlans.map((p) => p.title).join(", ")}` : ""}${list.length + dayPlans.length ? "" : date > today ? ", 눌러서 예매 남기기" : ", 눌러서 이 날로 기록"}`;
          return (
            <button
              key={date}
              type="button"
              tabIndex={ghost ? -1 : undefined}
              aria-label={label}
              onClick={() => (list.length ? ctx.turnTo(ctx.pageOf(list[0].id)) : dayPlans.length ? ctx.open({ plan: dayPlans[0] }) : ctx.open({ date }))}
              className="relative flex min-w-0 flex-col items-center gap-0.5 overflow-hidden border-b border-foreground/10 pt-1 hover:bg-foreground/[0.05]"
            >
              <span className={`relative text-xs tabular-nums ${date === today ? "font-extrabold text-[#e0b75a]" : list.length ? "font-semibold" : "text-muted"}`}>
                {d}
                {date === today && <TodayCircle className="pointer-events-none absolute left-1/2 top-1/2 h-[24px] w-[34px] -translate-x-1/2 -translate-y-1/2" />}
              </span>
              {list.length > 0 ? (
                <span aria-hidden className="relative flex h-5 w-5 items-center justify-center rounded-full bg-[#e0b75a] text-[11px] font-extrabold text-[#17130d]">
                  {list.length > 1 && list.length}
                  {top && <StarSticker className="pointer-events-none absolute -right-3 -top-2.5 h-4 w-4 rotate-12" />}
                  {badge && <HeartSticker className="pointer-events-none absolute -bottom-1.5 -left-3 h-4 w-4 -rotate-12" />}
                </span>
              ) : (
                dayPlans.length > 0 && <span aria-hidden className="h-5 w-5 rounded-full border-[1.5px] border-dashed border-[#e0b75a]" />
              )}
              {titles.map((t, k) => (
                <span key={k} aria-hidden className={`block w-full truncate px-0.5 text-[11px] leading-tight ${t.seen ? "font-semibold" : "text-muted"}`}>
                  {t.t}
                </span>
              ))}
            </button>
          );
        })}
      </div>
      {monthPlans.length > 0 && (
        <div className="mt-3">
          <h3 className="text-xs font-semibold text-muted">이달 예매 · {monthPlans.length}편</h3>
          <ul className="mt-1 flex flex-wrap gap-1.5">
            {monthPlans.slice(0, 4).map((p) => {
              const left = daysUntil(p.date, today);
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    tabIndex={ghost ? -1 : undefined}
                    onClick={() => ctx.open({ plan: p })}
                    className="flex h-9 max-w-[14rem] items-center gap-1.5 rounded-full border border-dashed border-[#e0b75a]/60 px-3 text-xs pointer-coarse:h-11"
                  >
                    <span className="font-bold tabular-nums text-[#e0b75a]">{left > 0 ? `D-${left}` : left === 0 ? "오늘" : "기록하기"}</span>
                    <span className="truncate">{p.title}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <p className="mt-2 text-xs text-muted [@media(max-height:760px)]:hidden">본 날을 누르면 그 장으로 넘어가고, 빈 날을 누르면 그 날짜로 새 장에 써요.</p>
    </div>
  );
}

// ── 기록 한 장: 티켓을 스크랩하고, 그날 메모를 줄에 적어 둔다. 고치기를 누르면 이 장이 그대로 쓰는 칸이 된다 ──
function EntryPage({ e, ctx }: { e: DiaryEntry; ctx: PageCtx }) {
  if (!ctx.ghost && ctx.editing?.entry?.id === e.id) return <Writer ctx={ctx} />;
  const [y, m, d] = e.date.split("-").map(Number);
  const dow = "일월화수목금토"[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  const grade = seatGrade(e.seat);
  const round = ctx.rounds.get(e.id) ?? 1;
  const fresh = !ctx.ghost && ctx.scrap === e.id;
  const best = ctx.bestId === e.id;
  const badge = ctx.badges.get(e.id);
  return (
    <article aria-label={`${dayLabel(e.date)} ${e.title} ${round}회차${best ? ", 이달의 한 편" : ""}`}>
      <header className="flex items-baseline justify-between gap-2">
        <h2 className="font-bold">
          {m}월 {d}일 <span className="font-normal text-muted">({dow}){e.time && ` ${e.time}`}</span>
        </h2>
        {!ctx.ghost && !ctx.deco && (
          <span className="-mr-2 flex items-center">
            <button type="button" onClick={() => ctx.onShare(e)} className="hit-44 flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm text-muted hover:text-foreground">
              <Share2 className="h-4 w-4" aria-hidden />
              <span className="max-sm:sr-only">티켓 그림</span>
            </button>
            <PickMenu e={e} ctx={ctx} />
            <button type="button" onClick={() => ctx.open({ entry: e })} className="hit-44 flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm font-semibold hover:bg-foreground/[0.06]">
              <Pencil className="h-4 w-4" aria-hidden />
              고치기
            </button>
          </span>
        )}
      </header>
      {/* 스크랩한 티켓: 살짝 비뚤게, 양 끝을 마스킹 테이프로 */}
      <div className={`relative mx-1 mt-4 -rotate-[1.2deg] ${fresh ? "nb-scrap" : ""}`}>
        <span aria-hidden className="nb-tape absolute -left-3 -top-2.5 z-10 h-5 w-14 -rotate-[24deg]" />
        <span aria-hidden className="nb-tape absolute -right-3 -top-2.5 z-10 h-5 w-14 rotate-[20deg]" />
        {/* 자동 스티커 (저장하지 않고 기록에서 센다): 끝난 달의 이달의 한 편 금빛 도장 · 기념 도장이 찍힌 장의 하트 */}
        {best && (
          <span aria-hidden className="nb-sticker pointer-events-none absolute -bottom-11 right-0 z-20 rotate-[-10deg]">
            <span className="flex h-[58px] w-[58px] flex-col items-center justify-center rounded-full border-2 border-dashed border-[#17130d]/40 bg-[#e0b75a] text-center font-extrabold leading-[1.05] text-[#17130d]">
              <span className="text-[11px]">이달의</span>
              <span className="text-[15px]">한 편</span>
            </span>
          </span>
        )}
        {badge && <HeartSticker className="nb-sticker pointer-events-none absolute -bottom-3 left-3 z-20 h-9 w-9 -rotate-12" />}
        <div className="drop-shadow-[0_6px_10px_rgba(0,0,0,0.45)]">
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
              </>
            }
            tags={e.tags}
            badge={badge}
            round={round}
            date={`${String(m).padStart(2, "0")}.${String(d).padStart(2, "0")}`}
            when={[dow, e.time].filter(Boolean).join(" ")}
          />
        </div>
      </div>
      {/* 내가 올린 사진: 폴라로이드처럼 테이프로 붙이고, 메모가 옆으로 흐른다. 누르면 크게 */}
      {(e.thumb ?? e.photo) && <Polaroid e={e} ctx={ctx} />}
      {/* 줄 위에 적은 것: 별점 · 티켓값 · 메모 */}
      <dl className="nb-lines mt-6 text-[15px]">
        {e.rating !== undefined && (
          <div className="flex items-center gap-2">
            <dt className="text-sm text-muted">별점</dt>
            <dd>
              <Stars rating={e.rating} className="" />
            </dd>
          </div>
        )}
        {e.price !== undefined && (
          <div className="flex items-center gap-2">
            <dt className="text-sm text-muted">티켓값</dt>
            <dd className="tabular-nums">{won(e.price)}</dd>
          </div>
        )}
        <div>
          <dt className="sr-only">메모</dt>
          <dd className={`whitespace-pre-wrap [overflow-wrap:anywhere] ${e.memo ? "font-[family-name:var(--font-hand)] text-[22px] leading-[1.45] text-foreground/95" : "text-muted"}`}>
            {e.memo || "남긴 메모가 없어요. 고치기를 눌러 그날의 기억을 적어 보세요."}
          </dd>
        </div>
      </dl>
    </article>
  );
}

// 기록 장의 폴라로이드: 작은 썸네일을 붙여 두고, 누르면 큰 사진을 받아 크게 본다
function Polaroid({ e, ctx }: { e: DiaryEntry; ctx: PageCtx }) {
  const [big, setBig] = useState<string | null>(null);
  const [opening, setOpening] = useState(false);
  const src = (e.thumb ?? e.photo)!;
  const view = async () => {
    setOpening(true);
    setBig((await loadEntryPhoto(ctx.uid, e).catch(() => undefined)) ?? src);
    setOpening(false);
  };
  const frame = (
    <span className="relative block rotate-[2.5deg] bg-[#f4efe6] p-1.5 pb-6 shadow-[0_8px_16px_rgba(0,0,0,0.5)]">
      <span aria-hidden className="nb-tape absolute -top-2.5 left-1/2 z-10 h-5 w-12 -translate-x-1/2 -rotate-3" />
      {/* eslint-disable-next-line @next/next/no-img-element -- 직접 올린 사진(data URL) 썸네일 */}
      <img src={src} alt="" className="block aspect-[4/5] w-full bg-[#2a251d] object-cover" />
      <span aria-hidden className="absolute inset-x-0 bottom-1 text-center text-[11px] font-semibold text-[#17130d]/70">
        {e.date.slice(5).replace("-", ".")}
      </span>
    </span>
  );
  return (
    <>
      {ctx.ghost ? (
        <span className="float-right ml-4 mt-6 block w-[38%] max-w-[150px]">{frame}</span>
      ) : (
        <button
          type="button"
          onClick={view}
          aria-label={`${e.title} 사진 크게 보기`}
          aria-busy={opening}
          className="float-right ml-4 mt-6 block w-[38%] max-w-[150px] rounded-sm transition-transform hover:-translate-y-0.5"
        >
          {frame}
        </button>
      )}
      {big && (
        <Sheet label="사진 크게 보기" onClose={() => setBig(null)} center>
          <div className="rounded-2xl bg-background p-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- 직접 올린 사진(data URL) */}
            <img src={big} alt={`${e.title} 관람 사진`} className="max-h-[75dvh] w-full rounded-lg object-contain" />
            <button type="button" onClick={() => setBig(null)} className="mt-2 h-11 w-full rounded-xl border border-foreground/15 font-semibold hover:bg-foreground/[0.06]">
              닫기
            </button>
          </div>
        </Sheet>
      )}
    </>
  );
}

// ── 내가 만든 다이어리의 첫 장: 표지 (이름 · 조건 · 담긴 장 수와 기간 · 설정) ──
function CoverPage({ ctx }: { ctx: PageCtx }) {
  const b = ctx.custom;
  if (!b) return null;
  const list = ctx.monthEntries;
  const dot = (d: string) => d.replaceAll("-", ".");
  return (
    <div className="flex h-full min-h-[320px] flex-col items-center justify-center text-center">
      <p className="text-sm font-semibold text-muted">내가 만든 다이어리 · {b.mode === "rule" ? "조건으로 채우기" : "직접 골라 담기"}</p>
      <h2 className="mt-4 max-w-full px-2 text-3xl">
        <TitleArt cover={ctx.cover} text={ctx.cover.title ?? b.title} className="[overflow-wrap:anywhere]" />
      </h2>
      <p className="mt-3 max-w-xs text-sm text-muted">{ctx.describe}</p>
      <p className="mt-6">
        <span className="font-[family-name:var(--font-ticket)] text-[44px] leading-none tabular-nums text-[#e0b75a]">{list.length}</span>
        <span className="ml-1 text-muted">장</span>
      </p>
      {list.length > 0 ? (
        <p className="mt-1 text-sm tabular-nums text-muted">
          {dot(list[0].date)} ~ {dot(list[list.length - 1].date)}
        </p>
      ) : (
        <p className="mt-2 max-w-xs text-sm text-muted">{b.mode === "pick" ? "기록 장의 '담기'로 이 다이어리에 기록을 넣어요." : "조건에 맞는 기록이 생기면 여기에 저절로 쌓여요."}</p>
      )}
      {!ctx.ghost && !ctx.deco && (
        <button type="button" onClick={ctx.openSettings} className="mt-6 flex h-11 items-center gap-1.5 rounded-xl border border-foreground/15 px-4 text-sm font-semibold hover:bg-foreground/[0.06]">
          <Settings2 className="h-4 w-4" aria-hidden />
          다이어리 설정
        </button>
      )}
    </div>
  );
}

// 기록 장의 '담기': 직접 담는 다이어리에 이 기록을 넣거나 뺀다 (없으면 새로 만들기)
function PickMenu({ e, ctx }: { e: DiaryEntry; ctx: PageCtx }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  return (
    <span className="relative">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="hit-44 flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm text-muted hover:text-foreground">
        <BookPlus className="h-4 w-4" aria-hidden />
        <span className="max-sm:sr-only">담기</span>
      </button>
      {open && (
        <span className="absolute right-0 top-full z-30 mt-1 block w-64 rounded-xl border border-foreground/15 bg-[#17130d] p-2 text-left shadow-[0_12px_30px_rgb(0_0_0/0.6)]">
          <span className="block px-2 pb-1 text-xs font-semibold text-muted">직접 담는 다이어리</span>
          {ctx.pickBooks.map((b) => {
            const on = b.picks.includes(e.id);
            return (
              <button
                key={b.id}
                type="button"
                aria-pressed={on}
                disabled={busy === b.id}
                onClick={async () => {
                  setBusy(b.id);
                  try {
                    await setBookPick(ctx.uid, b.id, e.id, !on);
                  } catch {
                    // 규칙 게시 전 등: 그대로 둔다
                  }
                  setBusy(null);
                }}
                className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-left text-sm hover:bg-foreground/[0.06] disabled:opacity-50"
              >
                <span aria-hidden className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${on ? "border-[#e0b75a] bg-[#e0b75a] text-[#17130d]" : "border-foreground/30"}`}>
                  {on && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                </span>
                <span className="min-w-0 flex-1 truncate">{b.title}</span>
              </button>
            );
          })}
          {!ctx.pickBooks.length && <span className="block px-2 py-2 text-sm text-muted">직접 담는 다이어리가 아직 없어요.</span>}
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              ctx.openNewBook([e.id]);
            }}
            className="mt-1 flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-left text-sm font-semibold text-[#e0b75a] hover:bg-foreground/[0.06]"
          >
            <Plus className="h-4 w-4" aria-hidden />이 기록으로 새 다이어리 만들기
          </button>
        </span>
      )}
    </span>
  );
}

// ── 빈 장: 새 기록을 여기에 바로 쓴다 ──
function WritePage({ ctx }: { ctx: PageCtx }) {
  const e = ctx.editing;
  if (!ctx.ghost && e && !e.entry) return <Writer ctx={ctx} />;
  const future = ctx.ym > ctx.thisYm;
  return (
    <div className="flex h-full min-h-[300px] flex-col items-center justify-center text-center">
      {/* eslint-disable-next-line @next/next/no-img-element -- 한 장짜리 정적 손그림 (글자는 화면 글로) */}
      <img src="/diary/empty.webp" width={480} height={356} alt="" loading="lazy" className="h-auto w-[160px] opacity-90" />
      <p className="mt-3 font-bold">{ctx.monthEntries.length ? "다음 장이 비어 있어요" : `${Number(ctx.ym.slice(5, 7))}월 첫 장을 채워 볼까요?`}</p>
      <p className="mt-1 max-w-xs text-sm text-muted">작품 이름과 날짜만 적어도 티켓 한 장이 이 다이어리에 스크랩돼요. 같은 작품을 또 보면 회차가 올라가요.</p>
      {!ctx.ghost && !ctx.deco && (
        <button type="button" onClick={() => ctx.open({})} className="mt-4 inline-flex h-11 items-center gap-1.5 rounded-xl bg-accent px-5 font-semibold text-background hover:opacity-90">
          <Pencil className="h-4 w-4" aria-hidden />
          {future ? "예매 적어 두기" : "여기에 쓰기"}
        </button>
      )}
    </div>
  );
}

// 다이어리 장 안에 펼친 기록 칸 (기록하기·고치기·예매)
function Writer({ ctx }: { ctx: PageCtx }) {
  const e = ctx.editing!;
  return (
    <EntrySheet
      inline
      uid={ctx.uid}
      entries={ctx.entries}
      entry={e.entry}
      round={e.entry && ctx.rounds.get(e.entry.id)}
      badge={e.entry && ctx.badges.get(e.entry.id)}
      plan={e.plan}
      startWork={e.work}
      startSearch={e.search}
      defaultDate={e.date ?? (ctx.custom ? defaultEntryDate(ctx.today) : notebookDefaultDate(ctx.ym, defaultEntryDate(ctx.today)))}
      today={ctx.today}
      onClose={ctx.close}
      onSaved={ctx.saved}
    />
  );
}

// ── 한 달 마무리 (넓은 화면에서 뒷장 옆에): 이달의 한 편 포스터 · 티켓·스티커 수 · 손글씨 맺음말 ──
function EndPage({ ctx }: { ctx: PageCtx }) {
  const { ym, thisYm, monthEntries, custom } = ctx;
  const m = Number(ym.slice(5, 7));
  // 끝난 달은 '이달의 한 편', 이번 달은 지금까지 별점이 가장 높은 기록
  const bestId = ctx.bestId ?? monthBest(monthEntries);
  const best = monthEntries.find((e) => e.id === bestId);
  const stickerCount = ctx.stickers.length;
  const ongoing = ym >= thisYm;
  return (
    <div className="flex h-full min-h-[320px] flex-col items-center justify-center text-center">
      <p className="text-sm font-semibold text-muted">{custom ? custom.title : ongoing ? `${m}월, 아직 쓰는 중` : `${m}월을 닫으며`}</p>
      {best ? (
        <>
          <div className="relative mt-4 h-[180px] w-[120px] rotate-[2deg] bg-[#f4efe6] p-1.5 pb-6 shadow-[0_10px_20px_rgb(0_0_0/0.5)]">
            <span aria-hidden className="nb-tape absolute -top-2.5 left-1/2 z-10 h-5 w-12 -translate-x-1/2 -rotate-3" />
            <span className="block h-full w-full overflow-hidden">
              <Poster e={best} size="lg" />
            </span>
            <span aria-hidden className="nb-sticker absolute -bottom-4 -right-6 rotate-[-10deg]">
              <span className="flex h-[52px] w-[52px] flex-col items-center justify-center rounded-full border-2 border-dashed border-[#17130d]/40 bg-[#e0b75a] font-extrabold leading-[1.05] text-[#17130d]">
                <span className="text-[11px]">이달의</span>
                <span className="text-[13px]">한 편</span>
              </span>
            </span>
          </div>
          <p className="mt-6 max-w-[16rem] truncate text-lg font-bold">{best.title}</p>
          {best.rating !== undefined && <Stars rating={best.rating} className="mt-1 justify-center" />}
        </>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- 작은 정적 손그림 (글자는 화면 글로)
        <img src="/diary/empty-month.webp" width={440} height={195} alt="" loading="lazy" className="mt-4 h-auto w-[200px] opacity-90" />
      )}
      <p className="mt-4 text-sm tabular-nums text-muted">
        티켓 {monthEntries.length}장{stickerCount > 0 && ` · 스티커 ${stickerCount}개`}
      </p>
      <p className="mt-3 font-[family-name:var(--font-hand)] text-[24px] leading-snug text-foreground/90">
        {custom
          ? best
            ? custom.mode === "rule"
              ? "다음 공연도 이 다이어리에 쌓여요"
              : "또 담고 싶은 날이 생기면 담아요"
            : "기록이 담기면 여기에 가장 좋았던 한 편이 남아요"
          : best
            ? ongoing
              ? "이번 달도 객석에서 만나요"
              : "다음 달 다이어리에서 또 만나요"
            : "다 쓰고 나면 여기에 이달의 한 편이 남아요"}
      </p>
    </div>
  );
}

// ── 뒷장: 이달 작품별 · 이달 결산 (이번 달 다이어리에는 시즌 도전도) ──
function BackPage({ ctx }: { ctx: PageCtx }) {
  const { ym, monthEntries, entries, custom } = ctx;
  const s = summarize(monthEntries, custom ? "" : ym);
  const works = useMemo(() => perWork(monthEntries), [monthEntries]);
  const allWorks = useMemo(() => new Map(perWork(entries).map((w) => [w.key, w])), [entries]); // 지금까지 본 모든 기록으로 (캐스트 조합·도장판)
  const [openKey, setOpenKey] = useState<string | null>(null);
  const year = custom ? ctx.today.slice(0, 4) : ym.slice(0, 4);
  const here = custom ? "이 다이어리" : "이달";
  return (
    <div>
      <h2 className="font-bold">{custom ? `${custom.title} 결산` : `${Number(ym.slice(5, 7))}월 결산`}</h2>
      {s.count === 0 ? (
        <p className="mt-2 text-sm text-muted">이달은 아직 본 공연이 없어요. 다 쓰고 나면 여기에 이달의 객석이 정리돼요.</p>
      ) : (
        <>
          <p className="mt-2">
            <span className="font-[family-name:var(--font-ticket)] text-[44px] leading-none tabular-nums text-[#e0b75a]">{s.count}</span>
            <span className="ml-1 text-muted">번 객석에</span>
          </p>
          <ul className="mt-2 flex flex-wrap gap-2 text-sm">
            {(["뮤지컬", "연극", "영화"] as const)
              .filter((c) => s.byCategory[c] > 0)
              .map((c) => (
                <li key={c} className="flex items-center gap-1.5 rounded-full bg-foreground/[0.06] px-3 py-1">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: DIARY_CATEGORY_COLOR[c] }} aria-hidden />
                  {c} <span className="font-semibold tabular-nums">{s.byCategory[c]}</span>
                </li>
              ))}
          </ul>
          <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
            <div>
              <dt className="text-muted">작품</dt>
              <dd className="font-semibold tabular-nums">{s.works}편</dd>
            </div>
            <div>
              <dt className="text-muted">티켓값</dt>
              <dd className="font-semibold tabular-nums">{s.spent ? won(s.spent) : "–"}</dd>
            </div>
          </dl>

          <h3 className="mt-6 font-bold">{here} 작품별</h3>
          <ul className="mt-2 flex flex-col">
            {works.map((w) => {
              const whole = allWorks.get(w.key) ?? w;
              const all = whole.count;
              const opened = openKey === w.key && !ctx.ghost;
              return (
                <li key={w.key} className="border-b border-foreground/10">
                  <button
                    type="button"
                    tabIndex={ctx.ghost ? -1 : undefined}
                    onClick={() => setOpenKey(opened ? null : w.key)}
                    aria-expanded={opened}
                    className="flex w-full items-center gap-3 py-2 text-left hover:bg-foreground/[0.03]"
                  >
                  <span className="h-12 w-8 shrink-0 overflow-hidden rounded">
                    <Poster e={w.entries[0]} size="sm" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{w.title}</span>
                    <span className="block text-xs text-muted">
                      {here} {w.count}번 · 지금까지 {all}회차{w.cast.length > 0 && ` · ${w.cast.slice(0, 2).map((c) => c.name).join(", ")}`}
                    </span>
                  </span>
                  {/* 회전문 도장: 이달 본 만큼 금빛 동그라미 (5개까지) */}
                  <span aria-hidden className="flex shrink-0 gap-0.5">
                    {Array.from({ length: Math.min(5, w.count) }, (_, k) => (
                      <span key={k} className="h-3 w-3 rounded-full bg-[#e0b75a]" />
                    ))}
                  </span>
                  <ChevronDown aria-hidden className={`h-4 w-4 shrink-0 text-muted transition-transform ${opened ? "rotate-180" : ""}`} />
                  <span className="sr-only">{opened ? "접기" : "캐스트 조합·회전문 도장판 보기"}</span>
                  </button>
                  {opened && (
                    <>
                      <WorkCast w={whole} />
                      {/* 이 작품만 모으는 다이어리 (이미 있으면 펼치기) */}
                      <button
                        type="button"
                        onClick={() => ctx.makeWorkBook(w.key, w.title)}
                        className="mb-3 flex h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-[#e0b75a]/40 text-sm font-semibold text-[#e0b75a] hover:bg-[#e0b75a]/10"
                      >
                        <BookPlus className="h-4 w-4" aria-hidden />
                        {ctx.workBookOf(w.key) ? "이 작품 다이어리 펼치기" : "이 작품 다이어리 만들기"}
                      </button>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
      {ym === ctx.thisYm && !ctx.ghost && entries.length > 0 && <SeasonChallenges entries={entries} today={ctx.today} />}
      {!ctx.ghost && (
        <Link href="/diary/recap" className="mt-5 flex h-11 items-center justify-center rounded-xl bg-foreground/[0.06] text-sm font-semibold hover:bg-foreground/[0.1]">
          {year}년 결산 보기 · 그림으로 공유
        </Link>
      )}
    </div>
  );
}

// ── 책장: 달마다 한 권 (이번 달은 늘 맨 앞에). 지난 다이어리를 꺼내 읽고 고치고 꾸민다 ──
function Shelf({
  entries,
  plans,
  today,
  current,
  books,
  customs,
  uid,
  onOpen,
  onNewBook,
  onImport,
}: {
  entries: DiaryEntry[];
  plans: DiaryPlan[];
  today: string;
  current: string;
  books: Map<string, NotebookDoc>;
  customs: Map<string, CustomBookDoc>;
  uid: string;
  onOpen: (ym: string, key?: string) => void;
  onNewBook: () => void;
  onImport: () => void;
}) {
  const items = useMemo(() => notebookShelf(entries, plans, today), [entries, plans, today]);
  const [query, setQuery] = useState("");
  const found = useMemo(() => searchEntries(entries, query), [entries, query]);
  const searching = query.trim().length > 0;
  const thisYm = today.slice(0, 7);
  // 책장을 펼칠 때마다 이 기기의 책갈피를 읽는다 (책장 화면은 열 때마다 새로 그려진다)
  const [marks] = useState(() => new Set(Object.keys(readMarks(uid))));
  // 예매 띠지: 아직 오지 않은 예매가 있는 달의 책에 가장 가까운 예매의 D-n
  const bands = useMemo(() => {
    const near = new Map<string, number>();
    for (const p of plans) {
      const d = daysUntil(p.date, today);
      if (d < 0) continue;
      const ym = p.date.slice(0, 7);
      near.set(ym, Math.min(d, near.get(ym) ?? Infinity));
    }
    return new Map([...near].map(([ym, d]) => [ym, d === 0 ? "오늘" : `D-${d}`]));
  }, [plans, today]);
  // 선반: 맨 위 '내가 만든 다이어리'(만든 순서, 끝에 '+ 새 다이어리'), 그 아래 해마다 한 칸(최근 달부터)
  const sections: ShelfSection[] = useMemo(() => {
    const mine = [...customs.values()]
      .sort((a, b) => a.book.createdAt - b.book.createdAt)
      .map(({ book: b, doc }) => {
        const count = bookEntries(entries, b).length;
        const cover = { ...doc.cover, title: doc.cover.title ?? b.title };
        return {
          id: b.id,
          cover,
          color: bookColor(cover, "0000-01"),
          name: b.title,
          spine: b.title,
          short: false,
          foot: `${count}장`,
          count,
          label: `${b.title}, 내가 만든 다이어리(${b.mode === "rule" ? "조건으로 채우기" : "직접 골라 담기"}), 기록 ${count}장${marks.has(b.id) ? ", 책갈피 있음" : ""}`,
          marked: marks.has(b.id),
        };
      });
    const years = [...new Set(items.map((x) => x.ym.slice(0, 4)))];
    return [
      { key: "mine", label: "내가 만든 다이어리", books: mine, add: customs.size < BOOKS_MAX ? { label: "새 다이어리", onClick: onNewBook } : undefined },
      ...years.map((y) => ({
        key: y,
        label: `${y}년`,
        books: items
          .filter((x) => x.ym.startsWith(y))
          .map((x) => {
            const cover = books.get(x.ym)?.cover ?? DEFAULT_COVER;
            const m = Number(x.ym.slice(5, 7));
            const band = bands.get(x.ym);
            return {
              id: x.ym,
              cover,
              color: bookColor(cover, x.ym),
              name: bookTitle(cover, x.ym),
              spine: cover.title ?? `${m}월`,
              short: !cover.title,
              foot: x.ym.slice(0, 4),
              big: `${m}월`,
              count: x.count,
              label: `${bookTitle(cover, x.ym)}, ${ymLabel(x.ym)} 다이어리, 기록 ${x.count}장${x.plans ? `, 예매 ${x.plans}편` : ""}${band ? ` (가장 가까운 예매 ${band})` : ""}${x.ym === thisYm ? ", 이번 달" : ""}${marks.has(x.ym) ? ", 책갈피 있음" : ""}`,
              band,
              marked: marks.has(x.ym),
              glow: x.ym === thisYm,
            };
          }),
      })),
    ];
  }, [customs, entries, items, books, bands, marks, thisYm, onNewBook]);
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">책장</h1>
          <p className="mt-0.5 text-[15px] text-muted">한 달에 한 권씩 쌓여요. 지난 다이어리도 꺼내 읽고 고치고 꾸밀 수 있어요.</p>
        </div>
        <button type="button" onClick={() => onOpen(current)} className="flex h-11 shrink-0 items-center gap-1 rounded-xl border border-foreground/15 px-3 text-sm font-semibold hover:bg-foreground/[0.06]">
          이번 달 펼치기
        </button>
      </div>
      {entries.length > 0 && <SearchBox query={query} setQuery={setQuery} count={searching ? found.length : null} />}
      {searching ? (
        <ul className="mt-4 flex flex-col">
          {found.slice(0, 50).map((e) => (
            <li key={e.id}>
              <button type="button" onClick={() => onOpen(e.date.slice(0, 7), e.id)} className="flex min-h-11 w-full items-center gap-3 border-b border-foreground/10 py-2 text-left hover:bg-foreground/[0.04]">
                <span className="w-24 shrink-0 text-sm tabular-nums text-muted">{e.date.replaceAll("-", ".")}</span>
                <span className="min-w-0 flex-1 truncate font-semibold">{e.title}</span>
                <span className="shrink-0 text-xs text-muted">{ymLabel(e.date.slice(0, 7))} 다이어리</span>
              </button>
            </li>
          ))}
          {!found.length && <li className="py-8 text-center text-sm text-muted">‘{query.trim()}’에 맞는 기록이 없어요.</li>}
        </ul>
      ) : (
        <BookShelf sections={sections} onPick={(id) => onOpen(id)} />
      )}
      <Link href="/diary/recap" className="mt-8 flex h-11 items-center justify-center rounded-xl bg-foreground/[0.06] text-sm font-semibold hover:bg-foreground/[0.1]">
        연말 결산 보기 · 그림으로 공유
      </Link>
      {entries.length > 0 ? (
        <MoveRow entries={entries} today={today} onImport={onImport} />
      ) : (
        <button type="button" onClick={onImport} className="mx-auto mt-4 flex min-h-11 items-center text-sm font-semibold text-[#e0b75a] hover:underline">
          다른 곳에 적어 둔 기록이 있다면 한꺼번에 가져오기
        </button>
      )}
    </div>
  );
}

