// 브라우저 전용: 수익률 랭킹. 포트폴리오는 본인만 읽을 수 있어서, 참여한 회원만 공개 요약을 따로 남긴다.
//   rankings/{uid}  { uid, name, ret, total, week: { key, base }, month: { key, base }, updatedAt }
//   - ret: 전체 수익률(%) — 관리자가 더 준 투자금은 원금으로 본다
//   - week/month: 그 주(월)에 처음 기록한 수익률 → 주간·월간 수익률 = 지금 ret - base (%p)
//   - badges: 달성한 업적 id (이름 옆에 배지로)
//   - level: 관객 레벨 · title: 대표 칭호 (이름 옆에, game.ts · cards.ts)
// 참여는 직접 (닉네임이 공개된다). 빠지면 문서를 지운다.

import { useEffect, useState } from "react";
import { collection, deleteDoc, doc, getDoc, getDocs, limit, onSnapshot, query, serverTimestamp, setDoc } from "firebase/firestore";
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
  level?: number; // 관객 레벨 (game.ts) — 칭호를 올리기 전 기록에는 없다
  title?: string; // 대표 칭호 (레벨 칭호 또는 수집 칭호)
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
  // 기준 수익률은 규칙과 같은 범위만 (규칙이 게시되기 전에 쓰인 엉뚱한 기준으로 주간·월간 1위가 되지 않게)
  const okBase = (p: { base?: unknown } | undefined): p is RankEntry["week"] => typeof p?.base === "number" && p.base >= -100 && p.base <= 1000;
  if (typeof v.name !== "string" || typeof v.ret !== "number" || typeof v.total !== "number" || !okBase(week) || !okBase(month)) return null;
  const badges = Array.isArray(v.badges) ? v.badges.filter((b): b is string => typeof b === "string") : [];
  const level = typeof v.level === "number" && v.level >= 1 ? Math.floor(v.level) : undefined;
  const title = typeof v.title === "string" && v.title.length <= 10 ? v.title : undefined;
  return { uid, name: v.name, ret: v.ret, total: v.total, week, month, badges, ...(level && { level }), ...(title && { title }), updatedAt };
}

// 참여·갱신: 주(월)가 바뀌었으면 지금 수익률을 새 기준으로
export async function saveRanking(
  uid: string,
  name: string,
  ret: number,
  total: number,
  prev: RankEntry | null,
  badges: string[] = [],
  level?: number,
  title?: string
): Promise<void> {
  if (!firebaseConfigured) return;
  const now = Date.now();
  const wk = weekKey(now);
  const mk = monthKey(now);
  const round = (n: number) => Math.round(n * 100) / 100;
  const data = {
    uid,
    name: name.trim().slice(0, NAME_MAX),
    ret: round(ret),
    total: Math.round(total),
    week: prev?.week.key === wk ? prev.week : { key: wk, base: round(ret) },
    month: prev?.month.key === mk ? prev.month : { key: mk, base: round(ret) },
    badges: badges.slice(0, 30),
    updatedAt: serverTimestamp(),
  };
  const ref = doc(firestore(), RANKINGS, uid);
  const lv = level ? { level: Math.min(10, Math.max(1, Math.floor(level))) } : {};
  // 레벨·칭호를 받아 주는 보안 규칙(firestore.rules)이 아직 게시되지 않았으면 하나씩 빼고 다시 (랭킹 갱신이 통째로 막히지 않게)
  const tries = [{ ...data, ...lv, ...(title && { title }) }, ...(title ? [{ ...data, ...lv }] : []), ...(level ? [data] : [])];
  for (let i = 0; i < tries.length; i++) {
    try {
      await setDoc(ref, tries[i]);
      return;
    } catch (e) {
      if (i === tries.length - 1 || (e as { code?: string }).code !== "permission-denied") throw e;
    }
  }
}

export async function leaveRanking(uid: string): Promise<void> {
  if (!firebaseConfigured) return;
  await deleteDoc(doc(firestore(), RANKINGS, uid));
}

// ── 관리자: 조작이 의심되는 랭킹 정리 ──
// 랭킹 요약은 회원 브라우저가 계산해 쓰므로 고쳐 쓸 수 있다. 관리자는 계좌로 다시 계산한 수익률과 비교해 보고,
// 랭킹에서 빼면서 다시 못 올리게 막는다 (rankingBans/{uid} — firestore.rules 가 막힌 회원의 랭킹 쓰기를 거부한다)
const BANS = "rankingBans";
const FLAG_GAP = 5; // 랭킹 수익률과 계좌 수익률이 이만큼(%p) 넘게 다르면 의심
const FLAG_RET = 100; // 수익률이 이보다 높으면 의심 (계좌 숫자를 고쳤을 수 있다)

export function rankingFlag(entry: RankEntry, accountRet: number): string | undefined {
  if (Math.abs(entry.ret - accountRet) > FLAG_GAP) return `랭킹 수익률(${entry.ret.toFixed(1)}%)이 계좌(${accountRet.toFixed(1)}%)와 달라요`;
  if (entry.ret > FLAG_RET) return `수익률이 ${FLAG_RET}%를 넘어요`;
  return undefined;
}

export async function loadRankingAdmin(): Promise<{ entries: Map<string, RankEntry>; bans: Set<string> }> {
  const db = firestore();
  const [r, b] = await Promise.all([getDocs(query(collection(db, RANKINGS), limit(500))), getDocs(collection(db, BANS))]);
  const entries = new Map<string, RankEntry>();
  for (const d of r.docs) {
    const e = toEntry(d.id, d.data(), d.get("updatedAt")?.toMillis?.() ?? 0);
    if (e) entries.set(d.id, e);
  }
  return { entries, bans: new Set(b.docs.map((d) => d.id)) };
}

export async function banFromRanking(uid: string): Promise<void> {
  const db = firestore();
  await setDoc(doc(db, BANS, uid), { at: serverTimestamp() });
  await deleteDoc(doc(db, RANKINGS, uid));
}

export async function unbanRanking(uid: string): Promise<void> {
  await deleteDoc(doc(firestore(), BANS, uid));
}

// 내가 랭킹 참여가 막혔는지 (참여가 거부됐을 때 이유를 보여 주려고)
export async function isRankingBanned(uid: string): Promise<boolean> {
  try {
    return (await getDoc(doc(firestore(), BANS, uid))).exists();
  } catch {
    return false;
  }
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
