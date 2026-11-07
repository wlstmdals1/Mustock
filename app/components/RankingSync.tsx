"use client";

import { useEffect, useRef } from "react";
import { useAuth } from "@/app/lib/auth-context";
import { useMarket, usePortfolioTotals } from "@/app/lib/market";
import { saveRanking, useMyRanking } from "@/app/lib/ranking";
import { earnedIds } from "@/app/lib/badges";
import { displayTitle } from "@/app/lib/cards";
import { titleOf } from "@/app/lib/game";

const REFRESH_MS = 10 * 60000; // 열어 둔 동안 10분마다
const SETTLE_MS = 5000; // 접속·거래·배당 뒤 5초 모았다가

// 랭킹에 참여한 회원의 공개 요약(수익률·총자산)을 갱신한다. 화면에는 아무것도 그리지 않는다
export function RankingSync() {
  const { user } = useAuth();
  const { ready, cash, orders, holdings, badges, game, cards } = useMarket();
  const { total, totalReturn } = usePortfolioTotals();
  const mine = useMyRanking(user?.id);
  const earned = earnedIds(badges);

  // 타이머가 최신 값을 읽도록 (저장할 때마다 mine 이 새로 오므로 그것으로 다시 저장하지 않게 ref 로)
  const level = game.level;
  const title = displayTitle(titleOf(level), game.title, cards);
  const latest = useRef({ total, totalReturn, mine, earned, level, title });
  useEffect(() => {
    latest.current = { total, totalReturn, mine, earned, level, title };
  });

  const uid = user?.id;
  const name = mine?.name;
  const ledgerSig = `${cash}|${orders[0]?.id ?? ""}|${Object.keys(holdings).length}|${earned.length}|${level}|${title}`;

  useEffect(() => {
    if (!ready || !uid || !name) return;
    const save = () => {
      const { total, totalReturn, mine, earned, level, title } = latest.current;
      if (mine) saveRanking(uid, mine.name, totalReturn, total, mine, earned, level, title).catch(() => {});
    };
    const soon = setTimeout(save, SETTLE_MS);
    const every = setInterval(save, REFRESH_MS);
    return () => {
      clearTimeout(soon);
      clearInterval(every);
    };
  }, [ready, uid, name, ledgerSig]);

  return null;
}
