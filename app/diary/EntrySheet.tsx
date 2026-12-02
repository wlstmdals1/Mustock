"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Camera, Check, ChevronDown, Expand, Plus, Share2, Star, StarHalf, Trash2, X } from "lucide-react";
import { Sheet } from "@/app/components/Sheet";
import {
  addEntry,
  addPlan,
  CAST_MAX,
  deleteEntry,
  deletePlan,
  updatePlan,
  kindOf,
  loadEntryPhoto,
  loadWork,
  MEMO_MAX,
  PRICE_MAX,
  SEAT_MAX,
  THUMB_MAX_CHARS,
  updateEntry,
  VENUE_MAX,
  type PhotoChange,
} from "@/app/lib/diary";
import { bookNo, daysUntil, DIARY_CATEGORY_COLOR, DIARY_COLORS, EMOTION_TAGS, entrySuggestions, findPoster, TAGS_MAX, type DiaryCategory, type DiaryEntry, type DiaryPlan } from "@/app/lib/diary-stats";
import { groupDigits } from "@/app/lib/format";
import { useMarket } from "@/app/lib/market";
import { compressImage } from "@/app/lib/social";
import { Poster } from "./parts";
import type { StartSearch, StartWork } from "./DiaryShell";
import { TicketShareSheet } from "./ShareImage";
import type { SharedRecord } from "@/app/lib/diary-share";

interface Work {
  code: string;
  title: string;
  category: DiaryCategory;
  poster?: string;
}

// 저장 결과: 새 기록 id, 연결이 느려 기다리지 않고 닫았는지 (Firestore 가 기기에 줄 세워 두고 연결되면 보낸다)
export type Saved = { id: string; slow: boolean };

// 기다리는 시간: 이보다 오래 걸리면(지하·로비의 약한 신호) 창을 닫고 '연결되면 저장돼요'
const SAVE_WAIT_MS = 4000;
// '더 남기기'를 펼쳐 두었는지 (이 브라우저에서 기억)
const MORE_KEY = "diary-more-open";

// 쓰던 새 기록 (이 브라우저에만, 계정마다). 창을 닫거나 브라우저가 꺼져도 다시 열면 이어 쓴다. 사진은 커서 넣지 않는다
const DRAFT_KEY = "diary-draft";
const DRAFT_DAYS = 7;
interface Draft {
  title: string;
  category: DiaryCategory;
  date: string;
  time: string;
  venue: string;
  seat: string;
  cast: string[];
  price: string;
  rating?: number;
  memo: string;
  tags: string[];
  color?: string;
  at: number;
}
function readDraft(key: string): Draft | null {
  try {
    const d = JSON.parse(localStorage.getItem(key) ?? "null") as Draft | null;
    if (!d || typeof d.title !== "string" || !Array.isArray(d.cast) || Date.now() - d.at > DRAFT_DAYS * 86_400_000) return null;
    return d;
  } catch {
    return null;
  }
}
function writeDraft(key: string, d: Draft | null) {
  try {
    if (d) localStorage.setItem(key, JSON.stringify(d));
    else localStorage.removeItem(key);
  } catch {}
}
const ago = (at: number) => {
  const m = Math.round((Date.now() - at) / 60_000);
  return m < 1 ? "방금" : m < 60 ? `${m}분 전` : m < 1440 ? `${Math.round(m / 60)}시간 전` : `${Math.round(m / 1440)}일 전`;
};

