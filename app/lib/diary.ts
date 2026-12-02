"use client";

// 관람 일지 (Firestore) — 본인만 읽고 쓴다 (firestore.rules)
//   users/{uid}/diary/{id}  { code, title, category, poster?, thumb?, photo?(예전), date, time?, venue?, seat?, cast, price?, rating?, memo?, tags?, color?, createdAt, updatedAt }
//   users/{uid}/diaryPlans/{id}  예매한 공연 { code, title, category, poster?, date, time?, venue?, seat?, cast, price?, memo?, createdAt, updatedAt } — 관람 기록과 따로 (회차·결산에 섞이지 않게)
//   users/{uid}/diaryPhotos/{기록 id}  { photo } — 직접 올린 큰 사진. 기록에는 작은 썸네일(thumb)만 둬서 일지를 열 때 큰 사진을 모두 받지 않는다
// 계정을 지우면 같이 지운다 (delete-account.ts). 출연진·포스터는 이미 아는 작품 코드로 서버 API(app/api/diary)가 KOPIS·KOBIS 에서
// 익명 통계(관리자 화면): 새 기록을 남길 때 같은 묶음으로 diaryStats/global·diaryWorks/{작품} 숫자만 +1 (누가 무엇을 봤는지는 남기지 않는다)

import { useEffect, useState } from "react";
import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  getCountFromServer,
  deleteField,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import { firebaseAuth, firebaseConfigured, firestore, USERS } from "./firebase";
import { DIARY_COLORS, diaryColor, EMOTION_TAGS, TAGS_MAX, sortRecent, type DiaryCategory, type DiaryEntry, type DiaryPlan } from "./diary-stats";
import { POSTER_URL } from "./diary-recap";
import { IMAGE_MAX_CHARS } from "./social";
import { cleanBook, cleanCover, cleanStickers, PICKS_MAX, type CustomBook, type NotebookCover, type PlacedSticker } from "./notebook";

// 직접 올린 사진: posts 의 사진과 같은 꼴(줄인 JPEG data URL, firestore.rules 도 같은 정규식)
const PHOTO_RE = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;

const DIARY = "diary";
const PHOTOS = "diaryPhotos";
const PLANS = "diaryPlans";
const PLAN_MAX = 200; // 한꺼번에 들고 있는 예매 (지나면 기록으로 바꾸거나 지운다)
export const THUMB_MAX_CHARS = 30_000; // 썸네일 data URL 한도 (firestore.rules 와 같은 값)
// 한 번에 불러오는 기록 수 (하루 한 편씩 몇 년을 봐도 넘지 않는다)
export const LOAD_MAX = 3000;

// 입력 한도 (firestore.rules 와 같은 값)
export const SEAT_MAX = 40;
export const VENUE_MAX = 60;
export const MEMO_MAX = 300;
export const CAST_MAX = 30;
export const PRICE_MAX = 10_000_000;

export type DiaryKind = "show" | "movie";
export const kindOf = (c: DiaryCategory): DiaryKind => (c === "영화" ? "movie" : "show");

const CATEGORIES: DiaryCategory[] = ["뮤지컬", "연극", "영화"];

