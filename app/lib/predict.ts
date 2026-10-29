"use client";

// 흥행 예측 (화면 쪽). 문제·정답은 /api/predict (predict-server.ts), 내 예측·채점은 원장 (orders.ts)
// 회원들이 무엇을 골랐는지는 공개 기록으로 따로 남긴다 (선택 비율):
//   picks/{qid}_{uid}  { qid, uid, pick, updatedAt } — 누구나 읽고, 본인만 쓴다 (firestore.rules)

import { useEffect, useState } from "react";
import { collection, doc, onSnapshot, query, serverTimestamp, setDoc, where } from "firebase/firestore";
import { firebaseConfigured, firestore } from "./firebase";
import type { Question } from "./predict-types";

export { OTHER, type Candidate, type PredictCategory, type Question } from "./predict-types";

const PICKS = "picks";
const REFRESH_MS = 30 * 60000;

export async function loadQuestions(): Promise<Question[] | null> {
  try {
    const res = await fetch("/api/predict");
    return res.ok ? ((await res.json()) as { questions: Question[] }).questions : null;
  } catch {
    return null;
  }
}

// 문제 목록 (열어 둔 동안 30분마다 다시)
export function useQuestions(): Question[] | null {
  const [list, setList] = useState<Question[] | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () => loadQuestions().then((q) => alive && setList(q ?? []));
    load();
    const t = setInterval(load, REFRESH_MS);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);
  return list;
}

export async function putPick(uid: string, qid: string, pick: string): Promise<void> {
  if (!firebaseConfigured) return;
  await setDoc(doc(firestore(), PICKS, `${qid}_${uid}`), { qid, uid, pick, updatedAt: serverTimestamp() });
}

// 문제마다 선택지별 회원 수 (실시간)
export function useCrowd(qids: string[]): Record<string, Record<string, number>> {
  const key = qids.slice(0, 10).join(",");
  const [state, setState] = useState<{ key: string; counts: Record<string, Record<string, number>> } | null>(null);
  useEffect(() => {
    if (!firebaseConfigured || !key) return;
    return onSnapshot(
      query(collection(firestore(), PICKS), where("qid", "in", key.split(","))),
      (s) => {
        const counts: Record<string, Record<string, number>> = {};
        for (const d of s.docs) {
          const { qid, pick } = d.data() as { qid: string; pick: string };
          counts[qid] = { ...counts[qid], [pick]: (counts[qid]?.[pick] ?? 0) + 1 };
        }
        setState({ key, counts });
      },
      () => setState({ key, counts: {} })
    );
  }, [key]);
  return state?.key === key ? state.counts : {};
}
