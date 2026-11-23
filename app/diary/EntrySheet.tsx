"use client";

import { useEffect, useState } from "react";
import { Check, Search, Star, StarHalf, Trash2, X } from "lucide-react";
import { Sheet } from "@/app/components/Sheet";
import {
  addEntry,
  CAST_MAX,
  deleteEntry,
  kindOf,
  loadWork,
  MEMO_MAX,
  PRICE_MAX,
  searchWorks,
  SEAT_MAX,
  updateEntry,
  VENUE_MAX,
  type DiaryKind,
  type WorkHit,
} from "@/app/lib/diary";
import { DIARY_COLORS, EMOTION_TAGS, TAGS_MAX, type DiaryCategory, type DiaryEntry } from "@/app/lib/diary-stats";
import { CATEGORY_COLOR } from "@/app/lib/data";
import { Poster } from "./parts";
import type { StartSearch, StartWork } from "./DiaryShell";

interface Work {
  code: string;
  title: string;
  category: DiaryCategory;
  poster?: string;
}

// 기록하기·고치기 시트. 새 기록은 작품 찾기 → 자세히 순서, 고치기는 바로 자세히.
// startWork: 작품을 정해 두고 새 기록 (작품별 화면의 '또 기록하기') — 작품 찾기를 건너뛰고, '다시 고르기'로 찾기로 갈 수 있다
export function EntrySheet({
  uid,
  entry,
  startWork,
  startSearch,
  defaultDate,
  today,
  onClose,
}: {
  uid: string;
  entry?: DiaryEntry;
  startWork?: StartWork;
  startSearch?: StartSearch;
  defaultDate: string;
  today: string;
  onClose: () => void;
}) {
  const [work, setWork] = useState<Work | null>(
    entry
      ? { code: entry.code, title: entry.title, category: entry.category, poster: entry.poster }
      : startWork
        ? { code: startWork.code, title: startWork.title, category: startWork.category, poster: startWork.poster }
        : null
  );
  const [venueHint, setVenueHint] = useState<string | undefined>(startWork?.venue);
  return (
    <Sheet label={entry ? "관람 기록 고치기" : "관람 기록하기"} onClose={onClose} center="sm">
      <div className="rounded-t-2xl bg-background px-4 pb-5 pt-3 sm:rounded-2xl">
        <div className="flex items-center justify-between">
          <h2 className="font-bold">{entry ? "기록 고치기" : work ? "관람 기록하기" : "어떤 작품을 봤나요?"}</h2>
          <button type="button" onClick={onClose} aria-label="닫기" className="hit-44 -mr-2 rounded-lg p-2 text-muted hover:text-foreground">
            <X className="h-5 w-5" />
          </button>
        </div>
        {work ? (
          <EntryForm
            key={`${work.category}|${work.code}|${work.title}`}
            uid={uid}
            work={work}
            entry={entry}
            venueHint={venueHint}
            defaultDate={defaultDate}
            today={today}
            onRepick={entry ? undefined : () => setWork(null)}
            onPoster={(poster) => setWork((w) => (w && !w.poster ? { ...w, poster } : w))}
            onDone={onClose}
          />
        ) : (
          <WorkPicker
            initial={startSearch}
            onPick={(w, venue) => {
              setWork(w);
              setVenueHint(venue);
            }}
          />
        )}
      </div>
    </Sheet>
  );
}

// ── 작품 찾기 ──