function toEntry(d: QueryDocumentSnapshot<DocumentData>): DiaryEntry {
  const v = d.data();
  return {
    id: d.id,
    code: String(v.code ?? ""),
    title: String(v.title ?? ""),
    category: CATEGORIES.includes(v.category) ? v.category : "뮤지컬",
    poster: typeof v.poster === "string" ? v.poster : undefined,
    photo: typeof v.photo === "string" ? v.photo : undefined,
    thumb: typeof v.thumb === "string" ? v.thumb : undefined,
    date: String(v.date ?? ""),
    time: typeof v.time === "string" ? v.time : undefined,
    venue: typeof v.venue === "string" ? v.venue : undefined,
    seat: typeof v.seat === "string" ? v.seat : undefined,
    cast: Array.isArray(v.cast) ? v.cast.filter((c: unknown): c is string => typeof c === "string") : [],
    price: typeof v.price === "number" ? v.price : undefined,
    rating: typeof v.rating === "number" ? v.rating : undefined,
    memo: typeof v.memo === "string" ? v.memo : undefined,
    tags: Array.isArray(v.tags) ? v.tags.filter((t: unknown): t is string => EMOTION_TAGS.includes(t as (typeof EMOTION_TAGS)[number])) : undefined,
    color: diaryColor(v.color),
    // 방금 쓴 기록은 서버 시각이 정해지기 전이라 추정 시각으로
    at: v.createdAt ? d.get("createdAt", { serverTimestamps: "estimate" }).toMillis() : Date.now(),
  };
}