// 기록하기·고치기 시트: 바로 자세히(작품 찾기 없이 직접 입력, 또는 뮤즈증권에서 넘어온 작품으로).
// inline: 시트로 띄우지 않고 다이어리 장 안에 그대로 펼친다 (한 달 다이어리 Notebook.tsx — 다이어리에 바로 쓰는 것처럼, 칸은 globals.css .nb-write 가 줄 노트 모양으로)
export function EntrySheet({
  inline = false,
  uid,
  entries,
  entry,
  round,
  badge,
  plan,
  startWork,
  startSearch,
  defaultDate,
  today,
  onClose,
  onSaved,
}: {
  uid: string;
  entries: DiaryEntry[]; // 내 기록 전체 (공연장·좌석·배우 자동완성)
  entry?: DiaryEntry;
  round?: number; // 고치는 기록의 회차·기념 도장 (티켓 그림에)
  badge?: string;
  plan?: DiaryPlan; // 예매한 공연 고치기 (그날이 지났으면 관람 기록으로 바꾸기)
  startWork?: StartWork;
  startSearch?: StartSearch; // 뮤즈증권에서 넘어온 제목·분야를 미리 채워 둔다 (작품 찾기는 안 한다)
  defaultDate: string;
  today: string;
  onClose: () => void;
  onSaved: (s: Saved) => void;
  inline?: boolean;
}) {
  const [work, setWork] = useState<Work>(
    entry
      ? { code: entry.code, title: entry.title, category: entry.category, poster: entry.poster }
      : plan
        ? { code: plan.code, title: plan.title, category: plan.category, poster: plan.poster }
        : startWork
        ? { code: startWork.code, title: startWork.title, category: startWork.category, poster: startWork.poster }
        : {
            code: startSearch?.code ?? "",
            title: startSearch?.q ?? "",
            category: startSearch?.category ?? (startSearch?.kind === "movie" ? "영화" : "뮤지컬"),
          }
  );
  // 쓰던 내용이 있으면 바깥 누르기·Esc·닫기에 바로 닫지 않고 버릴지 묻는다 (로비에서 잘못 한 번 눌러 다 날아가지 않게)
  const dirty = useRef(false);
  const [askDiscard, setAskDiscard] = useState(false);
  const requestClose = () => (dirty.current ? setAskDiscard(true) : onClose());
  const [formKey, setFormKey] = useState(0); // '새로 쓰기': 불러온 초안을 버리고 빈 창으로
  const [sharing, setSharing] = useState(false);
  const label = entry ? "관람 기록 고치기" : plan ? (plan.date > today ? "예매 고치기" : "관람 기록 남기기") : "관람 기록하기";
  const body = (
      <div className={inline ? "nb-write" : "rounded-t-2xl bg-background px-4 pt-3 sm:rounded-2xl"}>
        <div className="flex items-center justify-between">
          <h2 className="font-bold">{entry ? "기록 고치기" : plan ? (plan.date > today ? "예매 고치기" : "관람 기록 남기기") : "관람 기록하기"}</h2>
          <span className="-mr-2 flex items-center">
            {/* 저장된 기록을 티켓 그림으로 (고치는 중인 내용이 아니라 저장된 내용) */}
            {entry && round && (
              <button
                type="button"
                onClick={() => setSharing(true)}
                className="hit-44 flex items-center gap-1 rounded-lg px-2 py-2 text-sm font-medium text-muted hover:text-foreground"
              >
                <Share2 className="h-4 w-4" aria-hidden />
                티켓 그림
              </button>
            )}
            <button type="button" onClick={requestClose} aria-label="닫기" className="hit-44 rounded-lg p-2 text-muted hover:text-foreground">
              <X className="h-5 w-5" />
            </button>
          </span>
        </div>
        <EntryForm
          key={formKey}
          uid={uid}
          entries={entries}
          work={work}
          entry={entry}
          plan={plan}
          venueHint={startWork?.venue}
          shared={startSearch?.shared}
          defaultDate={defaultDate}
          today={today}
          onPoster={(poster) => setWork((w) => (!w.poster ? { ...w, poster } : w))}
          onDirty={(d) => (dirty.current = d)}
          askDiscard={askDiscard}
          onKeep={() => setAskDiscard(false)}
          onDiscard={onClose}
          onRestart={() => {
            setAskDiscard(false);
            setFormKey((k) => k + 1);
          }}
          onSaved={(s) => {
            onSaved(s);
            onClose();
          }}
          onDeleted={onClose}
        />
      </div>
  );
  const share = sharing && entry && round && <TicketShareSheet e={entry} round={round} badge={badge} no={bookNo(entries, entry.id)} onClose={() => setSharing(false)} />;
  if (inline) {
    return (
      <section aria-label={label}>
        {body}
        {share}
      </section>
    );
  }
  return (
    <Sheet label={label} onClose={requestClose} center="sm">
      {body}
      {share}
    </Sheet>
  );
}

// ── 자세히 ──

const inputClass =
  "h-11 w-full rounded-xl border border-foreground/15 bg-transparent px-3 text-base outline-none focus:border-foreground/40 aria-[invalid=true]:border-danger";
const chipClass = (on: boolean) =>
  `flex h-10 items-center gap-1 rounded-full border px-3.5 text-sm pointer-coarse:h-11 ${
    on ? "border-[#e0b75a] bg-[#e0b75a]/15 font-semibold" : "border-foreground/15 text-muted hover:text-foreground"
  }`;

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

type ErrorField = "title" | "date" | "price" | null;

