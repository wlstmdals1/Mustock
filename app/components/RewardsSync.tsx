"use client";

import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/app/lib/auth-context";
import { useMarket, usePortfolioTotals } from "@/app/lib/market";
import { badgeStats, newlyEarned } from "@/app/lib/badges";
import { kstDate } from "@/app/lib/orders";
import { loadQuestions } from "@/app/lib/predict";

const SETTLE_EVERY_MS = 30 * 60000;
const EXPIRE_DAYS = 7; // 이보다 오래된 문제는 결과를 더 받을 수 없다 (/api/predict 는 지난 6일만) → 적중 없이 끝낸다

// 업적 달성 확인 · 흥행 예측 채점 (어느 화면에서든). 화면에는 아무것도 그리지 않는다 — 알림은 FillToast
export function RewardsSync() {
  const { user } = useAuth();
  const { ready, listings, cash, holdings, orders, subs, dividends, checkin, predictions, badges, unlockBadges, settlePredictions } =
    useMarket();
  const { totalReturn } = usePortfolioTotals();
  const ret = Math.floor(totalReturn); // 틱마다 다시 세지 않게 정수로

  const fresh = useMemo(() => {
    const category = new Map(listings.map((l) => [l.id, l.category]));
    const ledger = { cash, holdings, orders, subs, dividends, checkin, predictions, badges };
    return newlyEarned(ledger, badgeStats(ledger, (id) => category.get(id), ret));
  }, [listings, cash, holdings, orders, subs, dividends, checkin, predictions, badges, ret]);

  const badgeKey = fresh.join(",");
  useEffect(() => {
    if (!ready || !user || !badgeKey) return;
    unlockBadges(badgeKey.split(","));
  }, [ready, user, badgeKey, unlockBadges]);

  // 맞힐 날이 지난, 아직 채점 안 된 예측이 있을 때만 문제·정답을 받아 온다 (결과는 다음 날 아침에 나온다)
  const [today, setToday] = useState(() => kstDate());
  useEffect(() => {
    const t = setInterval(() => setToday(kstDate()), 10 * 60000); // 열어 둔 채 날이 바뀌면
    return () => clearInterval(t);
  }, []);
  const waiting = predictions
    .filter((p) => !p.result && p.date < today)
    .map((p) => p.qid)
    .join(",");
  useEffect(() => {
    if (!ready || !user || !waiting) return;
    let alive = true;
    const run = async () => {
      const questions = await loadQuestions();
      if (!alive || !questions) return;
      const byId = new Map(questions.map((q) => [q.id, q]));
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
