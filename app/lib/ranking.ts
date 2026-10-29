// 브라우저 전용: 수익률 랭킹. 포트폴리오는 본인만 읽을 수 있어서, 참여한 회원만 공개 요약을 따로 남긴다.
//   rankings/{uid}  { uid, name, ret, total, week: { key, base }, month: { key, base }, updatedAt }
//   - ret: 전체 수익률(%) — 관리자가 더 준 투자금은 원금으로 본다
//   - week/month: 그 주(월)에 처음 기록한 수익률 → 주간·월간 수익률 = 지금 ret - base (%p)
//   - badges: 달성한 업적 id (이름 옆에 뱃지로)
// 참여는 직접 (닉네임이 공개된다). 빠지면 문서를 지운다.

import { useEffect, useState } from "react";
import { collection, deleteDoc, doc, getDocs, limit, onSnapshot, query, serverTimestamp, setDoc } from "firebase/firestore";
import { firebaseConfigured, firestore } from "./firebase";

const RANKINGS = "rankings";
export const NAME_MAX = 20;

export type Period = "week" | "month" | "all";

export interface RankEntry {
  uid: string;
  name: string;
  ret: number; // 전체 수익률(%)
  total: number; // 총자산(원)
  week: { key: string; base: number };
  month: { key: string; base: number };
  badges: string[]; // 달성한 업적 id (badges.ts)
  updatedAt: number;
}

// 한국 시간 기준 이번 주(월요일 날짜)·이번 달
function kst(now: number): Date {
  return new Date(now + 9 * 3600000);
}
export function weekKey(now = Date.now()): string {
  const d = kst(now);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}
export function monthKey(now = Date.now()): string {
  return kst(now).toISOString().slice(0, 7);
}

// 기간 수익률 (그 기간에 기록이 없으면 undefined → 그 기간 순위에서 빠진다)
export function periodReturn(e: RankEntry, period: Period, now: number): number | undefined {
  if (period === "all") return e.ret;
  const p = period === "week" ? e.week : e.month;
  return p.key === (period === "week" ? weekKey(now) : monthKey(now)) ? e.ret - p.base : undefined;
}

function toEntry(uid: string, v: Record<string, unknown>, updatedAt: number): RankEntry | null {
  const week = v.week as RankEntry["week"] | undefined;
  const month = v.month as RankEntry["month"] | undefined;
  if (typeof v.name !== "string" || typeof v.ret !== "number" || typeof v.total !== "number" || !week || !month) return null;
  const badges = Array.isArray(v.badges) ? v.badges.filter((b): b is string => typeof b === "string") : [];
  return { uid, name: v.name, ret: v.ret, total: v.total, week, month, badges, updatedAt };
}

// 참여·갱신: 주(월)가 바뀌었으면 지금 수익률을 새 기준으로
export async function saveRanking(
  uid: string,
  name: string,
  ret: number,
  total: number,
  prev: RankEntry | null,
  badges: string[] = []
): Promise<void> {
  if (!firebaseConfigured) return;
  const now = Date.now();
  const wk = weekKey(now);
  const mk = monthKey(now);
  const round = (n: number) => Math.round(n * 100) / 100;
  await setDoc(doc(firestore(), RANKINGS, uid), {
    uid,
    name: name.trim().slice(0, NAME_MAX),
    ret: round(ret),
    total: Math.round(total),
    week: prev?.week.key === wk ? prev.week : { key: wk, base: round(ret) },
    month: prev?.month.key === mk ? prev.month : { key: mk, base: round(ret) },
    badges: badges.slice(0, 30),
    updatedAt: serverTimestamp(),
  });
}

export async function leaveRanking(uid: string): Promise<void> {
  if (!firebaseConfigured) return;
  await deleteDoc(doc(firestore(), RANKINGS, uid));
}

// 내 랭킹 기록 (실시간). undefined = 아직 모름, null = 참여하지 않음
export function useMyRanking(uid: string | undefined): RankEntry | null | undefined {
  const [state, setState] = useState<{ uid: string; entry: RankEntry | null } | null>(null);
  useEffect(() => {
    if (!uid || !firebaseConfigured) return;
    return onSnapshot(
      doc(firestore(), RANKINGS, uid),
      (s) => {
        const v = s.data();
        const at = v ? (s.get("updatedAt", { serverTimestamps: "estimate" })?.toMillis?.() ?? Date.now()) : 0;
        setState({ uid, entry: v ? toEntry(uid, v, at) : null });
      },
      () => setState({ uid, entry: null })
    );
  }, [uid]);
  if (!uid || !firebaseConfigured) return null;
  return state?.uid === uid ? state.entry : undefined;
}

// 랭킹 목록: 열 때와 새로고침 때만 읽는다 (누가 갱신할 때마다 모든 화면이 다시 읽지 않게)
export function useRankings(reloadKey: number): RankEntry[] | null {
  const [list, setList] = useState<{ key: number; entries: RankEntry[] } | null>(null);
  useEffect(() => {
    if (!firebaseConfigured) return;
    let alive = true;
    getDocs(query(collection(firestore(), RANKINGS), limit(500)))
      .then((s) => {
        if (!alive) return;
        const entries = s.docs.flatMap((d) => {
          const e = toEntry(d.id, d.data(), d.get("updatedAt")?.toMillis?.() ?? 0);
          return e ? [e] : [];
        });
        setList({ key: reloadKey, entries });
      })
      .catch(() => alive && setList({ key: reloadKey, entries: [] }));
    return () => {
      alive = false;
    };
  }, [reloadKey]);
  if (!firebaseConfigured) return [];
  return list?.key === reloadKey ? list.entries : null;
}
