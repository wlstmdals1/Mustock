// 브라우저 전용: 회원의 체결을 공개 거래 기록(trades)에 남기고, 다른 회원의 체결을 실시간으로 받는다.
// 포트폴리오는 본인만 읽을 수 있어서, 서버·다른 화면이 작품별 실거래를 알 수 있도록 작품·회원 id·수량·시각만 따로 쓴다.
// - 서버(trades-server.ts): 최근 기록을 세어 실거래가 활발한 작품은 상장 폐지하지 않고, 순매수만큼 가치에 반영한다
// - 화면(market.tsx): 새 체결이 올라오면 그 자리에서 가치를 움직인다 (impact.ts)
// 규칙을 아직 게시하지 않았으면 쓰기·읽기가 거부되고, 거래에는 영향이 없다.

import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
} from "firebase/firestore";
import type { TradeFlow } from "./data";
import { firebaseConfigured, firestore } from "./firebase";

export const TRADES = "trades"; // { listingId, uid, side, qty, createdAt }

// 체결 기록을 남기고, 그 기록(문서 id 포함)을 돌려준다 — 실시간으로 다시 받았을 때 두 번 반영하지 않게
// 문서 id 는 회원·주문마다 하나: 같은 계정의 탭 두 개가 같은 체결을 각자 쓰면 두 번째는 규칙(고칠 수 없음)이 거부한다
export function recordTrade(uid: string, t: { id: string; listingId: string; side: "buy" | "sell"; qty: number }): TradeFlow | null {
  if (!firebaseConfigured) return null;
  const ref = doc(firestore(), TRADES, `${uid}_${t.id}`);
  setDoc(ref, { listingId: t.listingId, uid, side: t.side, qty: t.qty, createdAt: serverTimestamp() }).catch(() => {});
  return { id: ref.id, uid, at: Date.now(), side: t.side, qty: t.qty };
}

// since 이후의 체결을 실시간으로 (처음에는 그 사이 기록을 한꺼번에, 그다음엔 올라올 때마다)
export function subscribeTrades(since: number, onTrade: (listingId: string, t: TradeFlow) => void): () => void {
  if (!firebaseConfigured) return () => {};
  const q = query(collection(firestore(), TRADES), where("createdAt", ">", Timestamp.fromMillis(since)), orderBy("createdAt"));
  return onSnapshot(
    q,
    (s) => {
      for (const c of s.docChanges()) {
        if (c.type !== "added") continue;
        const v = c.doc.data();
        if ((v.side !== "buy" && v.side !== "sell") || !(v.qty > 0) || typeof v.listingId !== "string") continue;
        const at = c.doc.get("createdAt", { serverTimestamps: "estimate" })?.toMillis?.() ?? Date.now();
        onTrade(v.listingId, { id: c.doc.id, uid: typeof v.uid === "string" ? v.uid : undefined, at, side: v.side, qty: v.qty });
      }
    },
    () => {}
  );
}
