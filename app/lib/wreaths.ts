"use client";

// 응원 화환: 투자로 번 가상 돈으로 좋아하는 작품에 화환을 보낸다 (공연장 앞 축하 화환처럼 작품 화면에 7일 동안 놓인다).
//   wreaths/{id}  { uid, listingId, author, tier, text(리본 문구), createdAt }  — 누구나 읽고, 로그인하면 쓰고, 내 것은 내가·모든 것은 관리자가 지운다 (firestore.rules)
// 돈은 내 원장에서 뺀다 (wreath-core.ts spendOnWreath). 쓴 돈(Ledger.spent)은 '번 돈'으로 쳐서 수익률 랭킹이 깎이지 않는다
// shortcut: 돈을 썼는지는 서버가 확인하지 않는다(원장은 브라우저가 계산) — 다른 모의 거래와 같은 수준. 악용되면 관리자가 지운다

import { addDoc, collection, deleteDoc, doc, getDocs, limit, orderBy, query, serverTimestamp, Timestamp, where, type DocumentData, type QueryDocumentSnapshot } from "firebase/firestore";
import type { SessionUser } from "./auth-context";
import { firestore } from "./firebase";
import { rankWreaths, WREATH_DAYS, WREATH_TIERS, type WreathRank, type WreathTier } from "./wreath-core";

export interface Wreath {
  id: string;
  uid: string;
  listingId: string;
  author: string;
  tier: WreathTier;
  text: string;
  at: number;
}

const WREATHS = "wreaths";
const DAY_MS = 86_400_000;

function toWreath(d: QueryDocumentSnapshot<DocumentData>): Wreath | undefined {
  const v = d.data();
  if (!WREATH_TIERS.includes(v.tier)) return undefined;
  return {
    id: d.id,
    uid: v.uid,
    listingId: v.listingId,
    author: typeof v.author === "string" ? v.author : "(알 수 없음)",
    tier: v.tier,
    text: typeof v.text === "string" ? v.text : "",
    at: d.get("createdAt", { serverTimestamps: "estimate" })?.toMillis?.() ?? Date.now(),
  };
}

export async function createWreath(user: SessionUser, p: { listingId: string; tier: WreathTier; text: string }): Promise<void> {
  await addDoc(collection(firestore(), WREATHS), {
    uid: user.id,
    listingId: p.listingId,
    author: user.name,
    tier: p.tier,
    text: p.text,
    createdAt: serverTimestamp(),
  });
  recent = null; // 방금 보낸 화환이 바로 보이게
}

// 최근 7일 화환은 탭 하나에서 한 번 읽어 5분 동안 같이 쓴다. 작품 화면이 화환 칩·화환 칸·순위로 같은 조회를 세 번씩 하고
// 증권 홈·탐색도 들어올 때마다 읽어서 12월 2일 하루 읽기 한도(5만 건)를 넘겼다. 보내거나 지우면 다시 읽는다
const CACHE_MS = 5 * 60_000;
let recent: { at: number; list: Promise<Wreath[]> } | null = null;
function recentWreaths(now: number): Promise<Wreath[]> {
  if (recent && now - recent.at < CACHE_MS) return recent.list;
  const since = Timestamp.fromMillis(now - WREATH_DAYS * DAY_MS);
  const list = getDocs(query(collection(firestore(), WREATHS), where("createdAt", ">=", since), limit(500))).then((snap) =>
    snap.docs.map(toWreath).filter((w): w is Wreath => !!w)
  );
  const entry = { at: now, list };
  recent = entry;
  list.catch(() => {
    if (recent === entry) recent = null; // 실패한 결과는 5분 동안 붙잡지 않는다
  });
  return list;
}

// 이 작품의 화환 (최근 7일, 새것부터). 색인을 따로 만들지 않으려고 순위와 같은 '최근 7일' 조회로 받고 작품은 여기서 거른다
// (작품으로 찾고 개수를 자르면 화환이 쌓인 작품에서 이번 주 화환이 잘려 나갈 수 있다)
export async function loadWreaths(listingId: string, now = Date.now()): Promise<Wreath[]> {
  return (await recentWreaths(now)).filter((w) => w.listingId === listingId).sort((a, b) => b.at - a.at);
}

// 이번 주(최근 7일) 화환 순위
// shortcut: 최근 7일 화환을 500개까지만 읽어 브라우저에서 더한다, 화환이 그보다 많아지면 서버에서 모아 두는 방식으로
export async function loadWreathRanking(now = Date.now()): Promise<WreathRank[]> {
  return rankWreaths(await recentWreaths(now));
}

// 관리자: 최근 화환 (새것부터, 놓인 기간이 지난 것도 포함) · 지우기
export async function loadRecentWreaths(n = 200): Promise<Wreath[]> {
  const snap = await getDocs(query(collection(firestore(), WREATHS), orderBy("createdAt", "desc"), limit(n)));
  return snap.docs.map(toWreath).filter((x): x is Wreath => !!x);
}

export async function deleteWreath(id: string): Promise<void> {
  await deleteDoc(doc(firestore(), WREATHS, id));
  recent = null;
}
