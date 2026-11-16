"use client";

// 관람 일지 (Firestore) — 본인만 읽고 쓴다 (firestore.rules)
//   users/{uid}/diary/{id}  { code, title, category, poster?, date, time?, venue?, seat?, cast, price?, rating?, memo?, createdAt, updatedAt }
// 계정을 지우면 같이 지운다 (delete-account.ts). 작품 찾기·출연진은 서버 API(app/api/diary)가 KOPIS·KOBIS 에서

import { useEffect, useState } from "react";
import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  type DocumentData,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import { firebaseAuth, firebaseConfigured, firestore, USERS } from "./firebase";
import type { DiaryCategory, DiaryEntry } from "./diary-stats";
import type { RecapCard } from "./diary-recap";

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
// 포스터는 KOPIS·TMDB 그림만 저장한다 (규칙도 같은 주소만 받는다)
const POSTER = /^https:\/\/(kopis\.or\.kr|image\.tmdb\.org)\/[^"<> ]{1,400}$/;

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
    // 방금 쓴 기록은 서버 시각이 정해지기 전이라 추정 시각으로
    at: v.createdAt ? d.get("createdAt", { serverTimestamps: "estimate" }).toMillis() : Date.now(),
  };
}

// 내 기록 전체 (실시간 — 다른 기기에서 남긴 기록도 바로 보인다). null = 불러오는 중
export function useDiary(uid: string | undefined): DiaryEntry[] | null {
  const [state, setState] = useState<{ uid: string; list: DiaryEntry[] } | null>(null);
  useEffect(() => {
    if (!uid || !firebaseConfigured) return;
    const q = query(collection(firestore(), USERS, uid, DIARY), limit(LOAD_MAX));
    return onSnapshot(
      q,
      (s) => setState({ uid, list: s.docs.map(toEntry) }),
      () => setState({ uid, list: [] })
    );
  }, [uid]);
  return uid && state?.uid === uid ? state.list : null;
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
    poster: e.poster && POSTER.test(e.poster) ? e.poster : none,
    time: e.time && /^\d{2}:\d{2}$/.test(e.time) ? e.time : none,
    venue: text(e.venue, VENUE_MAX),
    seat: text(e.seat, SEAT_MAX),
    memo: text(e.memo, MEMO_MAX),
    price: e.price !== undefined && Number.isInteger(e.price) && e.price >= 0 && e.price <= PRICE_MAX ? e.price : none,
    rating: e.rating !== undefined && Number.isInteger(e.rating) && e.rating >= 1 && e.rating <= 10 ? e.rating : none,
    updatedAt: serverTimestamp(),
  };
  for (const k of Object.keys(out)) if (out[k] === undefined) delete out[k];
  return out;
}

export async function addEntry(uid: string, e: DiaryInput): Promise<void> {
  await addDoc(collection(firestore(), USERS, uid, DIARY), { ...fields(e, false), createdAt: serverTimestamp() });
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

async function authed(url: string): Promise<Response> {
  const token = await firebaseAuth().currentUser?.getIdToken();
  return fetch(url, { headers: { Authorization: `Bearer ${token ?? ""}` } });
}

export async function searchWorks(q: string, kind: DiaryKind): Promise<WorkHit[]> {
  const res = await authed(`/api/diary/search?kind=${kind}&q=${encodeURIComponent(q)}`);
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
  const token = await firebaseAuth().currentUser?.getIdToken();
  const res = await fetch("/api/diary/recap-image", {
    method: "POST",
    headers: { Authorization: `Bearer ${token ?? ""}`, "Content-Type": "application/json" },
    body: JSON.stringify(card),
  });
  if (!res.ok) throw new Error(String(res.status));
  return res.blob();
}