function EntryForm({
  uid,
  entries,
  work,
  entry,
  plan,
  venueHint,
  shared,
  defaultDate,
  today,
  onPoster,
  onDirty,
  askDiscard,
  onKeep,
  onDiscard,
  onRestart,
  onSaved,
  onDeleted,
}: {
  uid: string;
  entries: DiaryEntry[];
  work: Work;
  entry?: DiaryEntry;
  plan?: DiaryPlan;
  venueHint?: string;
  shared?: SharedRecord; // 같이 본 친구가 보낸 링크의 날짜·시각·공연장·캐스트
  defaultDate: string;
  today: string;
  onPoster: (poster: string) => void;
  onDirty: (dirty: boolean) => void;
  askDiscard: boolean;
  onKeep: () => void;
  onDiscard: () => void;
  onRestart: () => void;
  onSaved: (s: Saved) => void;
  onDeleted: () => void;
}) {
  const manual = !work.code;
  // 쓰던 기록: 새 기록을 빈 창으로 열었을 때만 불러오고 이어 저장한다
  // (뮤즈증권 '다이어리에 기록'·'또 기록하기'로 작품을 정해 열었으면 그 작품이 먼저 — 쓰던 기록은 건드리지 않는다)
  const draftKey = !entry && !plan && !work.code && !work.title ? `${DRAFT_KEY}:${uid}` : null;
  const src: Partial<DiaryPlan> | undefined = entry ?? plan ?? shared; // 처음 값 (기록 고치기 · 예매 고치기·기록으로 바꾸기 · 친구 링크)
  const [draft] = useState(() => (draftKey ? readDraft(draftKey) : null));
  const [title, setTitle] = useState(draft?.title ?? work.title);
  const [category, setCategory] = useState<DiaryCategory>(draft?.category ?? work.category);
  const [date, setDate] = useState(draft?.date ?? src?.date ?? defaultDate);
  const [time, setTime] = useState(draft?.time ?? src?.time ?? "");
  const [venue, setVenue] = useState(draft?.venue ?? src?.venue ?? venueHint ?? "");
  const [seat, setSeat] = useState(draft?.seat ?? src?.seat ?? "");
  const [cast, setCast] = useState<string[]>(draft?.cast ?? src?.cast ?? []);
  const [castOptions, setCastOptions] = useState<string[] | null>(work.code ? null : []);
  const [extraCast, setExtraCast] = useState("");
  const [price, setPrice] = useState(draft?.price ?? (src?.price !== undefined ? String(src.price) : ""));
  const [rating, setRating] = useState<number | undefined>(draft ? draft.rating : entry?.rating);
  const [memo, setMemo] = useState(draft?.memo ?? src?.memo ?? "");
  const [tags, setTags] = useState<string[]>(draft?.tags ?? entry?.tags ?? []);
  const [color, setColor] = useState<string | undefined>(draft ? draft.color : entry?.color);
  // 사진: photoChange 는 바꾼 것만 (undefined 그대로 · null 뺌 · 새 큰 사진), thumb 은 기록에 넣을 작은 썸네일
  const [photoChange, setPhotoChange] = useState<PhotoChange>(undefined);
  const [thumb, setThumb] = useState<string | undefined>(entry?.thumb ?? entry?.photo);
  const [storedPhoto, setStoredPhoto] = useState<string | undefined>(); // 고치기: 저장된 큰 사진 (펼쳤을 때 받는다)
  const [viewing, setViewing] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const photoRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ field: ErrorField; text: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);
  const dateRef = useRef<HTMLInputElement>(null);
  const priceRef = useRef<HTMLInputElement>(null);
  const keepRef = useRef<HTMLButtonElement>(null);
  const moreId = useId();
  const errorId = useId();
  const venueList = useId();
  const seatList = useId();
  const castList = useId();

  // 자동완성: 지난 기록의 공연장·좌석·배우 (지금 고치는 기록은 빼고)
  // 포스터 자동으로: 같은 작품 지난 기록의 포스터, 없으면 뮤즈증권 작품 목록(화면이 이미 받아 둔 것)의 포스터 — 외부 요청 없음
  const { listings } = useMarket();
  const others = useMemo(() => (entry ? entries.filter((e) => e.id !== entry.id) : entries), [entries, entry]);
  const found = useMemo(
    () => (work.poster ? undefined : findPoster(others, listings, { title, category })),
    [work.poster, others, listings, title, category]
  );
  const [posterOff, setPosterOff] = useState(false); // 찾은 포스터를 뺐는지
  const poster = work.poster ?? (posterOff ? undefined : found?.url);

  const suggest = useMemo(
    () => entrySuggestions(others, { title, category, venue }),
    [others, title, category, venue]
  );

  // '더 남기기': 고칠 기록에 이미 적은 게 있으면 펼친 채로, 새 기록은 지난번에 둔 대로
  const hasExtras = Boolean(
    (draft && (draft.time || draft.venue || draft.seat || draft.cast.length || draft.price || draft.memo || draft.tags.length || draft.color)) ||
    (plan && (plan.time || plan.venue || plan.seat || plan.cast.length || plan.price !== undefined || plan.memo)) ||
    (shared && (shared.time || shared.venue || shared.cast.length)) ||
    entry && (entry.time || entry.venue || entry.seat || entry.cast.length || entry.price !== undefined || entry.memo || entry.tags?.length || entry.color || entry.thumb || entry.photo)
  );
  const [more, setMore] = useState(hasExtras);
  useEffect(() => {
    if (hasExtras) return;
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- 브라우저에 기억한 값은 그린 뒤에만 읽을 수 있다
      if (localStorage.getItem(MORE_KEY) === "1") setMore(true);
    } catch {}
  }, [hasExtras]);
  const toggleMore = () => {
    setMore((m) => {
      try {
        localStorage.setItem(MORE_KEY, m ? "0" : "1");
      } catch {}
      return !m;
    });
  };

  // 쓰던 내용이 처음과 달라졌는지 (바깥을 눌러 닫을 때 물어볼지)
  const snapshot = JSON.stringify([title, category, date, time, venue, seat, cast, price, rating, memo, tags, color, photoChange === undefined]);
  const [initial] = useState(snapshot);
  const dirty = snapshot !== initial;
  // 중괄호로 감싼다: 화살표가 값을 돌려주면 React 가 그 값을 정리 함수로 불러 화면이 통째로 오류가 난다
  useEffect(() => {
    onDirty(dirty);
  }, [dirty, onDirty]);
  useEffect(() => {
    if (askDiscard) keepRef.current?.focus();
  }, [askDiscard]);

  // 쓰던 기록 이어 저장 (잠깐 멈췄을 때). 적은 게 하나도 없으면 지운다
  const toDraft = (v: Omit<Draft, "at">): Draft | null => {
    const filled = v.title.trim() || v.time || v.venue.trim() || v.seat.trim() || v.cast.length || v.price || v.rating !== undefined || v.memo.trim() || v.tags.length || v.color;
    return filled ? { ...v, at: Date.now() } : null;
  };
  const draftNow = () => toDraft({ title, category, date, time, venue, seat, cast, price, rating, memo, tags, color });
  useEffect(() => {
    if (!draftKey) return;
    // snapshot 이 지금 칸 값을 모두 담고 있어 그것으로 만든다 (값이 바뀔 때마다 0.4초 뒤 한 번)
    const [t0, c0, d0, tm, v0, s0, ca, p0, r0, m0, tg, co] = JSON.parse(snapshot) as [string, DiaryCategory, string, string, string, string, string[], string, number | null, string, string[], string | null];
    const timer = setTimeout(
      () => writeDraft(draftKey, toDraft({ title: t0, category: c0, date: d0, time: tm, venue: v0, seat: s0, cast: ca, price: p0, rating: r0 ?? undefined, memo: m0, tags: tg, color: co ?? undefined })),
      400
    );
    return () => clearTimeout(timer);
  }, [draftKey, snapshot]);
  const clearDraft = () => draftKey && writeDraft(draftKey, null);

  // 고치기: 사진이 있는 기록은 펼쳤을 때 큰 사진을 받아 미리보기로
  useEffect(() => {
    if (!more || !entry || !(entry.thumb || entry.photo) || storedPhoto) return;
    let alive = true;
    loadEntryPhoto(uid, entry)
      .then((p) => alive && p && setStoredPhoto(p))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [more, entry, uid, storedPhoto]);

  const pickPhoto = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return setPhotoError("사진 파일만 올릴 수 있어요.");
    setPhotoBusy(true);
    setPhotoError(null);
    try {
      const [full, small] = await Promise.all([
        compressImage(file),
        compressImage(file, [[240, 0.72], [180, 0.62], [140, 0.5]], THUMB_MAX_CHARS),
      ]);
      setPhotoChange(full);
      setThumb(small);
    } catch (e) {
      setPhotoError(e instanceof Error ? e.message : "사진을 읽지 못했어요. 다른 사진을 골라 주세요.");
    } finally {
      setPhotoBusy(false);
      if (photoRef.current) photoRef.current.value = "";
    }
  };
  const removePhoto = () => {
    setPhotoChange(null);
    setThumb(undefined);
  };
  const preview = photoChange === null ? undefined : (photoChange ?? storedPhoto ?? thumb);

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
  // 누르면 바로 넣는 배우: 같은 작품에서 본 배우 먼저, 아니면 자주 본 배우 (출연진 목록에 이미 있는 배우는 빼고)
  const castSuggest = suggest.cast.filter((n) => !options.includes(n)).slice(0, 8);
  const toggle = (name: string) =>
    setCast((c) => (c.includes(name) ? c.filter((n) => n !== name) : c.length >= CAST_MAX ? c : [...c, name]));
  const addExtra = () => {
    const name = extraCast.trim().slice(0, 30);
    if (name && !cast.includes(name) && cast.length < CAST_MAX) setCast([...cast, name]);
    setExtraCast("");
  };
  const toggleTag = (t: string) =>
    setTags((ts) => (ts.includes(t) ? ts.filter((x) => x !== t) : ts.length >= TAGS_MAX ? ts : [...ts, t]));

  const priceNum = price ? Number(price) : undefined;

  // 틀린 칸으로 바로 옮겨 간다 (화면 읽기 프로그램도 그 칸과 오류 문장을 같이 읽는다)
  const fail = (field: ErrorField, text: string) => {
    setError({ field, text });
    if (field === "price") setMore(true);
    requestAnimationFrame(() => (field === "title" ? titleRef : field === "date" ? dateRef : priceRef).current?.focus());
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (manual && !title.trim()) return fail("title", "작품 이름을 입력해 주세요.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return fail("date", "날짜를 골라 주세요.");
    // 이미 남긴 관람 기록은 미래로 옮길 수 없다 (예매는 새로 남긴다). 예매는 2년 안쪽까지
    if (entry && date > today) return fail("date", "본 날짜를 오늘이나 그 전으로 골라 주세요.");
    if (daysUntil(date, today) > 730) return fail("date", "예매한 공연은 2년 안쪽 날짜로 남길 수 있어요.");
    if (priceNum !== undefined && (!Number.isInteger(priceNum) || priceNum > PRICE_MAX))
      return fail("price", `티켓값은 ${groupDigits(PRICE_MAX)}원까지 적을 수 있어요.`);
    setBusy(true);
    setError(null);
    const input = {
      code: work.code,
      title: title.trim(),
      category,
      poster,
      // 예전 기록 안의 사진은 사진을 그대로 둘 때만 남긴다 (바꾸거나 빼면 지운다)
      photo: photoChange === undefined ? entry?.photo : undefined,
      thumb: photoChange === undefined ? entry?.thumb : photoChange ? thumb : undefined,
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
    // 오늘 이후 = 예매한 공연 (별점·감정·사진·색은 본 뒤에). 예매를 기록으로 바꾸면 기록을 남긴 뒤 예매를 지운다
    const planInput = { code: input.code, title: input.title, category, poster: input.poster, date, time: input.time, venue, seat, cast, price: priceNum, memo };
    const saving = future
      ? plan
        ? { id: plan.id, done: updatePlan(uid, plan.id, planInput) }
        : addPlan(uid, planInput)
      : entry
        ? { id: entry.id, done: updateEntry(uid, entry.id, input, photoChange) }
        : (() => {
            const added = addEntry(uid, input, photoChange || undefined);
            return plan ? { id: added.id, done: added.done.then(() => deletePlan(uid, plan.id)) } : added;
          })();
    const slow = new Promise<"slow">((r) => setTimeout(() => r("slow"), SAVE_WAIT_MS));
    try {
      const r = await Promise.race([saving.done.then(() => "ok" as const), slow]);
      clearDraft();
      if (r === "slow") saving.done.catch((err) => console.warn("관람 기록을 보내지 못했어요", err));
      onSaved({ id: saving.id, slow: r === "slow" });
    } catch {
      fail(null, "저장하지 못했어요. 잠시 후 다시 시도해 주세요.");
      setBusy(false);
    }
  };

  const remove = async () => {
    if ((!entry && !plan) || busy) return;
    setBusy(true);
    try {
      if (entry) await deleteEntry(uid, entry.id);
      else if (plan) await deletePlan(uid, plan.id);
      onDeleted();
    } catch {
      setError({ field: null, text: "지우지 못했어요. 잠시 후 다시 시도해 주세요." });
      setBusy(false);
    }
  };

  const isShow = category !== "영화";
  // 오늘 이후 날짜 = 예매한 공연 (이미 남긴 관람 기록은 미래로 옮기지 않는다)
  const future = !entry && date > today;
  const invalid = (f: ErrorField) => (error?.field === f ? { "aria-invalid": true, "aria-describedby": errorId } : {});

  return (
    <form onSubmit={save} className="mt-3 flex flex-col gap-4">
      {shared && !entry && !plan && (
        <p role="status" className="rounded-xl bg-[#e0b75a]/10 px-3 py-2 text-sm">
          같이 본 친구가 보낸 기록이에요. 날짜·공연장·캐스트를 채워 뒀어요. <span className="text-muted">내 좌석과 별점을 더해 남겨요.</span>
        </p>
      )}
      {draft && (
        <div role="status" className="flex items-center justify-between gap-3 rounded-xl bg-[#e0b75a]/10 px-3 py-2 text-sm">
          <span>
            쓰던 기록을 불러왔어요 <span className="text-muted">· {ago(draft.at)}</span>
          </span>
          <button
            type="button"
            onClick={() => {
              clearDraft();
              onRestart();
            }}
            className="hit-44 shrink-0 font-semibold text-[#e0b75a] hover:underline"
          >
            새로 쓰기
          </button>
        </div>
      )}

      {manual ? (
        <div className="flex flex-col gap-2">
          <Field label="작품 이름">
            <input
              ref={titleRef}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={100}
              required
              autoFocus
              enterKeyHint="done"
              className={inputClass}
              {...invalid("title")}
            />
          </Field>
          {found && (
            <div className="flex items-center gap-3 rounded-xl bg-foreground/[0.04] p-2">
              {/* eslint-disable-next-line @next/next/no-img-element -- KOPIS·TMDB 포스터 작은 썸네일 (기록 줄과 같은 방식) */}
              <img src={found.url} alt="" className={`h-[54px] w-9 shrink-0 rounded object-cover ${posterOff ? "opacity-30" : ""}`} />
              <p className="min-w-0 flex-1 text-sm">
                {posterOff ? "포스터 없이 남겨요" : found.from === "past" ? "지난 기록의 포스터를 붙여요" : "뮤즈증권에서 찾은 포스터를 붙여요"}
              </p>
              <button type="button" onClick={() => setPosterOff((o) => !o)} className="hit-44 shrink-0 text-sm font-semibold text-muted hover:text-foreground">
                {posterOff ? "붙이기" : "빼기"}
              </button>
            </div>
          )}
          <div role="group" aria-label="분야" className="flex h-11 gap-1.5">
            {(["뮤지컬", "연극", "영화"] as const).map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={category === c}
                onClick={() => setCategory(c)}
                className={`h-full flex-1 rounded-lg border text-sm ${category === c ? "border-[#e0b75a] font-bold" : "border-foreground/15 text-muted"}`}
              >
                {c}
              </button>
            ))}
          </div>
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

      <Field label={future ? "관람 예정일" : "본 날짜"}>
        <input ref={dateRef} type="date" value={date} max={entry ? today : undefined} onChange={(e) => setDate(e.target.value)} required className={inputClass} {...invalid("date")} />
      </Field>
      {future && (
        <p className="-mt-2 text-sm text-[#e0b75a]">
          오늘 이후 날짜라 ‘예매한 공연’으로 남아요. 그날이 지나면 별점·감정을 채워 관람 기록으로 바꿔요.
        </p>
      )}

      {!future && <RatingPicker rating={rating} onChange={setRating} />}

      <button
        type="button"
        onClick={toggleMore}
        aria-expanded={more}
        aria-controls={moreId}
        className="flex h-11 items-center justify-between rounded-xl bg-foreground/[0.04] px-3 text-sm font-semibold hover:bg-foreground/[0.07]"
      >
        <span>
          더 남기기 <span className="font-normal text-muted">{future ? "공연 시각 · 캐스트 · 좌석 · 티켓값 · 메모" : "사진 · 캐스트 · 좌석 · 메모 · 감정"}</span>
        </span>
        <ChevronDown className={`h-4 w-4 text-muted transition-transform ${more ? "rotate-180" : ""}`} aria-hidden />
      </button>

      <div id={moreId} hidden={!more} className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label={isShow ? "공연 시각" : "상영 시각"}>
            <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={inputClass} />
          </Field>
          <Field label={isShow ? "공연장" : "극장"}>
            <input value={venue} onChange={(e) => setVenue(e.target.value)} maxLength={VENUE_MAX} list={venueList} autoComplete="off" className={inputClass} />
            <datalist id={venueList}>
              {suggest.venues.map((v) => (
                <option key={v} value={v} />
              ))}
            </datalist>
          </Field>
        </div>

        <fieldset>
          <legend className="text-sm font-medium">
            {isShow ? "그날 캐스트" : "출연"}
            {cast.length > 0 && <span className="ml-1.5 font-normal text-muted">{cast.length}명</span>}
          </legend>
          {castOptions === null ? (
            <p className="mt-2 text-sm text-muted">출연진을 불러오는 중…</p>
          ) : (
            options.length > 0 && (
              <div className="mt-2 flex max-h-44 flex-wrap gap-2 overflow-y-auto">
                {options.map((name) => {
                  const on = cast.includes(name);
                  return (
                    <button key={name} type="button" aria-pressed={on} onClick={() => toggle(name)} className={chipClass(on)}>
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
              placeholder={options.length ? "목록에 없는 배우" : "배우 이름을 쓰고 추가"}
              aria-label="배우 이름"
              list={castList}
              autoComplete="off"
              enterKeyHint="enter"
              className={inputClass}
            />
            <button type="button" onClick={addExtra} disabled={!extraCast.trim()} className="h-11 shrink-0 rounded-xl border border-foreground/15 px-4 text-sm font-medium disabled:opacity-40">
              추가
            </button>
            <datalist id={castList}>
              {suggest.cast.map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
          </div>
          {castSuggest.length > 0 && cast.length < CAST_MAX && (
            <div className="mt-2">
              <p className="text-xs text-muted">{suggest.sameWork ? "이 작품에서 본 배우" : "자주 본 배우"} · 누르면 넣어요</p>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {castSuggest.map((name) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => toggle(name)}
                    className="flex h-10 items-center gap-1 rounded-full border border-dashed border-foreground/25 px-3.5 text-sm text-muted hover:text-foreground pointer-coarse:h-11"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden />
                    <span className="sr-only">넣기: </span>
                    {name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </fieldset>

        <div className="grid grid-cols-2 gap-3">
          <Field label="좌석">
            <input
              value={seat}
              onChange={(e) => setSeat(e.target.value)}
              maxLength={SEAT_MAX}
              placeholder={isShow ? "R석 1층 C열 12" : "H열 8번"}
              list={seatList}
              autoComplete="off"
              className={inputClass}
            />
            <datalist id={seatList}>
              {suggest.seats.map((v) => (
                <option key={v} value={v} />
              ))}
            </datalist>
          </Field>
          <Field label="티켓값" hint="원">
            <input
              ref={priceRef}
              value={price ? groupDigits(Number(price)) : ""}
              onChange={(e) => setPrice(e.target.value.replace(/[^\d]/g, "").replace(/^0+(?=\d)/, "").slice(0, 8))}
              inputMode="numeric"
              placeholder="0"
              className={`${inputClass} tabular-nums`}
              {...invalid("price")}
            />
          </Field>
        </div>

        <Field label="한 줄 메모" hint={`${memo.length}/${MEMO_MAX}`}>
          <textarea
            value={memo}
            onChange={(e) => setMemo(e.target.value.slice(0, MEMO_MAX))}
            rows={3}
            placeholder="오늘 무대는 어땠나요?"
            className="w-full resize-none rounded-xl border border-foreground/15 bg-transparent px-3 py-2.5 text-base outline-none focus:border-foreground/40"
          />
        </Field>

        <fieldset hidden={future}>
          <legend className="text-sm font-medium">
            감정 <span className="ml-1 font-normal text-muted">{tags.length ? `${tags.length}/${TAGS_MAX}` : `${TAGS_MAX}개까지`}</span>
          </legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {EMOTION_TAGS.map((t) => {
              const on = tags.includes(t);
              return (
                <button key={t} type="button" aria-pressed={on} onClick={() => toggleTag(t)} disabled={!on && tags.length >= TAGS_MAX} className={`${chipClass(on)} disabled:opacity-40`}>
                  {t}
                </button>
              );
            })}
          </div>
        </fieldset>

        <div hidden={future}>
          <span className="text-sm font-medium">내 사진</span>
          <span className="ml-1.5 text-sm text-muted">포스터 대신 보여요</span>
          <input ref={photoRef} type="file" accept="image/*" hidden onChange={(e) => pickPhoto(e.target.files?.[0])} />
          {preview ? (
            <div className="relative mt-1">
              <button type="button" onClick={() => setViewing(true)} aria-label="사진 크게 보기" className="block w-full">
                {/* eslint-disable-next-line @next/next/no-img-element -- 브라우저에서 줄인 data URL 이라 next/image 최적화 대상이 아님 */}
                <img src={preview} alt="" className="h-36 w-full rounded-xl border border-foreground/10 object-cover" />
                <span className="absolute bottom-2 left-2 flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-1 text-xs font-medium text-white">
                  <Expand className="h-3.5 w-3.5" aria-hidden />
                  크게 보기
                </span>
              </button>
              <button
                type="button"
                onClick={removePhoto}
                aria-label="사진 빼기"
                className="hit-44 absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => photoRef.current?.click()}
              disabled={photoBusy}
              className="mt-1 flex h-11 items-center gap-1.5 rounded-xl border border-foreground/15 px-3 text-sm font-medium text-muted hover:text-foreground disabled:opacity-40"
            >
              <Camera className="h-4 w-4" aria-hidden />
              {photoBusy ? "줄이는 중…" : "사진 추가"}
            </button>
          )}
          {photoError && <p className="mt-1 text-xs text-danger">{photoError}</p>}
        </div>

        <fieldset hidden={future}>
          <legend className="text-sm font-medium">
            색 <span className="ml-1 font-normal text-muted">달력·목록 점 색</span>
          </legend>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => setColor(undefined)} aria-pressed={!color} className={`${chipClass(!color)} gap-1.5 px-3`}>
              <span aria-hidden className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: DIARY_CATEGORY_COLOR[category] }} />
              분야 색
            </button>
            {DIARY_COLORS.map((c) => (
              <button
                key={c.value}
                type="button"
                onClick={() => setColor(c.value)}
                aria-pressed={color === c.value}
                aria-label={c.label}
                title={c.label}
                className={`h-10 w-10 shrink-0 rounded-full pointer-coarse:h-11 pointer-coarse:w-11 ${color === c.value ? "ring-2 ring-foreground ring-offset-2 ring-offset-background" : ""}`}
                style={{ backgroundColor: c.value }}
              />
            ))}
          </div>
        </fieldset>
      </div>

      {/* 저장 줄: 긴 창을 내려가지 않아도 늘 보이게 아래에 붙는다 */}
      <div className="sticky bottom-0 -mx-4 mt-1 border-t border-foreground/10 bg-background px-4 pb-4 pt-3">
        {askDiscard ? (
          <div role="alertdialog" aria-labelledby={`${errorId}-discard`}>
            <p id={`${errorId}-discard`} className="text-sm font-semibold">
              쓰던 기록을 버릴까요?
            </p>
            <div className="mt-2 flex gap-2">
              <button ref={keepRef} type="button" onClick={onKeep} className="h-12 flex-1 rounded-xl bg-accent font-semibold text-background hover:opacity-90">
                계속 쓰기
              </button>
              {draftKey && (
                <button
                  type="button"
                  onClick={() => {
                    writeDraft(draftKey, draftNow());
                    onDiscard();
                  }}
                  className="h-12 flex-1 rounded-xl border border-foreground/15 font-semibold"
                >
                  나중에 쓰기
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  clearDraft();
                  onDiscard();
                }}
                className="h-12 flex-1 rounded-xl bg-danger/15 font-semibold text-danger"
              >
                버리기
              </button>
            </div>
            {draftKey && <p className="mt-2 text-xs text-muted">나중에 쓰기를 누르면 이 기기에 두었다가 다음에 기록하기를 열 때 이어 써요. 사진은 빼고 남아요.</p>}
          </div>
        ) : (
          <>
            {error && (
              <p id={errorId} role="alert" className="mb-2 text-sm text-danger">
                {error.text}
              </p>
            )}
            {confirmDelete && <p className="mb-2 text-sm text-muted">{entry ? "사진까지 함께 지워지고 되돌릴 수 없어요." : "예매를 지워요. 되돌릴 수 없어요."}</p>}
            <div className="flex gap-2">
              {(entry || plan) &&
                (confirmDelete ? (
                  <button type="button" onClick={remove} disabled={busy} className="h-12 flex-1 rounded-xl bg-danger/15 font-semibold text-danger disabled:opacity-40">
                    정말 지우기
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    aria-label={entry ? "기록 지우기" : "예매 지우기"}
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-foreground/15 text-muted hover:text-danger"
                  >
                    <Trash2 className="h-5 w-5" />
                  </button>
                ))}
              <button type="submit" disabled={busy} className="h-12 flex-1 rounded-xl bg-accent font-semibold text-background hover:opacity-90 disabled:opacity-40">
                {busy ? "저장하는 중…" : future ? (plan ? "고친 예매 저장" : "예매한 공연으로 남기기") : entry ? "고친 내용 저장" : plan ? "관람 기록으로 남기기" : "기록하기"}
              </button>
            </div>
          </>
        )}
      </div>

      {viewing && preview && (
        <Sheet label="사진 크게 보기" onClose={() => setViewing(false)} center>
          <div className="relative rounded-2xl bg-black p-2">
            {/* eslint-disable-next-line @next/next/no-img-element -- 브라우저에서 줄인 data URL */}
            <img src={preview} alt="직접 올린 관람 사진" className="max-h-[78dvh] w-full rounded-xl object-contain" />
            <button
              type="button"
              onClick={() => setViewing(false)}
              aria-label="닫기"
              className="hit-44 absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </Sheet>
      )}
    </form>
  );
}

// 별 5개: 누르면 그 별까지 꽉 찬 별, 같은 별을 한 번 더 누르면 반 개 (10단계로 저장)
function RatingPicker({ rating, onChange }: { rating?: number; onChange: (r: number | undefined) => void }) {
  return (
    <fieldset>
      <legend className="text-sm font-medium">
        별점
        <span className="ml-1.5 font-normal text-muted">{rating ? `${rating / 2}점 · 같은 별을 다시 누르면 반 개` : "선택"}</span>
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
          <button type="button" onClick={() => onChange(undefined)} className="hit-44 ml-2 text-sm text-muted hover:text-foreground hover:underline">
            지우기
          </button>
        )}
      </div>
    </fieldset>
  );
}
