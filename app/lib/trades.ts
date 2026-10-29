// 브라우저 전용: 회원의 체결을 공개 거래 기록(trades)에 남긴다.
// 포트폴리오는 본인만 읽을 수 있어서, 서버가 작품별 실거래량을 알 수 있도록 작품·회원 id·수량·시각만 따로 쓴다.
// 서버(trades-server.ts)가 최근 기록을 세어 실거래가 활발한 작품은 상장 폐지하지 않는다.
// 규칙을 아직 게시하지 않았으면 쓰기가 거부되고, 거래에는 영향이 없다.

import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { firebaseConfigured, firestore } from "./firebase";

export const TRADES = "trades"; // { listingId, uid, side, qty, createdAt }

export function recordTrade(uid: string, t: { listingId: string; side: "buy" | "sell"; qty: number }): void {
  if (!firebaseConfigured) return;
  addDoc(collection(firestore(), TRADES), {
    listingId: t.listingId,
    uid,
    side: t.side,
    qty: t.qty,
    createdAt: serverTimestamp(),
  }).catch(() => {});
}
