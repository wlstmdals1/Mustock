"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, ChevronDown, ChevronRight } from "lucide-react";
import { useAuth } from "@/app/lib/auth-context";
import { useMarket } from "@/app/lib/market";
import { MISSION_COUNT, MISSION_REWARD, missionsOf, nextMissionReward } from "@/app/lib/game";
import { useQuestions } from "@/app/lib/predict";
import { compactWon } from "@/app/lib/format";
import type { Ledger } from "@/app/lib/orders";

const FOLD_KEY = "mustock.mission.folded"; // 접어 둔 채로 기억 (이 브라우저)

// 오늘의 미션: 출석·투자·예측 셋을 하면 하루 한 번 보상 (game.ts). 로그인한 회원에게만 (이벤트·출석 화면 — 증권 첫 화면에서는 뺐다)
// 접으면 제목과 진행 막대만 (셋 다 했으면 보상 받기 버튼은 접어도 보인다)
export function MissionCard({ className = "" }: { className?: string }) {
  const { user } = useAuth();
  const { ready, orders, checkin, predictions, game, claimMissions } = useMarket();
  const questions = useQuestions();
  const [now, setNow] = useState(() => Date.now());
  const [error, setError] = useState<string | null>(null);
  // 로그인을 확인한 뒤 브라우저에서만 그려지는 카드라 저장된 값을 바로 읽는다
  const [folded, setFolded] = useState(() => {
    try {
      return typeof window !== "undefined" && localStorage.getItem(FOLD_KEY) === "1";
    } catch {
      return false;
    }
  });
  function toggle() {
    setFolded((f) => {
      try {
        if (f) localStorage.removeItem(FOLD_KEY);
        else localStorage.setItem(FOLD_KEY, "1");
      } catch {}
      return !f;
    });
  }

  // 자정이 지나면 새 미션으로 (1분마다 날짜만 다시 본다)
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);

  if (!user || !ready) return null;
  // 열린 예측 문제가 없으면(아침 순위 집계 전) 세 번째 미션이 '작품 소식 읽기'로 바뀐다. 불러오는 중엔 예측 그대로 (깜빡이지 않게)
  const predictOpen = questions === null || questions.some((q) => q.deadline > now);
  const m = missionsOf({ orders, checkin, predictions, game } as Ledger, now, predictOpen);
  // 처음 온 사람은 받을 때마다 두 배 (×2 … ×64)
  const amount = nextMissionReward(game);
  const reward = `+${compactWon(amount)} 원${amount > MISSION_REWARD ? ` (×${amount / MISSION_REWARD})` : ""}`;

  return (
    <section aria-labelledby="mission-title" className={`overflow-hidden rounded-2xl border border-foreground/10 ${className}`}>
      <span aria-hidden className="curtain-valance block h-1.5" />
      <div className="p-4 @3xl:p-5">
        <div className="flex items-baseline gap-3">
          <h2 id="mission-title" className="font-bold @3xl:text-lg">
            오늘의 미션
          </h2>
          <span className="ml-auto text-xs text-muted">자정에 새 미션</span>
          <button
            type="button"
            onClick={toggle}
            aria-expanded={!folded}
            aria-controls="mission-list"
            aria-label={folded ? "오늘의 미션 펼치기" : "오늘의 미션 접기"}
            className="hit-44 -my-1 -mr-1.5 flex h-7 w-7 shrink-0 items-center justify-center self-center rounded-lg text-muted hover:bg-foreground/[0.06] hover:text-foreground"
          >
            <ChevronDown className={`h-4 w-4 transition-transform motion-reduce:transition-none ${folded ? "" : "rotate-180"}`} aria-hidden />
          </button>
        </div>
        <div className="mt-2.5 flex items-center gap-3">
          <div
            role="progressbar"
            aria-label="오늘의 미션"
            aria-valuemin={0}
            aria-valuemax={MISSION_COUNT}
            aria-valuenow={m.count}
            className="h-1.5 flex-1 overflow-hidden rounded-full bg-foreground/[0.12]"
          >
            <span className="block h-full rounded-full bg-gradient-to-r from-red-900 to-red-500" style={{ width: `${(m.count / MISSION_COUNT) * 100}%` }} />
          </div>
          <b className="text-sm tabular-nums">
            {m.count} / {MISSION_COUNT}
          </b>
        </div>
        <ul id="mission-list" hidden={folded} className="mt-1">
          {m.items.map((x) => (
            <li key={x.key} className="flex min-h-12 items-center gap-3 border-t border-foreground/10 py-2 text-sm first:border-0">
              {x.done ? (
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-good text-background">
                  <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden />
                </span>
              ) : (
                <span aria-hidden className="h-5 w-5 shrink-0 rounded-full border-2 border-foreground/25" />
              )}
              <span className={x.done ? "text-muted" : ""}>
                {x.label}
                <span className="sr-only">{x.done ? " · 완료" : " · 아직"}</span>
              </span>
              {x.done ? (
                <span className="ml-auto text-xs text-muted">완료</span>
              ) : (
                <Link
                  href={x.href}
                  className="ml-auto flex min-h-9 items-center gap-0.5 rounded-lg bg-foreground/[0.06] px-2.5 text-xs font-semibold hover:bg-foreground/[0.1]"
                >
                  하러 가기
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden />
                </Link>
              )}
            </li>
          ))}
        </ul>
        {m.swapped && !folded && <p className="mt-1 text-xs text-muted">오늘의 예측 문제가 아직 열리지 않아 세 번째 미션을 바꿨어요.</p>}
        {folded && !(m.all && !m.claimed) ? null : m.claimed ? (
          <p className="mt-2 rounded-xl bg-foreground/[0.04] px-3 py-2.5 text-sm text-muted">오늘 보상을 받았어요. 내일 새 미션이 열려요.</p>
        ) : m.all ? (
          <button
            type="button"
            onClick={() => {
              const r = claimMissions(predictOpen);
              setError(r.ok ? null : r.error);
            }}
            className="mt-2 flex w-full items-center justify-between rounded-xl bg-warn px-3 py-3 text-sm font-bold text-background hover:opacity-90"
          >
            <span>보상 받기</span>
            <span className="tabular-nums">{reward}</span>
          </button>
        ) : (
          <p className="mt-2 flex items-center justify-between rounded-xl bg-amber-500/10 px-3 py-2.5 text-sm text-warn">
            <span>셋 다 하면</span>
            <b className="tabular-nums">{reward}</b>
          </p>
        )}
        {error && (
          <p role="alert" className="mt-2 text-xs text-danger">
            {error}
          </p>
        )}
      </div>
    </section>
  );
}
