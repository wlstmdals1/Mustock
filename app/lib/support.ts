"use client";

// 고객센터 (Firestore)
//   support/{id}  { uid, author, kind, title, body, category?, where?, ua?, status, reply?, repliedAt?, createdAt }
//   kind   : bug(버그 제보) · question(문의) · listing(작품 상장 건의)
//   status : open(접수) → progress(확인 중) → answered(답변 완료)
// 쓴 사람과 관리자만 읽는다. 쓰기는 본인이 새 글만, 답변·상태 바꾸기는 관리자 (firestore.rules)
//   supportLimits/{uid}  { last }  마지막으로 보낸 시각 — 글은 1분에 한 번 (도배 막기, firestore.rules)

import { useEffect, useState } from "react";
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import type { Category } from "./data";
import { firebaseAuth, firebaseConfigured, firestore } from "./firebase";

const SUPPORT = "support";
const LIMITS = "supportLimits";
export const TICKET_TITLE_MAX = 60;
export const TICKET_BODY_MAX = 1000;
export const TICKET_WHERE_MAX = 100;

export type TicketKind = "bug" | "question" | "listing";
export type TicketStatus = "open" | "progress" | "answered";

export const KIND_LABEL: Record<TicketKind, string> = {
  bug: "버그 제보",
  question: "문의",
  listing: "상장 건의",
};
export const STATUS_LABEL: Record<TicketStatus, string> = {
  open: "접수",
  progress: "확인 중",
  answered: "답변 완료",
};
export const STATUS_CLASS: Record<TicketStatus, string> = {
  open: "bg-foreground/10 text-muted",
  progress: "bg-amber-500/15 text-amber-600",
  answered: "bg-green-600/10 text-good",
};

export interface Ticket {
  id: string;
  uid: string;
  author: string;
  kind: TicketKind;
  title: string; // 상장 건의는 작품명
  body: string;
  category?: Category; // 상장 건의만
  where?: string; // 버그 제보만: 어느 화면에서
  ua?: string; // 버그 제보만: 브라우저 정보
  status: TicketStatus;
  reply?: string;
  repliedAt?: number;
  at: number;
}

function toTicket(d: QueryDocumentSnapshot<DocumentData>): Ticket {
  const v = d.data();
  return {
    id: d.id,
    uid: v.uid,
    author: v.author ?? "회원",
    kind: v.kind === "bug" || v.kind === "listing" ? v.kind : "question",
    title: v.title ?? "",
    body: v.body ?? "",
    category: v.category || undefined,
    where: v.where || undefined,
    ua: v.ua || undefined,
    status: v.status === "progress" || v.status === "answered" ? v.status : "open",
    reply: v.reply || undefined,
    repliedAt: v.repliedAt?.toMillis?.(),
    // 방금 쓴 글은 서버 시각이 정해지기 전이라 추정 시각으로
    at: v.createdAt ? d.get("createdAt", { serverTimestamps: "estimate" }).toMillis() : Date.now(),
  };
}

export async function createTicket(
  uid: string,
  author: string,
  t: { kind: TicketKind; title: string; body: string; category?: Category; where?: string }
): Promise<void> {
  const db = firestore();
  const batch = writeBatch(db);
  const ref = doc(collection(db, SUPPORT));
  batch.set(doc(db, LIMITS, uid), { last: serverTimestamp() });
  batch.set(ref, {
    uid,
    author: author.slice(0, 40),
    kind: t.kind,
    title: t.title.trim().slice(0, TICKET_TITLE_MAX),
    body: t.body.trim().slice(0, TICKET_BODY_MAX),
    ...(t.kind === "listing" && t.category ? { category: t.category } : {}),
    ...(t.kind === "bug" && t.where?.trim() ? { where: t.where.trim().slice(0, TICKET_WHERE_MAX) } : {}),
    ...(t.kind === "bug" ? { ua: navigator.userAgent.slice(0, 200) } : {}),
    status: "open",
    createdAt: serverTimestamp(),
  });
  await batch.commit();
  // 관리자 메일 알림 (app/api/support/notify) — 실패해도 글은 이미 저장됐으니 기다리지 않는다
  firebaseAuth()
    .currentUser?.getIdToken()
    .then((token) =>
      fetch("/api/support/notify", {
        method: "POST",
        keepalive: true,
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ id: ref.id }),
      })
    )
    .catch(() => {});
}

// 관리자: 아직 접수 상태인 글 (실시간 — 머리글 🔔 "새 문의가 올라왔어요"). 관리자가 아니면 듣지 않는다
export function useOpenTickets(admin: boolean): Ticket[] | null {
  const [list, setList] = useState<Ticket[] | null>(null);
  useEffect(() => {
    if (!admin || !firebaseConfigured) return;
    const q = query(collection(firestore(), SUPPORT), where("status", "==", "open"), limit(50));
    return onSnapshot(
      q,
      (s) => setList(s.docs.map(toTicket)),
      () => setList([])
    );
  }, [admin]);
  return admin ? list : null;
}

// 내가 쓴 글 (실시간 — 답변이 달리면 바로 보인다). 정렬 색인이 필요 없게 브라우저에서 최신순으로
export function useMyTickets(uid: string | undefined): Ticket[] | null {
  const [state, setState] = useState<{ uid: string; list: Ticket[] } | null>(null);
  useEffect(() => {
    if (!uid || !firebaseConfigured) return;
    const q = query(collection(firestore(), SUPPORT), where("uid", "==", uid), limit(100));
    return onSnapshot(
      q,
      (s) => setState({ uid, list: s.docs.map(toTicket).sort((a, b) => b.at - a.at) }),
      () => setState({ uid, list: [] })
    );
  }, [uid]);
  return uid && state?.uid === uid ? state.list : null;
}

export async function deleteTicket(id: string): Promise<void> {
  await deleteDoc(doc(firestore(), SUPPORT, id));
}

// ── 관리자 ──

export async function loadTickets(n = 300): Promise<Ticket[]> {
  const s = await getDocs(query(collection(firestore(), SUPPORT), orderBy("createdAt", "desc"), limit(n)));
  return s.docs.map(toTicket);
}

export async function answerTicket(id: string, status: TicketStatus, reply: string): Promise<void> {
  const text = reply.trim().slice(0, TICKET_BODY_MAX);
  await updateDoc(doc(firestore(), SUPPORT, id), {
    status,
    reply: text,
    repliedAt: text ? serverTimestamp() : null,
  });
}
