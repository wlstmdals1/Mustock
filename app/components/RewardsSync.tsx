"use client";

import { useEffect } from "react";
import { useAuth } from "@/app/lib/auth-context";
import { useMarket } from "@/app/lib/market";
import { kstDate } from "@/app/lib/orders";
import { useKstToday } from "@/app/lib/today";
import { loadQuestions } from "@/app/lib/predict";

const SETTLE_EVERY_MS = 30 * 60000;
const EXPIRE_DAYS = 7; // 이보다 오래된 문제는 결과를 더 받을 수 없다 (/api/predict 는 지난 6일만) → 적중 없이 끝낸다

// 흥행 예측 채점 (어느 화면에서든). 화면에는 아무것도 그리지 않는다 — 알림은 FillToast. 업적은 뺐다(11월 30일)
export function RewardsSync() {
  const { user } = useAuth();
  const { ready, predictions, settlePredictions } = useMarket();

  // 맞힐 날이 지난, 아직 채점 안 된 예측이 있을 때만 문제·정답을 받아 온다 (결과는 다음 날 아침에 나온다)
  const today = useKstToday();
  const waiting = predictions
    .filter((p) => !p.result && p.date < today)
    .map((p) => p.qid)
    .join(",");
  useEffect(() => {
    if (!ready || !user || !waiting) return;
    let alive = true;
    const run = async () => {
      // 문제를 못 받아도(장애·키 없음) 기간이 지난 예측은 닫는다
      const questions = await loadQuestions();
      if (!alive) return;
      const byId = new Map((questions ?? []).map((q) => [q.id, q]));
      const expired = kstDate(Date.now() - EXPIRE_DAYS * 86400000);
      settlePredictions((qid) => {
        const q = byId.get(qid);
        if (q?.winner && q.answer) return { winner: q.winner, answer: q.answer };
        if (!q && qid.slice(-10) < expired) return { winner: "", answer: "결과 확인 기간이 지났어요" };
        return undefined;
      });
    };
    run();
    const t = setInterval(run, SETTLE_EVERY_MS);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [ready, user, waiting, settlePredictions]);

  return null;
}