// 내 기록 전체 (실시간 — 다른 기기에서 남긴 기록도 바로 보인다). entries: null = 불러오는 중.
// 못 불러오면 error (빈 일지로 보이면 기록이 지워진 줄 안다) — retry 로 다시 연결
export function useDiary(uid: string | undefined): { entries: DiaryEntry[] | null; error: boolean; retry: () => void } {
  const [state, setState] = useState<{ key: string; list: DiaryEntry[] | null; error: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const key = `${uid}|${attempt}`;
  useEffect(() => {
    if (!uid || !firebaseConfigured) return;
    const q = query(collection(firestore(), USERS, uid, DIARY), limit(LOAD_MAX));
    return onSnapshot(
      q,
      (s) => setState({ key, list: s.docs.map(toEntry), error: false }),
      () => setState({ key, list: null, error: true })
    );
  }, [uid, key]);
  const mine = uid && state?.key === key ? state : null;
  return { entries: mine?.list ?? null, error: Boolean(mine?.error), retry: () => setAttempt((n) => n + 1) };
}

// 첫 화면 카드용: 그해 관람 횟수와 가장 최근 기록 하나만 (일지 전체를 실시간으로 읽지 않는다 — 읽은 문서 수만큼 비용)
export async function loadDiaryPeek(uid: string, year: string): Promise<{ count: number; last?: DiaryEntry }> {
  const coll = collection(firestore(), USERS, uid, DIARY);
  const [count, recent] = await Promise.all([
    getCountFromServer(query(coll, where("date", ">=", `${year}-01-01`), where("date", "<=", `${year}-12-31`))),
    getDocs(query(coll, orderBy("date", "desc"), limit(5))), // 같은 날 여러 번 본 경우까지 회차 시각으로 가린다
  ]);
  return { count: count.data().count, last: sortRecent(recent.docs.map(toEntry))[0] };
}

// 응원 화환 리본 'N회차 관람 중': 내 일지에서 제목이 같은 기록 수 (문서를 읽지 않고 세기만)
// 같은 제목이라도 분야가 다르면 따로 센다 (뮤지컬·영화 '위키드'가 섞이지 않게)
export async function countWatched(uid: string, title: string, category: DiaryCategory): Promise<number> {
  const snap = await getCountFromServer(query(collection(firestore(), USERS, uid, DIARY), where("title", "==", title.trim().slice(0, 100)), where("category", "==", category)));
  return snap.data().count;
}

export type DiaryInput = Omit<DiaryEntry, "id" | "at">;

// ── 예매한 공연 ──

function toPlan(d: QueryDocumentSnapshot<DocumentData>): DiaryPlan {
  const v = d.data();
  return {
    id: d.id,
    code: String(v.code ?? ""),
    title: String(v.title ?? ""),
    category: CATEGORIES.includes(v.category) ? v.category : "뮤지컬",
    poster: typeof v.poster === "string" ? v.poster : undefined,
    date: String(v.date ?? ""),
    time: typeof v.time === "string" ? v.time : undefined,
    venue: typeof v.venue === "string" ? v.venue : undefined,
    seat: typeof v.seat === "string" ? v.seat : undefined,
    cast: Array.isArray(v.cast) ? v.cast.filter((c: unknown): c is string => typeof c === "string") : [],
    price: typeof v.price === "number" ? v.price : undefined,
    memo: typeof v.memo === "string" ? v.memo : undefined,
    at: v.createdAt ? d.get("createdAt", { serverTimestamps: "estimate" }).toMillis() : Date.now(),
  };
}

// 내 예매 (실시간). 못 불러오면(규칙 게시 전 등) 빈 목록 — 관람 기록은 그대로 보인다
export function usePlans(uid: string | undefined): DiaryPlan[] {
  const [state, setState] = useState<{ uid: string; list: DiaryPlan[] } | null>(null);
  useEffect(() => {
    if (!uid || !firebaseConfigured) return;
    return onSnapshot(
      query(collection(firestore(), USERS, uid, PLANS), limit(PLAN_MAX)),
      (s) => setState({ uid, list: s.docs.map(toPlan) }),
      () => setState({ uid, list: [] })
    );
  }, [uid]);
  return state && state.uid === uid ? state.list : [];
}

export type PlanInput = Omit<DiaryPlan, "id" | "at">;

// 예매에 남기는 칸만 (사진·별점·감정·색은 본 뒤에)
function planFields(p: PlanInput, clear: boolean) {
  const all = fields({ ...p, rating: undefined, tags: undefined, color: undefined, photo: undefined, thumb: undefined }, clear);
  for (const k of ["rating", "tags", "color", "photo", "thumb"]) delete all[k];
  return all;
}

export function addPlan(uid: string, p: PlanInput): { id: string; done: Promise<void> } {
  const ref = doc(collection(firestore(), USERS, uid, PLANS));
  return { id: ref.id, done: setDoc(ref, { ...planFields(p, false), createdAt: serverTimestamp() }) };
}

export async function updatePlan(uid: string, id: string, p: PlanInput): Promise<void> {
  await updateDoc(doc(firestore(), USERS, uid, PLANS, id), planFields(p, true));
}

export async function deletePlan(uid: string, id: string): Promise<void> {
  await deleteDoc(doc(firestore(), USERS, uid, PLANS, id));
}
// 사진 바꾸기: undefined = 그대로, null = 빼기, 문자열 = 새 큰 사진 (썸네일은 input.thumb)
export type PhotoChange = string | null | undefined;

// 빈 값은 저장하지 않는다 (고칠 때는 지운다)
function fields(e: DiaryInput, clear: boolean) {
  const none = clear ? deleteField() : undefined;
  const text = (s: string | undefined, max: number) => s?.trim().slice(0, max) || none;
  const out: Record<string, unknown> = {
    code: e.code.slice(0, 20),
    title: e.title.trim().slice(0, 100),
    category: e.category,
    date: e.date,
    cast: [...new Set(e.cast.map((c) => c.trim().slice(0, 30)).filter(Boolean))].slice(0, CAST_MAX),
    // 포스터는 KOPIS·TMDB 그림만 (diary-recap POSTER_URL, 규칙도 같은 주소만 받는다)
    poster: e.poster && POSTER_URL.test(e.poster) ? e.poster : none,
    photo: e.photo && e.photo.length <= IMAGE_MAX_CHARS && PHOTO_RE.test(e.photo) ? e.photo : none,
    thumb: e.thumb && e.thumb.length <= THUMB_MAX_CHARS && PHOTO_RE.test(e.thumb) ? e.thumb : none,
    time: e.time && /^\d{2}:\d{2}$/.test(e.time) ? e.time : none,
    venue: text(e.venue, VENUE_MAX),
    seat: text(e.seat, SEAT_MAX),
    memo: text(e.memo, MEMO_MAX),
    price: e.price !== undefined && Number.isInteger(e.price) && e.price >= 0 && e.price <= PRICE_MAX ? e.price : none,
    rating: e.rating !== undefined && Number.isInteger(e.rating) && e.rating >= 1 && e.rating <= 10 ? e.rating : none,
    tags: e.tags?.length ? [...new Set(e.tags.filter((t) => EMOTION_TAGS.includes(t as (typeof EMOTION_TAGS)[number])))].slice(0, TAGS_MAX) : none,
    color: e.color && DIARY_COLORS.some((c) => c.value === e.color) ? e.color : none,
    updatedAt: serverTimestamp(),
  };
  for (const k of Object.keys(out)) if (out[k] === undefined) delete out[k];
  return out;
}

// ── 익명 통계 ──
export const STATS_GLOBAL = ["diaryStats", "global"] as const;
export const STATS_WORKS = "diaryWorks";
// 작품별 통계 문서 id: "분야_빈칸과 / 를 뺀 제목" — 규칙이 같은 식으로 확인한다 (firestore.rules diaryWorks).
// 빼는 글자는 빈칸과 / 뿐이다 (정규식의 공백 기호는 규칙에서는 ASCII 공백만, JS 에서는 전각 공백까지라 어긋날 수 있다)
// 같은 작품(띄어쓰기만 다른 제목)은 같은 문서로 모인다. title 은 저장하는 기록의 제목과 같은 값(trim·100자)이어야 한다
export const statsTitle = (title: string) => title.trim().slice(0, 100);
export const statsWorkId = (e: Pick<DiaryEntry, "category" | "title">) => `${e.category}_${statsTitle(e.title).replace(/[ /]/g, "")}`;
// 이 브라우저에서 이미 '시작함' 표시를 확인한 계정 (매번 읽지 않게)
const started = new Set<string>();

const okPhoto = (p: string) => p.length <= IMAGE_MAX_CHARS && PHOTO_RE.test(p);

// 새 기록 id 를 먼저 정해 돌려준다 (저장이 끝나기 전에도 화면이 그 기록을 가리킬 수 있게). 저장은 done 으로 기다린다
export function addEntry(uid: string, e: DiaryInput, photo?: string): { id: string; done: Promise<void> } {
  const ref = doc(collection(firestore(), USERS, uid, DIARY));
  return { id: ref.id, done: saveNew(uid, ref, e, photo) };
}

async function saveNew(uid: string, ref: ReturnType<typeof doc>, e: DiaryInput, photo?: string): Promise<void> {
  const db = firestore();
  const data = { ...fields(e, false), createdAt: serverTimestamp() };
  const photoDoc = photo && okPhoto(photo) ? doc(db, USERS, uid, PHOTOS, ref.id) : null;
  try {
    // 기록 + 통계를 한 묶음으로 (규칙이 '이 묶음에서 새로 만드는 내 기록'이 있을 때만 숫자를 +1 하게 한다)
    const meta = doc(db, USERS, uid, "diaryMeta", "started");
    const first = !started.has(uid) && !(await getDoc(meta).then((s) => s.exists()).catch(() => true));
    const lastEntry = `${uid}_${ref.id}`;
    const batch = writeBatch(db);
    batch.set(ref, data);
    if (photoDoc) batch.set(photoDoc, { photo });
    if (first) batch.set(meta, {}); // 내용 없는 표시 (규칙: 지울 수 없고 한 번만 만든다)
    batch.set(doc(db, ...STATS_GLOBAL), { entries: increment(1), ...(first && { users: increment(1) }), lastEntry }, { merge: true });
    batch.set(
      doc(db, STATS_WORKS, statsWorkId(e)),
      { title: statsTitle(e.title), category: e.category, count: increment(1), lastEntry },
      { merge: true }
    );
    await batch.commit();
    started.add(uid);
  } catch {
    // 통계가 막혀도(규칙을 아직 게시하지 않음·다른 탭과 겹침) 기록은 남긴다 — 통계만 빠진다
    await setDoc(ref, data);
    if (photoDoc) await setDoc(photoDoc, { photo });
  }
}

// 한꺼번에 가져오기 (다른 앱·메모장·엑셀에 적어 둔 지난 기록, app/diary/ImportSheet). 한 묶음이라 다 들어가거나 하나도 안 들어간다 (500건까지).
// 익명 통계는 올리지 않는다: 규칙이 한 묶음에 기록 하나일 때만 숫자를 올리고, 지난 기록 수백 건이 '많이 기록된 작품'을 흔들지 않게.
// 연결이 끊겨 있으면 이 기기에 먼저 들어가고(목록에 바로 보인다) 연결되면 저장된다 — 그동안 done 이 끝나지 않는다.
// 만든 기록 id 를 돌려줘 '방금 가져온 n건 되돌리기'(undoImport)가 그것만 지운다
export function importEntries(uid: string, list: DiaryInput[]): { ids: string[]; done: Promise<void> } {
  const db = firestore();
  const batch = writeBatch(db);
  const ids: string[] = [];
  for (const e of list.slice(0, 500)) {
    const ref = doc(collection(db, USERS, uid, DIARY));
    ids.push(ref.id);
    batch.set(ref, { ...fields(e, false), createdAt: serverTimestamp() });
  }
  return { ids, done: batch.commit() };
}

// 방금 가져온 기록 되돌리기: 그 묶음에서 만든 기록만 한 묶음으로 지운다 (가져온 기록에는 사진이 없다)
export async function undoImport(uid: string, ids: string[]): Promise<void> {
  const db = firestore();
  const batch = writeBatch(db);
  for (const id of ids.slice(0, 500)) batch.delete(doc(db, USERS, uid, DIARY, id));
  await batch.commit();
}

export interface DiaryAdminStats {
  entries: number;
  users: number;
  works: { id: string; title: string; category: DiaryCategory; count: number }[];
}

// 관리자: 익명 통계 (기록 내용은 읽지 않는다 — 규칙도 관리자에게 일지를 열어 주지 않는다)
export async function loadDiaryStats(top = 30): Promise<DiaryAdminStats> {
  const db = firestore();
  const [g, w] = await Promise.all([
    getDoc(doc(db, ...STATS_GLOBAL)),
    getDocs(query(collection(db, STATS_WORKS), orderBy("count", "desc"), limit(top))),
  ]);
  // 같은 작품(분야 + 띄어쓰기 뺀 제목)끼리 합친다 — 문서 id 방식을 바꾸기 전(11월 16일)에 쌓인 문서가 따로 있을 수 있다
  const merged = new Map<string, DiaryAdminStats["works"][number]>();
  for (const d of w.docs) {
    const title = String(d.get("title") ?? "");
    const category: DiaryCategory = CATEGORIES.includes(d.get("category")) ? d.get("category") : "뮤지컬";
    const id = statsWorkId({ category, title });
    const prev = merged.get(id);
    merged.set(id, { id, title: prev?.title ?? title, category, count: (prev?.count ?? 0) + Number(d.get("count") ?? 0) });
  }
  return {
    entries: Number(g.get("entries") ?? 0),
    users: Number(g.get("users") ?? 0),
    works: [...merged.values()].sort((a, b) => b.count - a.count),
  };
}

export async function updateEntry(uid: string, id: string, e: DiaryInput, photo: PhotoChange): Promise<void> {
  const db = firestore();
  const photoDoc = doc(db, USERS, uid, PHOTOS, id);
  await Promise.all([
    updateDoc(doc(db, USERS, uid, DIARY, id), fields(e, true)),
    photo === null ? deleteDoc(photoDoc).catch(() => {}) : photo && okPhoto(photo) ? setDoc(photoDoc, { photo }) : null,
  ]);
}

export async function deleteEntry(uid: string, id: string): Promise<void> {
  const db = firestore();
  // 큰 사진 지우기가 막혀도(규칙 게시 전) 기록은 지운다
  await Promise.all([deleteDoc(doc(db, USERS, uid, DIARY, id)), deleteDoc(doc(db, USERS, uid, PHOTOS, id)).catch(() => {})]);
}

// 큰 사진 (고치기 창·크게 보기에서만 받는다). 예전 기록은 기록 안의 photo
export async function loadEntryPhoto(uid: string, e: Pick<DiaryEntry, "id" | "photo" | "thumb">): Promise<string | undefined> {
  if (e.photo) return e.photo;
  if (!e.thumb) return undefined;
  const s = await getDoc(doc(firestore(), USERS, uid, PHOTOS, e.id));
  const p = s.get("photo");
  return typeof p === "string" ? p : e.thumb;
}

// ── 작품 정보 (서버 API, 로그인 토큰을 같이 보낸다). 이름으로 찾지 않고, 이미 아는 작품 코드로만 받는다 ──

export interface WorkDetail {
  title: string;
  category: DiaryCategory;
  poster?: string;
  cast: string[];
  venue?: string;
  runtime?: number;
}

async function authed(url: string, init?: RequestInit): Promise<Response> {
  const token = await firebaseAuth().currentUser?.getIdToken();
  return fetch(url, { ...init, headers: { ...init?.headers, Authorization: `Bearer ${token ?? ""}` } });
}

// 못 받으면 null (출연진·포스터 없이 제목만으로도 기록할 수 있다).
// 받은 작품 정보는 화면을 열어 둔 동안 다시 받지 않는다 (작품별 화면에서 카드를 여러 번 펼쳐도 KOPIS·KOBIS 를 한 번만)
const works = new Map<string, Promise<WorkDetail | null>>();
export function loadWork(code: string, kind: DiaryKind): Promise<WorkDetail | null> {
  const key = `${kind}|${code}`;
  let p = works.get(key);
  if (!p) {
    p = authed(`/api/diary/work?kind=${kind}&code=${encodeURIComponent(code)}`)
      .then(async (res) => (res.ok ? ((await res.json()) as { work: WorkDetail }).work : null))
      .catch(() => null)
      .then((w) => {
        if (!w) works.delete(key); // 실패는 저장하지 않는다 (다음에 다시)
        return w;
      });
    works.set(key, p);
  }
  return p;
}

// 공유 그림 (PNG): 연말 결산 · 기록 한 장 티켓(ticket) · 회전문 도장판(stamps).
// 그림에 들어갈 값만 서버에 보내고, 서버는 저장하지 않는다
export async function makeShareImage(kind: "recap" | "ticket" | "stamps", card: unknown): Promise<Blob> {
  const res = await authed(`/api/diary/recap-image?kind=${kind}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(card),
  });
  if (!res.ok) throw new Error(String(res.status));
  return res.blob();
}

// ── 한 달 다이어리: 붙인 스티커 · 꾸민 제목 ──
// users/{uid}/diaryNotebooks/{YYYY-MM}  { stickers?: [{ k, p, x, y, r }], title?, titleStyle?, titleColor?, updatedAt } — 본인만 (firestore.rules).
// 다이어리 자체는 기록 날짜로 정해져 저장하지 않는다 (notebook.ts). 스티커와 제목은 서로 지우지 않게 합쳐서(merge) 쓴다
const NOTEBOOKS = "diaryNotebooks";
const NOTEBOOK_LOAD_MAX = 600; // 50년치

export interface NotebookDoc {
  stickers: PlacedSticker[];
  cover: NotebookCover;
}

// 내 다이어리들 (실시간, 달 → 스티커·제목). 책장 표지에도 제목이 보여서 한 번에 받는다. 못 불러오면(규칙 게시 전 등) 꾸밈 없는 다이어리
export function useNotebooks(uid: string): {
  books: Map<string, NotebookDoc>;
  saveStickers: (ym: string, list: PlacedSticker[]) => Promise<void>;
  saveCover: (ym: string, cover: NotebookCover) => Promise<void>;
} {
  const [got, setGot] = useState<{ uid: string; books: Map<string, NotebookDoc> } | null>(null);
  useEffect(
    () =>
      onSnapshot(
        query(collection(firestore(), USERS, uid, NOTEBOOKS), limit(NOTEBOOK_LOAD_MAX)),
        (snap) => setGot({ uid, books: new Map(snap.docs.map((d) => [d.id, { stickers: cleanStickers(d.get("stickers")), cover: cleanCover(d.data()) }])) }),
        () => setGot({ uid, books: new Map() })
      ),
    [uid]
  );
  const ref = (ym: string) => doc(firestore(), USERS, uid, NOTEBOOKS, ym);
  return {
    books: got?.uid === uid ? got.books : new Map(),
    saveStickers: (ym, list) => setDoc(ref(ym), { stickers: cleanStickers(list), updatedAt: serverTimestamp() }, { merge: true }),
    // 비운 값은 지운다 (제목을 지우면 다시 "2026년 12월 다이어리")
    saveCover: (ym, cover) => {
      const c = cleanCover({ title: cover.title, titleStyle: cover.style, titleColor: cover.color, bookColor: cover.book });
      return setDoc(
        ref(ym),
        {
          title: c.title ?? deleteField(),
          titleStyle: c.style === "plain" ? deleteField() : c.style,
          titleColor: c.color ?? deleteField(),
          bookColor: c.book ?? deleteField(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    },
  };
}

// ── 내가 만든 다이어리 ──
// users/{uid}/diaryBooks/{id}  { title, mode, category?, work?, actor?, from?, to?, picks?, stickers?, titleStyle?, titleColor?, bookColor?, createdAt, updatedAt } — 본인만 (firestore.rules okBook)
// 기록은 복사하지 않는다: 조건 다이어리는 기록에서 바로 고르고, 직접 담기는 기록 id 목록만 (notebook.ts bookEntries)
const BOOKS = "diaryBooks";
const BOOKS_LOAD_MAX = 60;

export interface CustomBookDoc {
  book: CustomBook;
  doc: NotebookDoc; // 스티커·꾸민 제목(이름)·책 색 — 달 다이어리와 같은 모양
}
export type BookInput = Pick<CustomBook, "title" | "mode" | "category" | "work" | "actor" | "from" | "to" | "picks"> & { bookColor?: string };

// 내가 만든 다이어리들 (실시간, 'b_' + 문서 id → 다이어리). 못 불러오면(규칙 게시 전 등) 없는 것으로
export function useCustomBooks(uid: string): { books: Map<string, CustomBookDoc>; loaded: boolean } {
  const [got, setGot] = useState<{ uid: string; books: Map<string, CustomBookDoc> } | null>(null);
  useEffect(
    () =>
      onSnapshot(
        query(collection(firestore(), USERS, uid, BOOKS), limit(BOOKS_LOAD_MAX)),
        (snap) => {
          const books = new Map<string, CustomBookDoc>();
          for (const d of snap.docs) {
            const at = d.get("createdAt", { serverTimestamps: "estimate" });
            const book = cleanBook(d.id, d.data(), at ? at.toMillis() : Date.now());
            if (book) books.set(book.id, { book, doc: { stickers: cleanStickers(d.get("stickers")), cover: cleanCover(d.data()) } });
          }
          setGot({ uid, books });
        },
        () => setGot({ uid, books: new Map() })
      ),
    [uid]
  );
  return { books: got?.uid === uid ? got.books : new Map(), loaded: got?.uid === uid };
}

const docIdOf = (id: string) => id.replace(/^b_/, "");
// 조건·담기 값: 빈 값은 칸째로 지운다 (규칙이 빈 글자를 받지 않게)
function bookFields(b: BookInput) {
  const opt = (v: string | undefined) => (v && v.trim() ? v.trim() : deleteField());
  return {
    title: b.title.trim().slice(0, 20),
    mode: b.mode,
    category: b.mode === "rule" && b.category ? b.category : deleteField(),
    work: b.mode === "rule" ? opt(b.work) : deleteField(),
    actor: b.mode === "rule" ? opt(b.actor?.slice(0, 30)) : deleteField(),
    from: b.mode === "rule" ? opt(b.from) : deleteField(),
    to: b.mode === "rule" ? opt(b.to) : deleteField(),
    picks: b.mode === "pick" ? [...new Set(b.picks)].slice(0, PICKS_MAX) : deleteField(),
    bookColor: b.bookColor ?? deleteField(),
    updatedAt: serverTimestamp(),
  };
}

// 새 다이어리: 'b_' + 새 문서 id 를 돌려준다 (만들자마자 펼칠 수 있게)
export async function createBook(uid: string, b: BookInput): Promise<string> {
  const ref = doc(collection(firestore(), USERS, uid, BOOKS));
  // 새 문서는 빈 칸을 아예 넣지 않는다 (고칠 때의 bookFields 는 빈 칸을 지우는 deleteField 를 쓰는데, 새 문서에는 못 쓴다)
  const rule = b.mode === "rule";
  const t = (v?: string) => v?.trim() || undefined;
  await setDoc(ref, {
    title: b.title.trim().slice(0, 20),
    mode: b.mode,
    ...(rule && b.category && { category: b.category }),
    ...(rule && t(b.work) && { work: t(b.work) }),
    ...(rule && t(b.actor) && { actor: t(b.actor)!.slice(0, 30) }),
    ...(rule && b.from && { from: b.from }),
    ...(rule && b.to && { to: b.to }),
    ...(!rule && { picks: [...new Set(b.picks)].slice(0, PICKS_MAX) }),
    ...(b.bookColor && { bookColor: b.bookColor }),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return `b_${ref.id}`;
}
export async function updateBook(uid: string, id: string, b: BookInput): Promise<void> {
  await setDoc(doc(firestore(), USERS, uid, BOOKS, docIdOf(id)), bookFields(b), { merge: true });
}
export async function deleteBook(uid: string, id: string): Promise<void> {
  await deleteDoc(doc(firestore(), USERS, uid, BOOKS, docIdOf(id)));
}
// 직접 담기: 기록 하나를 넣거나 뺀다
export async function setBookPick(uid: string, id: string, entryId: string, on: boolean): Promise<void> {
  await updateDoc(doc(firestore(), USERS, uid, BOOKS, docIdOf(id)), { picks: on ? arrayUnion(entryId) : arrayRemove(entryId), updatedAt: serverTimestamp() });
}
// 내가 만든 다이어리의 스티커·꾸민 제목(= 이름)·책 색 (달 다이어리의 useNotebooks 와 같은 칸)
export async function saveBookStickers(uid: string, id: string, list: PlacedSticker[]): Promise<void> {
  await setDoc(doc(firestore(), USERS, uid, BOOKS, docIdOf(id)), { stickers: cleanStickers(list), updatedAt: serverTimestamp() }, { merge: true });
}
export async function saveBookCover(uid: string, id: string, cover: NotebookCover): Promise<void> {
  const c = cleanCover({ title: cover.title, titleStyle: cover.style, titleColor: cover.color, bookColor: cover.book });
  await setDoc(
    doc(firestore(), USERS, uid, BOOKS, docIdOf(id)),
    {
      ...(c.title && { title: c.title }), // 이름은 지우지 않는다 (비우면 그대로)
      titleStyle: c.style === "plain" ? deleteField() : c.style,
      titleColor: c.color ?? deleteField(),
      bookColor: c.book ?? deleteField(),
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}
