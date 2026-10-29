// 브라우저 전용: 공모주 청약 수량을 공개 기록(ipo)에 남기고 모은다 → 경쟁률·배정에 쓴다.
//   ipo/{listingId}_{uid}  { listingId, uid, qty, updatedAt }  — 한 사람이 작품마다 한 건 (수량을 바꾸면 덮어쓴다)
// 청약금·배정 결과는 각자의 포트폴리오(orders.ts)에 있고, 여기에는 수량만 있다.
// 규칙을 아직 게시하지 않았으면 쓰기·읽기가 거부된다 → 경쟁률은 내 청약만으로 계산 (물량 안이면 전량 배정)

import { useEffect, useState } from "react";
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  type QuerySnapshot,
} from "firebase/firestore";
import { firebaseConfigured, firestore } from "./firebase";

const IPO = "ipo";
const docId = (listingId: string, uid: string) => `${listingId}_${uid}`;

export function putIpo(uid: string, listingId: string, qty: number): void {
  if (!firebaseConfigured) return;
  setDoc(doc(firestore(), IPO, docId(listingId, uid)), { listingId, uid, qty, updatedAt: serverTimestamp() }).catch(() => {});
}

export function removeIpo(uid: string, listingId: string): void {
  if (!firebaseConfigured) return;
  deleteDoc(doc(firestore(), IPO, docId(listingId, uid))).catch(() => {});
}

// 청약 수량 합·청약자 수 (before 가 있으면 그 시각 전에 낸 청약만 — 마감 뒤에 바꾼 청약은 세지 않는다)
function sum(s: QuerySnapshot, before?: number): { total: number; people: number } {
  let total = 0;
  let people = 0;
  for (const d of s.docs) {
    const qty = d.get("qty");
    const at = d.get("updatedAt", { serverTimestamps: "estimate" })?.toMillis?.() ?? Date.now();
    if (typeof qty !== "number" || qty <= 0 || (before !== undefined && at >= before)) continue;
    total += qty;
    people++;
  }
  return { total, people };
}

const demandQuery = (listingId: string) => query(collection(firestore(), IPO), where("listingId", "==", listingId));

// 배정할 때 한 번: 마감(상장일 0시) 전 청약 수량 합. 못 읽으면 null
export async function loadIpoDemand(listingId: string, before: number): Promise<number | null> {
  if (!firebaseConfigured) return null;
  try {
    return sum(await getDocs(demandQuery(listingId)), before).total;
  } catch {
    return null;
  }
}

// 청약 화면: 지금까지 들어온 청약 (실시간)
export function useIpoDemand(listingId: string): { total: number; people: number } | null {
  const [demand, setDemand] = useState<{ id: string; total: number; people: number } | null>(null);
  useEffect(() => {
    if (!firebaseConfigured) return;
    return onSnapshot(
      demandQuery(listingId),
      (s) => setDemand({ id: listingId, ...sum(s) }),
      () => setDemand(null)
    );
  }, [listingId]);
  return demand?.id === listingId ? { total: demand.total, people: demand.people } : null;
}