// initial: 이 이름·분야로 열자마자 찾아 둔다 (뮤즈증권 작품 화면에서 넘어올 때)
function WorkPicker({ onPick, initial }: { onPick: (w: Work, venue?: string) => void; initial?: StartSearch }) {
  const [kind, setKind] = useState<DiaryKind>(initial?.kind ?? "show");
  const [q, setQ] = useState(initial?.q ?? "");
  const [hits, setHits] = useState<WorkHit[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // 더 예전 공연: 찾은 검색어 (같은 검색어로 한 번만), 찾는 중, 찾아서 더한 개수
  const [searched, setSearched] = useState("");
  const [older, setOlder] = useState<{ busy: boolean; added?: number } | null>(null);

  const run = async (query: string, k: DiaryKind) => {
    if (!query.trim()) return;
    setBusy(true);
    setError(null);
    setOlder(null);
    try {
      setHits(await searchWorks(query.trim(), k));
      setSearched(query.trim());
    } catch {
      setHits(null);
      setError("작품을 찾지 못했어요. 잠시 후 다시 찾거나 직접 입력해 주세요.");
    } finally {
      setBusy(false);
    }
  };

  // 최근 1년 결과 아래에 1~9년 전 공연을 이어 붙인다 (이미 나온 공연은 빼고)
  const findOlder = async () => {
    if (!hits || older?.busy) return;
    setOlder({ busy: true });
    setError(null);
    try {
      const more = await searchWorks(searched, "show", true);
      const have = new Set(hits.map((h) => h.code));
      const add = more.filter((h) => !have.has(h.code));
      setHits([...hits, ...add]);
      setOlder({ busy: false, added: add.length });
    } catch {
      setOlder(null);
      setError("예전 공연을 찾지 못했어요. 잠시 후 다시 찾거나 직접 입력해 주세요.");
    }
  };

  const search = (e: React.FormEvent) => {
    e.preventDefault();
    if (!busy) run(q, kind);
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 넘어온 작품 이름으로 한 번 찾아 둔다
    if (initial) run(initial.q, initial.kind);
    // 시트가 열릴 때 한 번만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="mt-3">
      <div className="grid grid-cols-2 rounded-xl bg-foreground/[0.06] p-1" role="group" aria-label="분야">
        {(
          [
            { key: "show", label: "뮤지컬 · 연극" },
            { key: "movie", label: "영화" },
          ] as const
        ).map((k) => (
          <button
            key={k.key}
            type="button"
            aria-pressed={kind === k.key}
            onClick={() => {
              setKind(k.key);
              setHits(null);
              setOlder(null);
            }}
            className={`h-9 rounded-lg text-sm ${kind === k.key ? "bg-background font-bold shadow" : "font-medium text-muted hover:text-foreground"}`}
          >
            {k.label}
          </button>
        ))}
      </div>
      <form onSubmit={search} className="mt-3 flex gap-2" role="search">
        <label className="flex h-11 flex-1 items-center gap-2 rounded-xl border border-foreground/15 px-3 focus-within:border-foreground/40">
          <Search className="h-4 w-4 shrink-0 text-muted" aria-hidden />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={kind === "show" ? "공연 이름 (예: 레베카)" : "영화 이름 (예: 파묘)"}
            aria-label="작품 이름"
            maxLength={50}
            autoFocus
            className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted"
          />
        </label>
        <button type="submit" disabled={!q.trim() || busy} className="h-11 rounded-xl bg-accent px-4 font-semibold text-background disabled:opacity-40">
          {busy ? "찾는 중" : "찾기"}
        </button>
      </form>
      {kind === "show" && <p className="mt-2 text-xs text-muted">최근 1년 안에 공연한 작품을 먼저 찾아요. 예전 공연은 결과 아래 ‘더 예전 공연 찾기’로.</p>}
      {busy && <p className="mt-2 text-xs text-muted">공공데이터를 바로 찾아보는 거라 조금 걸릴 수 있어요 (같은 검색어는 다음부턴 빨라요).</p>}

      {error && (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      )}

      {hits && (
        <div aria-live="polite">
          {hits.length === 0 ? (
            <p className="mt-4 text-center text-sm text-muted">찾는 작품이 없어요.</p>
          ) : (
            <ul className="mt-3 flex max-h-[45dvh] flex-col gap-1 overflow-y-auto">
              {hits.map((h) => (
                <li key={h.code}>
                  <button
                    type="button"
                    onClick={() =>
                      onPick({ code: h.code, title: h.title, category: h.category, poster: h.poster }, h.venue)
                    }
                    className="flex w-full items-center gap-3 rounded-xl p-2 text-left hover:bg-foreground/[0.06]"
                  >
                    {h.category === "영화" ? (
                      <span
                        aria-hidden
                        className="flex h-12 w-8 shrink-0 items-center justify-center rounded-md text-sm font-bold"
                        style={{ backgroundColor: `${CATEGORY_COLOR["영화"]}40` }}
                      >
                        {h.title.slice(0, 1)}
                      </span>
                    ) : (
                      <span className="h-12 w-8 shrink-0">
                        <Poster e={h} size="sm" />
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">
                        {h.title}
                        <span className="ml-1.5 text-xs text-muted">{h.category}</span>
                      </span>
                      <span className="block truncate text-sm text-muted">{h.sub}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {kind === "show" && !busy && older?.added === undefined && (
            <button
              type="button"
              onClick={findOlder}
              disabled={older?.busy}
              className="mt-3 h-10 w-full rounded-xl border border-foreground/15 text-sm font-medium hover:bg-foreground/[0.06] disabled:opacity-50"
            >
              {older?.busy ? "예전 공연 찾는 중…" : "더 예전 공연 찾기 (9년 전까지)"}
            </button>
          )}
          {older?.added !== undefined && (
            <p className="mt-3 text-center text-xs text-muted">
              {older.added > 0 ? `9년 전까지의 공연 ${older.added}편을 더 찾았어요.` : "9년 전까지 찾아봤지만 더 나온 공연이 없어요."}
            </p>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={() => onPick({ code: "", title: q.trim(), category: kind === "movie" ? "영화" : "뮤지컬" })}
        className="mt-4 text-sm text-muted underline-offset-2 hover:text-foreground hover:underline"
      >
        목록에 없나요? 직접 입력하기
      </button>
    </div>
  );
}

// ── 자세히 ──

const inputClass = "h-11 w-full rounded-xl border border-foreground/15 bg-transparent px-3 text-base outline-none focus:border-foreground/40";

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-sm font-medium">
        {label}
        {hint && <span className="ml-1.5 font-normal text-muted">{hint}</span>}
      </span>
      <span className="mt-1 block">{children}</span>
    </label>
  );
}

function EntryForm({
  uid,
  work,
  entry,
  venueHint,
  defaultDate,
  today,
  onRepick,
  onPoster,
  onDone,
}: {
  uid: string;
  work: Work;
  entry?: DiaryEntry;
  venueHint?: string;
  defaultDate: string;
  today: string;
  onRepick?: () => void;
  onPoster: (poster: string) => void;
  onDone: () => void;
}) {
  const manual = !work.code;
  const [title, setTitle] = useState(work.title);
  const [category, setCategory] = useState<DiaryCategory>(work.category);
  const [date, setDate] = useState(entry?.date ?? defaultDate);
  const [time, setTime] = useState(entry?.time ?? "");
  const [venue, setVenue] = useState(entry?.venue ?? venueHint ?? "");
  const [seat, setSeat] = useState(entry?.seat ?? "");
  const [cast, setCast] = useState<string[]>(entry?.cast ?? []);
  const [castOptions, setCastOptions] = useState<string[] | null>(work.code ? null : []);
  const [extraCast, setExtraCast] = useState("");
  const [price, setPrice] = useState(entry?.price !== undefined ? String(entry.price) : "");
  const [rating, setRating] = useState<number | undefined>(entry?.rating);
  const [memo, setMemo] = useState(entry?.memo ?? "");
  const [tags, setTags] = useState<string[]>(entry?.tags ?? []);
  const [color, setColor] = useState<string | undefined>(entry?.color);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // 출연진 전체·포스터·공연장 (못 받으면 직접 입력만)
  useEffect(() => {
    if (!work.code) return;
    let alive = true;
    loadWork(work.code, kindOf(work.category)).then((w) => {
      if (!alive) return;
      setCastOptions(w?.cast ?? []);
      if (w?.poster) onPoster(w.poster);
      if (w?.venue) setVenue((v) => v || w.venue!.slice(0, VENUE_MAX));
    });
    return () => {
      alive = false;
    };
    // 작품이 바뀌면 시트가 새로 그려진다 (key)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 고를 수 있는 배우: 출연진 목록 + 이미 고른(직접 넣은) 배우
  const options = [...new Set([...(castOptions ?? []), ...cast])];
  const toggle = (name: string) =>
    setCast((c) => (c.includes(name) ? c.filter((n) => n !== name) : c.length >= CAST_MAX ? c : [...c, name]));
  const addExtra = () => {
    const name = extraCast.trim().slice(0, 30);
    if (name && !cast.includes(name) && cast.length < CAST_MAX) setCast([...cast, name]);
    setExtraCast("");
  };
  const toggleTag = (t: string) =>
    setTags((ts) => (ts.includes(t) ? ts.filter((x) => x !== t) : ts.length >= TAGS_MAX ? ts : [...ts, t]));

  const priceNum = price.trim() ? Number(price.replace(/[^\d]/g, "")) : undefined;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (manual && !title.trim()) {
      setError("작품 이름을 입력해 주세요.");
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > today) {
      setError("본 날짜를 오늘이나 그 전으로 골라 주세요.");
      return;
    }
    if (priceNum !== undefined && (!Number.isInteger(priceNum) || priceNum > PRICE_MAX)) {
      setError("티켓값을 확인해 주세요.");
      return;
    }
    setBusy(true);
    setError(null);
    const input = {
      code: work.code,
      title: title.trim(),
      category,
      poster: work.poster,
      date,
      time: time || undefined,
      venue,
      seat,
      cast,
      price: priceNum,
      rating,
      memo,
      tags,
      color,
    };
    try {
      if (entry) await updateEntry(uid, entry.id, input);
      else await addEntry(uid, input);
      onDone();
    } catch {
      setError("저장하지 못했어요. 잠시 후 다시 시도해 주세요.");
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!entry || busy) return;
    setBusy(true);
    try {
      await deleteEntry(uid, entry.id);
      onDone();
    } catch {
      setError("지우지 못했어요. 잠시 후 다시 시도해 주세요.");
      setBusy(false);
    }
  };

  const isShow = category !== "영화";

  return (
    <form onSubmit={save} className="mt-3 flex flex-col gap-4">
      {manual ? (
        <div className="grid grid-cols-2 gap-3 rounded-xl bg-foreground/[0.04] p-2.5">
          <Field label="작품 이름" hint="직접 입력">
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} required autoFocus className={inputClass} />
          </Field>
          <Field label="분야">
            <div className="flex h-11 gap-1.5">
              {(["뮤지컬", "연극", "영화"] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={category === c}
                  onClick={() => setCategory(c)}
                  className={`h-full flex-1 rounded-lg border text-sm ${category === c ? "border-accent font-bold" : "border-foreground/15 text-muted"}`}
                >
                  {c}
                </button>
              ))}
            </div>
          </Field>
          {onRepick && (
            <button type="button" onClick={onRepick} className="col-span-2 -mt-1 text-left text-sm text-muted hover:text-foreground hover:underline">
              찾기로 돌아가기
            </button>
          )}
        </div>
      ) : (
        <div className="flex items-center gap-3 rounded-xl bg-foreground/[0.04] p-2.5">
          <Poster e={work} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{work.title}</p>
            <p className="text-sm text-muted">{work.category}</p>
          </div>
          {onRepick && (
            <button type="button" onClick={onRepick} className="shrink-0 text-sm text-muted hover:text-foreground hover:underline">
              다시 고르기
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Field label="본 날짜">
          <input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} required className={inputClass} />
        </Field>
        <Field label={isShow ? "회차 시각" : "상영 시각"} hint="선택">
          <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={inputClass} />
        </Field>
      </div>

      <fieldset>
        <legend className="text-sm font-medium">
          {isShow ? "그날 캐스트" : "출연"}
          <span className="ml-1.5 font-normal text-muted">{cast.length ? `${cast.length}명 고름` : "선택"}</span>
        </legend>
        {castOptions === null ? (
          <p className="mt-2 text-sm text-muted">출연진을 불러오는 중…</p>
        ) : (
          options.length > 0 && (
            <div className="mt-2 flex max-h-40 flex-wrap gap-1.5 overflow-y-auto">
              {options.map((name) => {
                const on = cast.includes(name);
                return (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggle(name)}
                    className={`flex h-8 items-center gap-1 rounded-full border px-3 text-sm ${
                      on ? "border-accent bg-accent/15 font-semibold" : "border-foreground/15 text-muted hover:text-foreground"
                    }`}
                  >
                    {on && <Check className="h-3.5 w-3.5" aria-hidden />}
                    {name}
                  </button>
                );
              })}
            </div>
          )
        )}
        <div className="mt-2 flex gap-2">
          <input
            value={extraCast}
            onChange={(e) => setExtraCast(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                e.preventDefault();
                addExtra();
              }
            }}
            maxLength={30}
            placeholder={options.length ? "목록에 없는 배우" : "배우 이름"}
            aria-label="배우 직접 추가"
            className={`${inputClass} h-10`}
          />
          <button type="button" onClick={addExtra} disabled={!extraCast.trim()} className="h-10 shrink-0 rounded-xl border border-foreground/15 px-3 text-sm font-medium disabled:opacity-40">
            추가
          </button>
        </div>
      </fieldset>

      <div className="grid grid-cols-2 gap-3">
        <Field label={isShow ? "공연장" : "극장"} hint="선택">
          <input value={venue} onChange={(e) => setVenue(e.target.value)} maxLength={VENUE_MAX} className={inputClass} />
        </Field>
        <Field label="좌석" hint="선택">
          <input value={seat} onChange={(e) => setSeat(e.target.value)} maxLength={SEAT_MAX} placeholder={isShow ? "1층 C구역 12열" : "H열 8번"} className={inputClass} />
        </Field>
      </div>

      <Field label="티켓값" hint="선택 · 원">
        <input value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d]/g, "").slice(0, 8))} inputMode="numeric" placeholder="0" className={inputClass} />
      </Field>

      <RatingPicker rating={rating} onChange={setRating} />

      <Field label="감정 태그" hint={`선택 · 최대 ${TAGS_MAX}개`}>
        <div className="flex flex-wrap gap-1.5">
          {EMOTION_TAGS.map((t) => {
            const on = tags.includes(t);
            return (
              <button
                key={t}
                type="button"
                aria-pressed={on}
                onClick={() => toggleTag(t)}
                disabled={!on && tags.length >= TAGS_MAX}
                className={`h-8 rounded-full border px-3 text-sm ${
                  on ? "border-accent bg-accent/15 font-semibold" : "border-foreground/15 text-muted hover:text-foreground"
                } disabled:opacity-40`}
              >
                {t}
              </button>
            );
          })}
        </div>
      </Field>

      <Field label="색" hint="선택 · 달력·목록에 쓸 색">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setColor(undefined)}
            aria-pressed={!color}
            title="자동(분야 기본 색)"
            className={`flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium ${
              !color ? "border-accent font-bold" : "border-foreground/15 text-muted"
            }`}
          >
            <span aria-hidden className="h-3.5 w-3.5 rounded-full border border-foreground/30" style={{ backgroundColor: CATEGORY_COLOR[category] }} />
            자동
          </button>
          {DIARY_COLORS.map((c) => (
            <button
              key={c.value}
              type="button"
              onClick={() => setColor(c.value)}
              aria-pressed={color === c.value}
              aria-label={c.label}
              title={c.label}
              className={`h-8 w-8 shrink-0 rounded-full ${color === c.value ? "ring-2 ring-offset-2 ring-offset-background ring-accent" : ""}`}
              style={{ backgroundColor: c.value }}
            />
          ))}
        </div>
      </Field>

      <Field label="한 줄 메모" hint={`${memo.length}/${MEMO_MAX}`}>
        <textarea
          value={memo}
          onChange={(e) => setMemo(e.target.value.slice(0, MEMO_MAX))}
          rows={3}
          placeholder="오늘 무대는 어땠나요?"
          className="w-full resize-none rounded-xl border border-foreground/15 bg-transparent px-3 py-2.5 text-base outline-none focus:border-foreground/40"
        />
      </Field>

      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}

      <div className="flex gap-2">
        {entry &&
          (confirmDelete ? (
            <button type="button" onClick={remove} disabled={busy} className="h-12 flex-1 rounded-xl bg-danger/15 font-semibold text-danger disabled:opacity-40">
              정말 지우기
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              aria-label="기록 지우기"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-foreground/15 text-muted hover:text-danger"
            >
              <Trash2 className="h-5 w-5" />
            </button>
          ))}
        <button type="submit" disabled={busy} className="h-12 flex-1 rounded-xl bg-accent font-semibold text-background hover:opacity-90 disabled:opacity-40">
          {busy ? "저장하는 중…" : entry ? "고친 내용 저장" : "기록하기"}
        </button>
      </div>
    </form>
  );
}

// 별 5개: 누르면 그 별까지 꽉 찬 별, 한 번 더 누르면 반 개 (10단계로 저장)
function RatingPicker({ rating, onChange }: { rating?: number; onChange: (r: number | undefined) => void }) {
  return (
    <fieldset>
      <legend className="text-sm font-medium">
        별점
        <span className="ml-1.5 font-normal text-muted">{rating ? `${rating / 2}점` : "선택"}</span>
      </legend>
      <div className="mt-1 flex items-center gap-1">
        {Array.from({ length: 5 }, (_, i) => {
          const full = (i + 1) * 2;
          const value = rating ?? 0;
          const Icon = value >= full ? Star : value === full - 1 ? StarHalf : Star;
          const lit = value >= full - 1;
          return (
            <button
              key={i}
              type="button"
              onClick={() => onChange(value === full ? full - 1 : full)}
              aria-label={`별 ${i + 1}개${value === full ? " (한 번 더 누르면 반 개)" : ""}`}
              className="hit-44 rounded-md p-1"
            >
              <Icon className={`h-7 w-7 ${lit ? "fill-current text-warn" : "text-foreground/20"}`} aria-hidden />
            </button>
          );
        })}
        {rating !== undefined && (
          <button type="button" onClick={() => onChange(undefined)} className="ml-2 text-sm text-muted hover:text-foreground hover:underline">
            지우기
          </button>
        )}
      </div>
    </fieldset>
  );
}
