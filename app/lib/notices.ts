"use client";

// 관리자가 쓰는 공시 (Firestore).
//   notices/{id}  { listingId, title, body, impact, author, createdAt }
//   listingId 가 "all" 이면 모든 작품의 뉴스·공시 탭에 나온다 (사이트 공지)
// 누구나 읽고, 쓰기·지우기는 관리자만 (firestore.rules).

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
import type { Disclosure } from "./data";
import { firestore } from "./firebase";

const NOTICES = "notices";
export const ALL_LISTINGS = "all";
export const NOTICE_TITLE_MAX = 60;
export const NOTICE_BODY_MAX = 500;

export interface Notice extends Disclosure {
  listingId: string;
  author: string;
}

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

// 이 작품 공시 + 모든 작품 공시 (실시간)
export function subscribeNotices(
  listingId: string,
  onData: (notices: Notice[]) => void,
  onError: (e: Error) => void
): () => void {
  const q = query(collection(firestore(), NOTICES), where("listingId", "in", [listingId, ALL_LISTINGS]), limit(50));
  return onSnapshot(q, (s) => onData(s.docs.map(toNotice).sort((a, b) => b.at - a.at)), onError);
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
