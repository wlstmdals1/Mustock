"use client";

import { useMemo, useState } from "react";
import { Check, Search, X } from "lucide-react";
import { Sheet } from "@/app/components/Sheet";
import { createBook, deleteBook, updateBook, type BookInput } from "@/app/lib/diary";
import { perWork, sortRecent, type DiaryCategory, type DiaryEntry } from "@/app/lib/diary-stats";
import { ACTOR_MAX, BOOK_COLORS, bookEntries, hasRule, PICKS_MAX, TITLE_MAX, type CustomBook } from "@/app/lib/notebook";

// 내가 만든 다이어리 만들기·고치기: 이름 · 채우는 방법(조건으로 채우기 / 직접 골라 담기) · 조건 또는 고른 기록 · 책 색.
// 아래에 "지금 n장이 담겨요"로 바로 보여 준다. 고칠 때는 지우기도 (기록은 지워지지 않는다)
const CATEGORIES: DiaryCategory[] = ["뮤지컬", "연극", "영화"];
const input = "h-11 w-full rounded-xl border border-foreground/15 bg-transparent px-3 text-base outline-none focus:border-foreground/40";
const chip = (on: boolean) => `flex h-10 items-center rounded-full border px-3.5 text-sm pointer-coarse:h-11 ${on ? "border-[#e0b75a] bg-[#e0b75a]/15 font-semibold" : "border-foreground/15 text-muted hover:text-foreground"}`;

