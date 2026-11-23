"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, Check, Star, StarHalf, Trash2, X } from "lucide-react";
import { Sheet } from "@/app/components/Sheet";
import { addEntry, CAST_MAX, deleteEntry, kindOf, loadWork, MEMO_MAX, PRICE_MAX, SEAT_MAX, updateEntry, VENUE_MAX } from "@/app/lib/diary";
import { DIARY_COLORS, EMOTION_TAGS, TAGS_MAX, type DiaryCategory, type DiaryEntry } from "@/app/lib/diary-stats";
import { CATEGORY_COLOR } from "@/app/lib/data";
import { compressImage } from "@/app/lib/social";
import { Poster } from "./parts";
import type { StartSearch, StartWork } from "./DiaryShell";

interface Work {
  code: string;
  title: string;
  category: DiaryCategory;
  poster?: string;
}

// 기록하기·고치기 시트: 바로 자세히(작품 찾기 없이 직접 입력, 또는 뮤즈증권에서 넘어온 작품으로)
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
  startSearch?: StartSearch; // 뮤즈증권에서 넘어온 제목·분야를 미리 채워 둔다 (작품 찾기는 안 한다)
  defaultDate: string;
  today: string;
  onClose: () => void;
}) {
  const [work, setWork] = useState<Work>(
    entry
      ? { code: entry.code, title: entry.title, category: entry.category, poster: entry.poster }
      : startWork
        ? { code: startWork.code, title: startWork.title, category: startWork.category, poster: startWork.poster }
        : { code: "", title: startSearch?.q ?? "", category: startSearch?.kind === "movie" ? "영화" : "뮤지컬" }
  );
  return (
    <Sheet label={entry ? "관람 기록 고치기" : "관람 기록하기"} onClose={onClose} center="sm">
      <div className="rounded-t-2xl bg-background px-4 pb-5 pt-3 sm:rounded-2xl">
        <div className="flex items-center justify-between">
          <h2 className="font-bold">{entry ? "기록 고치기" : "관람 기록하기"}</h2>
          <button type="button" onClick={onClose} aria-label="닫기" className="hit-44 -mr-2 rounded-lg p-2 text-muted hover:text-foreground">
            <X className="h-5 w-5" />
          </button>
        </div>
        <EntryForm
          uid={uid}
          work={work}
          entry={entry}
          venueHint={startWork?.venue}
          defaultDate={defaultDate}
          today={today}
          onPoster={(poster) => setWork((w) => (!w.poster ? { ...w, poster } : w))}
          onDone={onClose}
        />
      </div>
    </Sheet>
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
  onPoster,
  onDone,
}: {
  uid: string;
  work: Work;
  entry?: DiaryEntry;
  venueHint?: string;
  defaultDate: string;
  today: string;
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
  const [photo, setPhoto] = useState<string | undefined>(entry?.photo);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const photoRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const pickPhoto = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return setPhotoError("사진 파일만 올릴 수 있어요.");
    setPhotoBusy(true);
    setPhotoError(null);
    try {
      setPhoto(await compressImage(file));
    } catch (e) {
      setPhotoError(e instanceof Error ? e.message : "사진을 읽지 못했어요. 다른 사진을 골라 주세요.");
    } finally {
      setPhotoBusy(false);
      if (photoRef.current) photoRef.current.value = "";
    }
  };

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
    // 시트가 열릴 때(이 작품으로) 한 번만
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
      photo,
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
        </div>
      ) : (
        <div className="flex items-center gap-3 rounded-xl bg-foreground/[0.04] p-2.5">
          <Poster e={work} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{work.title}</p>
            <p className="text-sm text-muted">{work.category}</p>
          </div>
        </div>
      )}

      <Field label="내 사진" hint="선택 · 포스터 대신 보여요">
        <input ref={photoRef} type="file" accept="image/*" hidden onChange={(e) => pickPhoto(e.target.files?.[0])} />
        {photo ? (
          <div className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element -- 브라우저에서 줄인 data URL 이라 next/image 최적화 대상이 아님 */}
            <img src={photo} alt="직접 올린 사진 미리보기" className="h-28 w-full rounded-xl border border-foreground/10 object-cover" />
            <button
              type="button"
              onClick={() => setPhoto(undefined)}
              aria-label="사진 빼기"
              className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => photoRef.current?.click()}
            disabled={photoBusy}
            className="flex h-11 items-center gap-1.5 rounded-xl border border-foreground/15 px-3 text-sm font-medium text-muted hover:text-foreground disabled:opacity-40"
          >
            <Camera className="h-4 w-4" aria-hidden />
            {photoBusy ? "줄이는 중…" : "사진 추가"}
          </button>
        )}
        {photoError && <p className="mt-1 text-xs text-danger">{photoError}</p>}
      </Field>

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
