"use client";

import { useEffect, useRef, useState } from "react";
import { StickyNote } from "lucide-react";
import { MEMO_MAX, useStockMemo } from "@/app/lib/memos";
import { dateText, timeText } from "@/app/lib/quotes";

// 제목 옆 '메모 작성': 작품마다 내 메모를 남겨 둔다 (이 브라우저에 저장)
export function MemoButton({ listingId, title }: { listingId: string; title: string }) {
  const [memo, save, remove] = useStockMemo(listingId);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function toggle() {
    if (!open) setDraft(memo?.text ?? ""); // 열 때마다 저장된 메모에서 시작
    setOpen((o) => !o);
  }

  function submit() {
    save(draft);
    setOpen(false);
  }

  const changed = draft.trim() !== (memo?.text ?? "");

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        title={memo ? memo.text : "이 작품에 메모 남기기"}
        className={`flex max-w-[160px] items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium transition-colors ${
          memo
            ? "bg-amber-500/15 text-amber-600 hover:bg-amber-500/25"
            : "bg-foreground/[0.06] text-muted hover:text-foreground"
        }`}
      >
        <StickyNote className="h-3.5 w-3.5 shrink-0" />
        {/* min-w-0: 글자 칸이 버튼 폭(최대 160px) 안으로 줄어들어야 … 로 잘린다 */}
        <span className="min-w-0 truncate">{memo ? memo.text.split("\n")[0] : "메모 작성"}</span>
      </button>

      {open && (
        <div className="absolute left-0 top-8 z-30 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-foreground/10 bg-background p-3 shadow-xl">
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <h3 className="truncate text-sm font-semibold">{title} 메모</h3>
            {memo && (
              <span className="shrink-0 text-[11px] text-muted">
                {dateText(memo.updatedAt)} {timeText(memo.updatedAt)} 수정
              </span>
            )}
          </div>
          <textarea
            autoFocus
            value={draft}
            maxLength={MEMO_MAX}
            rows={6}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              // Ctrl/⌘ + Enter 로 저장
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                submit();
              }
            }}
            placeholder="투자 이유, 목표 가치, 다시 볼 날짜처럼 기억해 둘 내용을 적어 보세요."
            aria-label={`${title} 메모`}
            className="w-full resize-none rounded-xl border border-foreground/15 bg-transparent p-2.5 text-sm leading-relaxed outline-none placeholder:text-muted focus:border-foreground/40"
          />
          <div className="mt-1 flex items-center justify-between text-[11px] text-muted">
            <span>이 브라우저에만 저장돼요 · Ctrl+Enter 로 저장</span>
            <span className="tabular-nums">
              {draft.length}/{MEMO_MAX}
            </span>
          </div>
          <div className="mt-2 flex items-center gap-2">
            {memo && (
              <button
                type="button"
                onClick={() => {
                  remove();
                  setOpen(false);
                }}
                className="rounded-lg px-2.5 py-1.5 text-sm text-muted hover:text-red-600"
              >
                삭제
              </button>
            )}
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="ml-auto rounded-lg bg-foreground/[0.06] px-3 py-1.5 text-sm font-medium"
            >
              취소
            </button>
            <button
              type="button"
              onClick={submit}
              disabled={!changed}
              className="rounded-lg bg-foreground px-3 py-1.5 text-sm font-semibold text-background disabled:opacity-40"
            >
              저장
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
