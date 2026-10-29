"use client";

// 운영자 직접 상장 (화면 쪽 — 서버가 목록에 반영하는 쪽은 manual-server.ts)
//   manual/{source_code}       { action: "list", source, code, category, title, createdAt }
//   manual/delist_{listingId}  { action: "delist", listingId, title, createdAt }
// 누구나 읽고, 쓰기·지우기는 관리자만 (firestore.rules). 바꾼 뒤에는 refreshListings 로 서버 캐시를 비운다

import { useEffect, useState } from "react";
import { collection, deleteDoc, doc, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore";
import type { Category } from "./data";
import { firebaseAuth, firebaseConfigured, firestore } from "./firebase";

const MANUAL = "manual";

export interface ManualDoc {
  id: string;
  action: "list" | "delist";
  title: string;
  source?: "KOPIS" | "KOBIS";
  code?: string;
  category?: Category;
  listingId?: string;
  at: number;
}

export interface WorkHit {
  code: string;
  title: string;
  listingId: string;
  category?: Category; // 공연만 (영화는 늘 영화)
  rawTitle?: string;
  period?: string;
  venue?: string;
  area?: string;
  state: string;
  poster?: string;
  openDt?: string; // 영화만 (없으면 개봉일 미정)
  year?: string;
  nation?: string;
  genre?: string;
  director?: string;
}

export function useManualDocs(): ManualDoc[] | null {
  const [docs, setDocs] = useState<ManualDoc[] | null>(null);
  useEffect(() => {
    if (!firebaseConfigured) return;
    return onSnapshot(
      collection(firestore(), MANUAL),
      (s) =>
        setDocs(
          s.docs
            .map((d) => {
              const v = d.data();
              return {
                id: d.id,
                action: v.action === "delist" ? "delist" : "list",
                title: v.title ?? "",
                source: v.source,
                code: v.code,
                category: v.category,
                listingId: v.listingId,
                at: v.createdAt ? d.get("createdAt", { serverTimestamps: "estimate" }).toMillis() : Date.now(),
              } satisfies ManualDoc;
            })
            .sort((a, b) => b.at - a.at)
        ),
      () => setDocs([])
    );
  }, []);
  return docs;
}

export async function listManually(w: { source: "KOPIS" | "KOBIS"; code: string; category: Category; title: string }): Promise<void> {
  await setDoc(doc(firestore(), MANUAL, `${w.source}_${w.code}`), {
    action: "list",
    source: w.source,
    code: w.code,
    category: w.category,
    title: w.title,
    createdAt: serverTimestamp(),
  });
}

export async function delistManually(listingId: string, title: string): Promise<void> {
  await setDoc(doc(firestore(), MANUAL, `delist_${listingId}`), {
    action: "delist",
    listingId,
    title,
    createdAt: serverTimestamp(),
  });
}

// 직접 상장 취소 · 상장 폐지 취소(다시 상장)
export async function removeManual(id: string): Promise<void> {
  await deleteDoc(doc(firestore(), MANUAL, id));
}

async function adminFetch(url: string, init?: RequestInit): Promise<Response> {
  const token = await firebaseAuth().currentUser?.getIdToken();
  return fetch(url, { ...init, headers: { ...init?.headers, Authorization: `Bearer ${token ?? ""}` } });
}

export async function searchWorks(q: string, kind: "show" | "movie"): Promise<WorkHit[]> {
  const res = await adminFetch(`/api/admin/search?kind=${kind}&q=${encodeURIComponent(q)}`);
  if (!res.ok) throw new Error(String(res.status));
  return ((await res.json()) as { hits: WorkHit[] }).hits;
}

// 서버가 저장해 둔 운영자 상장 목록을 비운다 → 다음 작품 목록 요청부터 반영
export async function refreshListings(): Promise<boolean> {
  try {
    return (await adminFetch("/api/admin/refresh", { method: "POST" })).ok;
  } catch {
    return false;
  }
}
