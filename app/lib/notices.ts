"use client";

// 관리자가 쓰는 공시 (Firestore).
//   notices/{id}  { listingId, title, body, impact, author, createdAt }
//   모든 공시는 공지사항(/notices)에 나오고, 작품을 고른 공시는 그 작품의 뉴스·공시 탭에도 나온다.
//   listingId 가 "all" 이면 사이트 공지 (공지사항에만)
// 누구나 읽고, 쓰기·지우기는 관리자만 (firestore.rules).

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  where,
  type DocumentData,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import { ALL_LISTINGS, type Disclosure, type Notice } from "./data";
import { firebaseConfigured, firestore } from "./firebase";

export { ALL_LISTINGS, type Notice };

const NOTICES = "notices";
export const NOTICE_TITLE_MAX = 60;
export const NOTICE_BODY_MAX = 500;

function toNotice(d: QueryDocumentSnapshot<DocumentData>): Notice {
  const v = d.data();
  return {
    id: d.id,
    listingId: v.listingId ?? ALL_LISTINGS,
    title: v.title ?? "",
    body: v.body || undefined,
    impact: v.impact === "호재" || v.impact === "악재" ? v.impact : "중립",
    author: v.author ?? "관리자",
    // 방금 쓴 공시는 서버 시각이 정해지기 전이라 추정 시각으로
    at: v.createdAt ? d.get("createdAt", { serverTimestamps: "estimate" }).toMillis() : Date.now(),
  };
}

// 이 작품을 고른 공시 (실시간). 사이트 공지는 공지사항에만 나온다
export function subscribeNotices(
  listingId: string,
  onData: (notices: Notice[]) => void,
  onError: (e: Error) => void
): () => void {
  const q = query(collection(firestore(), NOTICES), where("listingId", "==", listingId), limit(50));
  return onSnapshot(q, (s) => onData(s.docs.map(toNotice).sort((a, b) => b.at - a.at)), onError);
}

// 작품을 고른 최근 공시 전체 (실시간) — 시세에 공시 효과를 반영하는 데 쓴다
export function subscribeRecentNotices(onData: (notices: Notice[]) => void): () => void {
  if (!firebaseConfigured) return () => {}; // Firebase 설정 없이 띄운 로컬 서버
  const q = query(collection(firestore(), NOTICES), orderBy("createdAt", "desc"), limit(50));
  return onSnapshot(
    q,
    (s) => onData(s.docs.map(toNotice).filter((n) => n.listingId !== ALL_LISTINGS)),
    () => onData([])
  );
}

export async function createNotice(
  author: string,
  n: { listingId: string; title: string; body: string; impact: Disclosure["impact"] }
): Promise<void> {
  await addDoc(collection(firestore(), NOTICES), {
    listingId: n.listingId,
    title: n.title.trim().slice(0, NOTICE_TITLE_MAX),
    body: n.body.trim().slice(0, NOTICE_BODY_MAX),
    impact: n.impact,
    author,
    createdAt: serverTimestamp(),
  });
}

export async function deleteNotice(id: string): Promise<void> {
  await deleteDoc(doc(firestore(), NOTICES, id));
}

// 관리자: 최근 공시
export async function loadRecentNotices(n = 200): Promise<Notice[]> {
  const s = await getDocs(query(collection(firestore(), NOTICES), orderBy("createdAt", "desc"), limit(n)));
  return s.docs.map(toNotice);
}

// ── 새 공지 알림 (머리글 📣 의 빨간 점) ─────────────────
// 가장 최근 공지 시각(Firestore, 실시간)과 이 브라우저가 공지사항을 마지막으로 본 시각을 비교한다

const SEEN_KEY = "mustock.noticesSeen";
const SEEN_EVENT = "mustock:notices-seen";

function readSeen(): number {
  try {
    return Number(localStorage.getItem(SEEN_KEY)) || 0;
  } catch {
    return 0;
  }
}

function subscribeSeen(onChange: () => void) {
  window.addEventListener(SEEN_EVENT, onChange);
  window.addEventListener("storage", onChange); // 다른 탭에서 본 경우
  return () => {
    window.removeEventListener(SEEN_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

// 공지사항을 봤다고 기록 (그 화면에 보인 가장 최근 공지 시각까지)
export function markNoticesSeen(at: number) {
  try {
    if (at <= readSeen()) return;
    localStorage.setItem(SEEN_KEY, String(at));
  } catch {}
  window.dispatchEvent(new Event(SEEN_EVENT));
}

// 아직 안 본 새 공지가 있는지
export function useUnreadNotices(): boolean {
  const seen = useSyncExternalStore(subscribeSeen, readSeen, () => Number.POSITIVE_INFINITY);
  const [latest, setLatest] = useState(0);
  const onLatest = useCallback((at: number) => setLatest(at), []);
  useEffect(() => {
    if (!firebaseConfigured) return;
    const q = query(collection(firestore(), NOTICES), orderBy("createdAt", "desc"), limit(1));
    return onSnapshot(
      q,
      (s) => onLatest(s.docs[0] ? toNotice(s.docs[0]).at : 0),
      () => onLatest(0)
    );
  }, [onLatest]);
  return latest > seen;
}
