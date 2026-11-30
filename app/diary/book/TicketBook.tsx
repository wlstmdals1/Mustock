"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ImageIcon } from "lucide-react";
import { won } from "@/app/lib/format";
import { seatGrade, sortRecent } from "@/app/lib/diary-stats";
import { PageHead, useDiaryPage } from "../DiaryShell";
import { Poster, Stars } from "../parts";
import { Ticket } from "@/app/components/Ticket";
import { TicketShareSheet } from "../ShareImage";

// 티켓북: 모은 티켓을 앨범처럼 한 장씩 넘겨 본다. 처음 본 공연이 1장, 펼치면 가장 최근 장부터.
// 한 면에 티켓(components/Ticket lg) 한 장을 금빛 사진 모서리로 끼운다. 넘기기: 양옆 버튼 · ← → 키 · 옆으로 밀기 · 막대(20장 넘을 때) · 해 칩(그해 첫 장으로).
// 폰에서는 넘기기 줄이 아래 탭 바로 위에 붙는다 (장마다 티켓 높이가 달라도 버튼이 움직이지 않게)
export function TicketBook() {
  const { entries, rounds, badges, open } = useDiaryPage();
  const book = useMemo(() => sortRecent(entries).reverse(), [entries]);
  const [at, setAt] = useState<string | null>(null); // 펼친 티켓 id (처음엔 가장 최근 장)
  const [dir, setDir] = useState<"next" | "prev" | null>(null);
  const [sharing, setSharing] = useState(false); // 이 장을 티켓 그림(앨범 한 면)으로
  const found = at ? book.findIndex((e) => e.id === at) : -1;
  const i = found >= 0 ? found : book.length - 1; // 지운 기록이면 가장 최근 장으로
  const e = book[i];
  const years = useMemo(() => [...new Set(book.map((x) => x.date.slice(0, 4)))], [book]);

  const go = useCallback(
    (n: number) => {
      const to = Math.min(book.length - 1, Math.max(0, n));
      if (to === i || !book[to]) return;
      setDir(to > i ? "next" : "prev");
      setAt(book[to].id);
    },
    [book, i]
  );

  // ← → 키 (글을 쓰는 중이거나 기록 창이 열려 있으면 넘기지 않는다)
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key !== "ArrowLeft" && ev.key !== "ArrowRight") return;
      const t = ev.target as HTMLElement;
      if (t.closest("input, textarea, select, [contenteditable]") || document.querySelector("dialog[open]")) return;
      ev.preventDefault();
      go(ev.key === "ArrowRight" ? i + 1 : i - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, i]);

  // 옆으로 밀기 (손가락·펜만 — 마우스 끌기는 글자 고르기로 둔다)
  const start = useRef<{ x: number; y: number } | null>(null);

  if (!e) {
    return (
      <>
        <PageHead title="티켓북" desc="모은 티켓을 앨범처럼 한 장씩 넘겨 봐요." />
        <div className="mt-6 rounded-2xl bg-foreground/[0.04] px-4 py-10 text-center">
          <p className="font-bold">아직 붙인 티켓이 없어요</p>
          <p className="mt-1 text-sm text-muted">관람 기록을 남기면 한 장씩 티켓북에 붙어요.</p>
          <button type="button" onClick={() => open({})} className="mt-4 inline-flex h-11 items-center rounded-xl bg-accent px-6 font-semibold text-background hover:opacity-90">
            첫 관람 기록하기
          </button>
        </div>
      </>
    );
  }


  const [y, m, d] = e.date.split("-").map(Number);
  const dow = "일월화수목금토"[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  const grade = seatGrade(e.seat);
  const year = e.date.slice(0, 4);

  return (
    <>
      <PageHead title="티켓북" desc={`모은 티켓 ${book.length}장을 앨범처럼 한 장씩 넘겨 봐요.`} />

      {years.length > 1 && (
        <nav aria-label="해마다 첫 장으로" className="-mx-4 mt-5 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]">
          {years.map((yr) => (
            <button
              key={yr}
              type="button"
              aria-current={yr === year ? "true" : undefined}
              onClick={() => go(book.findIndex((x) => x.date.startsWith(yr)))}
              className={`h-9 shrink-0 rounded-full border px-3.5 text-sm tabular-nums pointer-coarse:h-11 ${
                yr === year ? "border-[#e0b75a]/60 bg-[#e0b75a]/15 font-semibold text-[#e0b75a]" : "border-foreground/15 text-muted hover:text-foreground"
              }`}
            >
              {yr}
            </button>
          ))}
        </nav>
      )}

      {/* 앨범 한 면: 도화지 판 위에 티켓 한 장을 금빛 사진 모서리로 끼운다 */}
      <article
        key={e.id}
        aria-label={`${i + 1}번째 티켓: ${e.title}`}
        onPointerDown={(ev) => {
          if (ev.pointerType !== "mouse") start.current = { x: ev.clientX, y: ev.clientY };
        }}
        onPointerUp={(ev) => {
          const s = start.current;
          start.current = null;
          if (!s) return;
          const dx = ev.clientX - s.x;
          if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(ev.clientY - s.y)) go(dx < 0 ? i + 1 : i - 1);
        }}
        onPointerCancel={() => (start.current = null)}
        style={{ touchAction: "pan-y" }}
        className={`relative mt-4 select-none rounded-2xl border border-foreground/10 bg-[#1a1814] px-3 pb-4 pt-3 @min-[560px]:px-6 @min-[560px]:pb-6 ${
          dir === "next" ? "book-turn-next" : dir === "prev" ? "book-turn-prev" : ""
        }`}
      >
        <div className="flex items-baseline justify-between gap-3 px-1">
          <span className="font-[family-name:var(--font-ticket)] text-xl tabular-nums text-[#e0b75a]">No. {i + 1}</span>
          <span className="text-sm tabular-nums text-muted">
            {y}.{String(m).padStart(2, "0")}.{String(d).padStart(2, "0")} ({dow})
          </span>
        </div>

        <div className="relative mx-auto mt-4 max-w-xl -rotate-[0.6deg]">
          <Ticket
            size="lg"
            kicker={[e.category, e.venue].filter(Boolean).join(" · ")}
            title={e.title}
            poster={
              <div className="w-20 shrink-0 @min-[560px]:w-28">
                <div className="aspect-[2/3] overflow-hidden rounded-md">
                  <Poster e={e} size="sm" />
                </div>
              </div>
            }
            details={
              <>
                {e.cast.length > 0 && <span className="text-foreground/85">{e.cast.join(" · ")}</span>}
                {e.seat && (
                  <span className="flex min-w-0 items-center gap-1">
                    {grade && (
                      <span aria-hidden className="shrink-0 rounded px-1 text-[11px] font-bold" style={{ backgroundColor: `${grade.color}26`, color: grade.color }}>
                        {grade.label}
                      </span>
                    )}
                    {e.seat}
                  </span>
                )}
                {e.price !== undefined && <span className="tabular-nums">{won(e.price)}</span>}
                {e.rating !== undefined && <Stars rating={e.rating} />}
              </>
            }
            memo={e.memo}
            tags={e.tags}
            badge={badges.get(e.id)}
            round={rounds.get(e.id) ?? 1}
            date={`${String(m).padStart(2, "0")}.${String(d).padStart(2, "0")}`}
            when={[dow, e.time].filter(Boolean).join(" ")}
          />
          {["-left-1.5 -top-1.5 rotate-0", "-right-1.5 -top-1.5 rotate-90", "-bottom-1.5 -right-1.5 rotate-180", "-bottom-1.5 -left-1.5 -rotate-90"].map((c) => (
            <span key={c} aria-hidden className={`absolute h-5 w-5 bg-[#e0b75a]/70 [clip-path:polygon(0_0,100%_0,0_100%)] ${c}`} />
          ))}
        </div>

        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={() => setSharing(true)}
            className="flex h-11 items-center gap-1.5 rounded-xl bg-[#e0b75a] px-4 text-sm font-semibold text-[#17130d] hover:opacity-90"
          >
            <ImageIcon className="h-4 w-4" aria-hidden />이 장을 그림으로 공유
          </button>
          <button type="button" onClick={() => open({ entry: e })} className="flex h-11 items-center rounded-xl border border-foreground/15 px-4 text-sm font-semibold hover:bg-foreground/[0.06]">
            기록 열기
          </button>
        </div>
      </article>
      {sharing && <TicketShareSheet e={e} round={rounds.get(e.id) ?? 1} badge={badges.get(e.id)} no={i + 1} onClose={() => setSharing(false)} />}

      {/* 넘기기 줄: 폰에서는 아래 탭 바로 위에 고정 — 장마다 티켓 높이가 달라도 엄지 자리에서 움직이지 않는다 (아래 빈 칸이 그만큼 자리를 비운다) */}
      <div className="h-28 md:hidden" aria-hidden />
      <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom,0px))] z-20 border-t border-foreground/10 bg-background/95 px-4 py-2 backdrop-blur md:static md:mt-3 md:border-0 md:bg-transparent md:p-0 md:backdrop-blur-none">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => go(i - 1)}
            disabled={i === 0}
            aria-label="지난 티켓"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-foreground/15 hover:bg-foreground/[0.06] disabled:opacity-30"
          >
            <ChevronLeft className="h-5 w-5" aria-hidden />
          </button>
          <p aria-live="polite" className="text-center text-sm tabular-nums text-muted">
            <span className="sr-only">{e.title}, </span>
            {i + 1} / {book.length}
            <span className="block text-xs">
              <span className="pointer-coarse:hidden">← 지난 공연 · → 다음 공연</span>
              <span className="hidden pointer-coarse:inline">옆으로 밀어 넘겨요 · 왼쪽이 지난 공연</span>
            </span>
          </p>
          <button
            type="button"
            onClick={() => go(i + 1)}
            disabled={i === book.length - 1}
            aria-label="다음 티켓"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-foreground/15 hover:bg-foreground/[0.06] disabled:opacity-30"
          >
            <ChevronRight className="h-5 w-5" aria-hidden />
          </button>
        </div>
        {/* 장이 많을 때만: 막대로 빨리 넘기기 */}
        {book.length >= 20 && (
          <input
            type="range"
            min={1}
            max={book.length}
            value={i + 1}
            onChange={(ev) => go(Number(ev.target.value) - 1)}
            aria-label="몇 번째 티켓으로 넘길지"
            className="mx-auto mt-1 block h-11 w-full max-w-3xl accent-[#e0b75a]"
          />
        )}
      </div>
    </>
  );
}
