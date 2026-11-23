"use client";

// 관람 일지 (Firestore) — 본인만 읽고 쓴다 (firestore.rules)
//   users/{uid}/diary/{id}  { code, title, category, poster?, date, time?, venue?, seat?, cast, price?, rating?, memo?, tags?, color?, createdAt, updatedAt }
// 계정을 지우면 같이 지운다 (delete-account.ts). 작품 찾기·출연진은 서버 API(app/api/diary)가 KOPIS·KOBIS 에서
// 익명 통계(관리자 화면): 새 기록을 남길 때 같은 묶음으로 diaryStats/global·diaryWorks/{작품} 숫자만 +1 (누가 무엇을 봤는지는 남기지 않는다)

import { useEffect, useState } from "react";
import {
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
import { DIARY_COLORS, EMOTION_TAGS, TAGS_MAX, sortRecent, type DiaryCategory, type DiaryEntry } from "./diary-stats";
import { POSTER_URL, type RecapCard } from "./diary-recap";

const DIARY = "diary";
// 한 번에 불러오는 기록 수 (하루 한 편씩 몇 년을 봐도 넘지 않는다)
const LOAD_MAX = 3000;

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
    date: String(v.date ?? ""),
    time: typeof v.time === "string" ? v.time : undefined,
    venue: typeof v.venue === "string" ? v.venue : undefined,
    seat: typeof v.seat === "string" ? v.seat : undefined,
    cast: Array.isArray(v.cast) ? v.cast.filter((c: unknown): c is string => typeof c === "string") : [],
    price: typeof v.price === "number" ? v.price : undefined,
    rating: typeof v.rating === "number" ? v.rating : undefined,
    memo: typeof v.memo === "string" ? v.memo : undefined,
    tags: Array.isArray(v.tags) ? v.tags.filter((t: unknown): t is string => EMOTION_TAGS.includes(t as (typeof EMOTION_TAGS)[number])) : undefined,
    color: DIARY_COLORS.some((c) => c.value === v.color) ? v.color : undefined,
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
export async function countWatched(uid: string, title: string): Promise<number> {
  const snap = await getCountFromServer(query(collection(firestore(), USERS, uid, DIARY), where("title", "==", title.trim().slice(0, 100))));
  return snap.data().count;
}

export type DiaryInput = Omit<DiaryEntry, "id" | "at">;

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

export async function addEntry(uid: string, e: DiaryInput): Promise<void> {
  const db = firestore();
  const ref = doc(collection(db, USERS, uid, DIARY));
  const data = { ...fields(e, false), createdAt: serverTimestamp() };
  try {
    // 기록 + 통계를 한 묶음으로 (규칙이 '이 묶음에서 새로 만드는 내 기록'이 있을 때만 숫자를 +1 하게 한다)
    const meta = doc(db, USERS, uid, "diaryMeta", "started");
    const first = !started.has(uid) && !(await getDoc(meta).then((s) => s.exists()).catch(() => true));
    const lastEntry = `${uid}_${ref.id}`;
    const batch = writeBatch(db);
    batch.set(ref, data);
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
  }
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

export async function updateEntry(uid: string, id: string, e: DiaryInput): Promise<void> {
  await updateDoc(doc(firestore(), USERS, uid, DIARY, id), fields(e, true));
}

export async function deleteEntry(uid: string, id: string): Promise<void> {
  await deleteDoc(doc(firestore(), USERS, uid, DIARY, id));
}

// ── 작품 찾기 (서버 API, 로그인 토큰을 같이 보낸다) ──

export interface WorkHit {
  code: string;
  title: string;
  category: DiaryCategory;
  sub: string; // 공연장·기간 / 개봉 연도·감독
  poster?: string;
  venue?: string; // 공연만: 공연장 (기록의 공연장 칸을 미리 채운다)
}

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

// older: 공연만, 1년보다 예전(9년 전까지)에 공연한 작품
export async function searchWorks(q: string, kind: DiaryKind, older = false): Promise<WorkHit[]> {
  const res = await authed(`/api/diary/search?kind=${kind}&q=${encodeURIComponent(q)}${older ? "&older=1" : ""}`);
  if (!res.ok) throw new Error(String(res.status));
  const { hits } = (await res.json()) as { hits: (Omit<WorkHit, "category"> & { category?: DiaryCategory })[] };
  return hits.map((h) => ({ ...h, category: h.category ?? "영화" }));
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

// 연말 결산 공유 그림 (PNG). 그림에 들어갈 값만 서버에 보내고, 서버는 저장하지 않는다
export async function makeRecapImage(card: RecapCard): Promise<Blob> {
  const res = await authed("/api/diary/recap-image", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(card),
  });
  if (!res.ok) throw new Error(String(res.status));
  return res.blob();
}
