// 관리자: .env 의 NEXT_PUBLIC_ADMIN_EMAILS (쉼표로 여러 개) 에 적힌 Google 계정.
// 여기서는 화면에 관리자 메뉴를 보일지만 정한다. 실제 권한(다른 회원의 기록 읽기·고치기)은
// firestore.rules 의 isAdmin() 이 같은 이메일로 확인하므로, 관리자를 바꿀 때는 두 곳을 함께 고친다.

import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
} from "firebase/firestore";
import { SEED_CASH } from "./data";
import { firestore, PORTFOLIOS, USERS } from "./firebase";
import { parseLedger, type Ledger } from "./orders";

export { ADMIN_EMAILS, isAdminEmail } from "./admin-emails";

export const MAX_GRANT = 100_000_000; // 한 번에 줄 수 있는 투자금 (1억)

export interface Member {
  id: string;
  name: string;
  provider: "google" | "guest" | null; // null = 회원 정보가 없는 예전 계정
  email?: string;
  avatar?: string;
  createdAt?: number;
  lastSeenAt?: number;
  ledger: Ledger | null; // null = 아직 투자 기록이 없음
  granted: number; // 관리자가 더 준 투자금 합계 (수익률 계산에서 원금으로 본다)
}

// 회원 정보 + 투자 기록을 합쳐서 목록으로 (투자 기록만 있는 예전 계정도 포함)
export async function loadMembers(): Promise<Member[]> {
  const db = firestore();
  const [users, portfolios] = await Promise.all([
    getDocs(collection(db, USERS)),
    getDocs(collection(db, PORTFOLIOS)),
  ]);
  const byId = new Map<string, Member>();
  for (const d of users.docs) {
    const u = d.data();
    byId.set(d.id, {
      id: d.id,
      name: typeof u.name === "string" ? u.name : "(이름 없음)",
      provider: u.provider === "google" || u.provider === "guest" ? u.provider : null,
      email: u.email ?? undefined,
      avatar: u.avatar ?? undefined,
      createdAt: typeof u.createdAt === "number" ? u.createdAt : undefined,
      lastSeenAt: u.lastSeenAt instanceof Timestamp ? u.lastSeenAt.toMillis() : undefined,
      ledger: null,
      granted: 0,
    });
  }
  for (const d of portfolios.docs) {
    const p = d.data();
    const m = byId.get(d.id) ?? { id: d.id, name: "(회원 정보 없음)", provider: null, ledger: null, granted: 0 };
    m.ledger = parseLedger(p.ledger, SEED_CASH);
    m.granted = typeof p.granted === "number" ? p.granted : 0;
    byId.set(d.id, m);
  }
  return [...byId.values()];
}

// 관리자가 고친 기록에는 updatedBy: "admin" 을 붙인다 → 그 회원이 접속 중이면 화면에 바로 반영된다 (market.tsx)
const ADMIN_FIELDS = ["ledger", "granted", "updatedAt", "updatedBy"];

export async function grantCash(uid: string, amount: number): Promise<void> {
  if (!Number.isInteger(amount) || amount <= 0 || amount > MAX_GRANT) throw new Error("amount");
  const db = firestore();
  const ref = doc(db, PORTFOLIOS, uid);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const data = snap.data() ?? {};
    const ledger = parseLedger(data.ledger, SEED_CASH);
    tx.set(
      ref,
      {
        ledger: JSON.parse(JSON.stringify({ ...ledger, cash: ledger.cash + amount })),
        granted: (typeof data.granted === "number" ? data.granted : 0) + amount,
        updatedAt: serverTimestamp(),
        updatedBy: "admin",
      },
      { mergeFields: ADMIN_FIELDS }
    );
  });
}

export async function resetPortfolio(uid: string): Promise<void> {
  const empty: Ledger = { cash: SEED_CASH, holdings: {}, orders: [] };
  await setDoc(
    doc(firestore(), PORTFOLIOS, uid),
    { ledger: empty, granted: 0, updatedAt: serverTimestamp(), updatedBy: "admin" },
    { mergeFields: ADMIN_FIELDS }
  );
}

// 투자 기록이 없는 회원의 회원 정보만 지운다 (지운 계정·시험 계정이 목록에 남지 않게).
// 그 사람이 다시 로그인하면 접속 기록이 새로 생긴다
export async function deleteMemberProfile(uid: string): Promise<void> {
  await deleteDoc(doc(firestore(), USERS, uid));
}

// 관리자 화면에서 회원을 정리할 때: (예전) 랭킹 기록·계좌를 지운 뒤 회원 정보를 지운다
// (규칙이 '계좌가 없는 회원'의 정보만 관리자에게 지우게 해서 계좌를 먼저). 로그인 계정 자체는 남는다 —
// 남의 Firebase 계정은 관리자 서버 키(Admin SDK)가 있어야 지울 수 있다. 그 사람이 다시 접속하면 빈 계정으로 새로 시작한다
export async function deleteMemberData(uid: string): Promise<void> {
  const db = firestore();
  await Promise.all([deleteDoc(doc(db, "rankings", uid)), deleteDoc(doc(db, PORTFOLIOS, uid))]);
  await deleteDoc(doc(db, USERS, uid));
}