export function BookSheet({
  uid,
  entries,
  book,
  preset,
  bookColor,
  onClose,
  onSaved,
  onDeleted,
}: {
  uid: string;
  entries: DiaryEntry[];
  book?: CustomBook; // 고치기 (없으면 새로 만들기)
  preset?: { mode: CustomBook["mode"]; picks: string[] }; // 새로 만들 때 처음 값 (기록 장의 '담기 → 새 다이어리')
  bookColor?: string;
  onClose: () => void;
  onSaved: (id: string) => void;
  onDeleted?: () => void;
}) {
  const [title, setTitle] = useState(book?.title ?? "");
  const [mode, setMode] = useState<CustomBook["mode"]>(book?.mode ?? preset?.mode ?? "rule");
  const [category, setCategory] = useState<DiaryCategory | undefined>(book?.category);
  const [work, setWork] = useState(book?.work ?? "");
  const [actor, setActor] = useState(book?.actor ?? "");
  const [from, setFrom] = useState(book?.from ?? "");
  const [to, setTo] = useState(book?.to ?? "");
  const [picks, setPicks] = useState<Set<string>>(() => new Set(book?.picks ?? preset?.picks));
  const [color, setColor] = useState<string | undefined>(bookColor ?? BOOK_COLORS[0].value);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const works = useMemo(() => perWork(entries).sort((a, b) => a.title.localeCompare(b.title, "ko")), [entries]);
  const actors = useMemo(() => [...new Set(entries.flatMap((e) => e.cast))].sort((a, b) => a.localeCompare(b, "ko")), [entries]);
  const recent = useMemo(() => sortRecent(entries), [entries]);
  const draft: CustomBook = { id: book?.id ?? "b_new", title: title || "새 다이어리", mode, category, work: work || undefined, actor: actor.trim() || undefined, from: from || undefined, to: to || undefined, picks: [...picks], createdAt: 0 };
  const count = bookEntries(entries, draft).length;
  const q = query.trim();
  const shown = (q ? recent.filter((e) => `${e.title} ${e.venue ?? ""} ${e.cast.join(" ")}`.includes(q)) : recent).slice(0, 80);

  const save = async () => {
    if (!title.trim()) return setError("다이어리 이름을 적어 주세요.");
    if (mode === "rule" && !hasRule(draft)) return setError("조건을 하나 이상 골라 주세요. (분야·작품·배우·기간 중)");
    if (mode === "rule" && from && to && from > to) return setError("기간의 시작이 끝보다 늦어요.");
    setBusy(true);
    setError(null);
    const input: BookInput = { title, mode, category, work, actor, from, to, picks: [...picks], bookColor: color };
    try {
      if (book) {
        await updateBook(uid, book.id, input);
        onSaved(book.id);
      } else onSaved(await createBook(uid, input));
    } catch {
      setError("저장하지 못했어요. 잠시 후 다시 눌러 주세요.");
      setBusy(false);
    }
  };
  const remove = async () => {
    if (!book) return;
    setBusy(true);
    try {
      await deleteBook(uid, book.id);
      onDeleted?.();
    } catch {
      setError("지우지 못했어요. 잠시 후 다시 눌러 주세요.");
      setBusy(false);
    }
  };

  return (
    <Sheet label={book ? "다이어리 설정" : "새 다이어리 만들기"} onClose={onClose} center="sm">
      <div className="rounded-t-2xl bg-background px-4 pb-4 pt-3 sm:rounded-2xl">
        <div className="flex items-center justify-between">
          <h2 className="font-bold">{book ? "다이어리 설정" : "새 다이어리 만들기"}</h2>
          <button type="button" onClick={onClose} aria-label="닫기" className="hit-44 -mr-2 rounded-lg p-2 text-muted hover:text-foreground">
            <X className="h-5 w-5" />
          </button>
        </div>
        <p className="mt-1 text-sm text-muted">기록은 그대로 하나예요. 이 다이어리에는 조건에 맞거나 직접 담은 기록이 함께 보여요.</p>

        <label className="mt-4 block">
          <span className="flex items-baseline justify-between text-sm font-medium">
            이름
            <span className="text-xs font-normal tabular-nums text-muted">
              {title.length}/{TITLE_MAX}
            </span>
          </span>
          <input value={title} onChange={(e) => setTitle(e.target.value.slice(0, TITLE_MAX))} maxLength={TITLE_MAX} placeholder="예: 레미제라블 회전문" className={`mt-1 ${input}`} />
        </label>

        <fieldset className="mt-4">
          <legend className="text-sm font-medium">채우는 방법</legend>
          <div className="mt-1.5 grid grid-cols-2 gap-2">
            {(
              [
                ["rule", "조건으로 채우기", "맞는 기록이 저절로 모여요"],
                ["pick", "직접 골라 담기", "고른 기록만 담겨요"],
              ] as const
            ).map(([m, name, desc]) => (
              <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className={`rounded-xl border p-3 text-left ${mode === m ? "border-[#e0b75a] bg-[#e0b75a]/10" : "border-foreground/15 hover:bg-foreground/[0.04]"}`}>
                <span className="block text-sm font-semibold">{name}</span>
                <span className="mt-0.5 block text-xs text-muted">{desc}</span>
              </button>
            ))}
          </div>
        </fieldset>

        {mode === "rule" ? (
          <div className="mt-4 flex flex-col gap-3">
            <div role="group" aria-label="분야">
              <p className="text-sm font-medium">분야</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                <button type="button" aria-pressed={!category} onClick={() => setCategory(undefined)} className={chip(!category)}>
                  전체
                </button>
                {CATEGORIES.map((c) => (
                  <button key={c} type="button" aria-pressed={category === c} onClick={() => setCategory(c)} className={chip(category === c)}>
                    {c}
                  </button>
                ))}
              </div>
            </div>
            <label className="block">
              <span className="text-sm font-medium">작품</span>
              <select value={work} onChange={(e) => setWork(e.target.value)} className={`mt-1 ${input}`}>
                <option value="">모든 작품</option>
                {works.map((w) => (
                  <option key={w.key} value={w.key}>
                    {w.title} ({w.category} · {w.count}번)
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-sm font-medium">배우</span>
              <input value={actor} onChange={(e) => setActor(e.target.value.slice(0, ACTOR_MAX))} list="book-actors" placeholder="이 배우가 나온 공연만" className={`mt-1 ${input}`} />
              <datalist id="book-actors">
                {actors.map((a) => (
                  <option key={a} value={a} />
                ))}
              </datalist>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="text-sm font-medium">기간 시작</span>
                <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className={`mt-1 ${input}`} />
              </label>
              <label className="block">
                <span className="text-sm font-medium">기간 끝</span>
                <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className={`mt-1 ${input}`} />
              </label>
            </div>
          </div>
        ) : (
          <div className="mt-4">
            <div role="search" className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="담을 기록 찾기 (작품·배우·공연장)" aria-label="담을 기록 찾기" className={`${input} pl-9`} />
            </div>
            <ul className="mt-2 max-h-56 overflow-y-auto rounded-xl border border-foreground/10 [scrollbar-width:thin]" aria-label="기록 고르기">
              {shown.map((e) => {
                const on = picks.has(e.id);
                return (
                  <li key={e.id}>
                    <button
                      type="button"
                      aria-pressed={on}
                      disabled={!on && picks.size >= PICKS_MAX}
                      onClick={() => setPicks((s) => (s.has(e.id) ? new Set([...s].filter((x) => x !== e.id)) : new Set([...s, e.id])))}
                      className="flex min-h-11 w-full items-center gap-3 border-b border-foreground/5 px-3 py-2 text-left hover:bg-foreground/[0.04] disabled:opacity-40"
                    >
                      <span aria-hidden className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${on ? "border-[#e0b75a] bg-[#e0b75a] text-[#17130d]" : "border-foreground/30"}`}>
                        {on && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-sm font-semibold">{e.title}</span>
                      <span className="shrink-0 text-xs tabular-nums text-muted">{e.date.replaceAll("-", ".")}</span>
                    </button>
                  </li>
                );
              })}
              {!shown.length && <li className="px-3 py-6 text-center text-sm text-muted">{entries.length ? "맞는 기록이 없어요." : "아직 기록이 없어요. 기록을 남긴 뒤 기록 장의 '담기'로 넣을 수도 있어요."}</li>}
            </ul>
          </div>
        )}

        <div role="group" aria-label="책 색" className="mt-4">
          <p className="text-sm font-medium">책 색</p>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {BOOK_COLORS.map((c) => (
              <button
                key={c.value}
                type="button"
                aria-pressed={color === c.value}
                aria-label={`${c.label} 책`}
                onClick={() => setColor(c.value)}
                className={`h-10 w-10 rounded-md pointer-coarse:h-11 pointer-coarse:w-11 ${color === c.value ? "ring-2 ring-[#e0b75a] ring-offset-2 ring-offset-background" : ""}`}
                style={{ backgroundColor: c.value }}
              />
            ))}
          </div>
        </div>

        <p role="status" className="mt-4 rounded-xl bg-foreground/[0.05] px-3 py-2.5 text-sm">
          지금 <b className="tabular-nums">{count}</b>장이 담겨요{mode === "rule" && " · 앞으로 남기는 기록도 조건에 맞으면 저절로 들어와요"}
        </p>
        {error && (
          <p role="alert" className="mt-2 text-sm text-danger">
            {error}
          </p>
        )}

        <div className="mt-4 flex gap-2">
          {book &&
            (confirmDelete ? (
              <button type="button" onClick={remove} disabled={busy} className="h-12 flex-1 rounded-xl bg-danger/15 font-semibold text-danger disabled:opacity-40">
                정말 지우기
              </button>
            ) : (
              <button type="button" onClick={() => setConfirmDelete(true)} className="h-12 rounded-xl border border-foreground/15 px-4 font-semibold text-muted hover:text-foreground">
                지우기
              </button>
            ))}
          <button type="button" onClick={save} disabled={busy} className="h-12 flex-1 rounded-xl bg-accent font-semibold text-background hover:opacity-90 disabled:opacity-40">
            {busy ? "저장 중…" : book ? "저장하기" : "만들기"}
          </button>
        </div>
        {confirmDelete && <p className="mt-2 text-xs text-muted">다이어리만 지워지고, 그 안의 기록은 달 다이어리에 그대로 남아요.</p>}
      </div>
    </Sheet>
  );
}
