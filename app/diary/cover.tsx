"use client";

import { useState, type CSSProperties } from "react";
import { DIARY_COLORS } from "@/app/lib/diary-stats";
import { TITLE_MAX, TITLE_STYLES, type NotebookCover, type TitleStyle } from "@/app/lib/notebook";

// 다이어리 제목 꾸미기 (한 달 다이어리 머리 · 책장 표지). 값은 users/{uid}/diaryNotebooks/{YYYY-MM} 의 title·titleStyle·titleColor (diary.ts useNotebooks)
export const TITLE_STYLE_NAME: Record<TitleStyle, string> = { plain: "기본", serif: "명조", tape: "테이프", stamp: "도장" };
const GOLD = "#e0b75a";
// 명조: 티켓 숫자 글꼴(영문·숫자) 뒤에 기기의 한글 명조 (사이트는 한글 명조 글꼴을 따로 받지 않는다)
const SERIF = "var(--font-ticket), 'Nanum Myeongjo', AppleMyungjo, Batang, 'Noto Serif KR', serif";

// 제목 그림: onPaper 는 밝은 표지 종이 위 (글자는 짙게, 색은 테이프·도장 테두리에만)
export function TitleArt({ cover, text, onPaper = false, className = "" }: { cover: NotebookCover; text: string; onPaper?: boolean; className?: string }) {
  const c = cover.color;
  const ink = onPaper ? "#17130d" : c;
  switch (cover.style) {
    case "serif":
      return (
        <span className={`font-semibold ${className}`} style={{ fontFamily: SERIF, color: ink }}>
          {text}
        </span>
      );
    case "tape":
      return (
        <span className={`nb-tape inline-block -rotate-2 px-3 py-0.5 font-bold text-[#17130d] ${className}`} style={{ backgroundColor: `${c ?? GOLD}d9` }}>
          {text}
        </span>
      );
    case "stamp": {
      const line = c ?? GOLD;
      const style: CSSProperties = { color: onPaper ? "#17130d" : line, borderColor: line, outlineColor: `${line}80` };
      return (
        <span className={`inline-block -rotate-3 rounded-md border-2 px-2 py-0.5 font-extrabold tracking-wide outline outline-1 outline-offset-2 ${className}`} style={style}>
          {text}
        </span>
      );
    }
    default:
      return (
        <span className={`font-bold ${className}`} style={{ color: ink }}>
          {text}
        </span>
      );
  }
}

// 제목 꾸미기 판: 글 · 모양 · 색, 아래에 미리 보기
export function TitleEditor({ cover, fallback, onSave, onCancel }: { cover: NotebookCover; fallback: string; onSave: (c: NotebookCover) => Promise<void>; onCancel: () => void }) {
  const [title, setTitle] = useState(cover.title ?? "");
  const [style, setStyle] = useState<TitleStyle>(cover.style);
  const [color, setColor] = useState<string | undefined>(cover.color);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const next: NotebookCover = { ...(title.trim() && { title: title.trim() }), style, ...(color && { color }) };
  const save = async () => {
    setBusy(true);
    setFailed(false);
    try {
      await onSave(next);
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };
  return (
    <section aria-label="다이어리 제목 꾸미기" className="mt-3 rounded-2xl border border-[#e0b75a]/30 bg-[#17130d] p-3">
      <label className="block">
        <span className="flex items-baseline justify-between text-sm font-semibold">
          다이어리 제목
          <span className="text-xs font-normal tabular-nums text-muted">
            {title.length}/{TITLE_MAX}
          </span>
        </span>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value.slice(0, TITLE_MAX))}
          maxLength={TITLE_MAX}
          placeholder={fallback}
          enterKeyHint="done"
          onKeyDown={(e) => e.key === "Enter" && !busy && save()}
          className="mt-1 h-11 w-full rounded-xl border border-foreground/15 bg-transparent px-3 text-base outline-none focus:border-foreground/40"
        />
      </label>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <div role="group" aria-label="글씨 모양" className="flex gap-1.5">
          {TITLE_STYLES.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={style === s}
              onClick={() => setStyle(s)}
              className={`flex h-11 min-w-16 items-center justify-center rounded-xl px-2 text-sm ${style === s ? "bg-[#e0b75a]/15 ring-2 ring-[#e0b75a]" : "border border-foreground/15 hover:bg-foreground/[0.06]"}`}
            >
              <TitleArt cover={{ style: s, color }} text={TITLE_STYLE_NAME[s]} className="text-[13px]" />
            </button>
          ))}
        </div>
        <div role="group" aria-label="글씨 색" className="flex items-center gap-1.5">
          <button
            type="button"
            aria-pressed={!color}
            aria-label="기본 색"
            onClick={() => setColor(undefined)}
            className={`h-8 w-8 rounded-full border border-foreground/30 bg-foreground/80 pointer-coarse:h-10 pointer-coarse:w-10 ${!color ? "ring-2 ring-[#e0b75a] ring-offset-2 ring-offset-[#17130d]" : ""}`}
          />
          {DIARY_COLORS.map((c) => (
            <button
              key={c.value}
              type="button"
              aria-pressed={color === c.value}
              aria-label={`${c.label} 색`}
              onClick={() => setColor(c.value)}
              className={`h-8 w-8 rounded-full pointer-coarse:h-10 pointer-coarse:w-10 ${color === c.value ? "ring-2 ring-[#e0b75a] ring-offset-2 ring-offset-[#17130d]" : ""}`}
              style={{ backgroundColor: c.value }}
            />
          ))}
        </div>
      </div>
      <div className="mt-3 flex min-h-14 items-center justify-center rounded-xl bg-[#1b1814] px-3 text-xl" aria-hidden>
        <TitleArt cover={next} text={next.title ?? fallback} />
      </div>
      {failed && (
        <p role="alert" className="mt-2 text-sm text-danger">
          제목을 저장하지 못했어요. 잠시 후 다시 눌러 주세요.
        </p>
      )}
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={onCancel} className="h-11 flex-1 rounded-xl border border-foreground/15 font-semibold hover:bg-foreground/[0.06]">
          취소
        </button>
        <button type="button" onClick={save} disabled={busy} className="h-11 flex-1 rounded-xl bg-accent font-semibold text-background hover:opacity-90 disabled:opacity-40">
          {busy ? "저장 중…" : "이 제목으로"}
        </button>
      </div>
    </section>
  );
}
