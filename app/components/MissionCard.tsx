"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, ChevronRight } from "lucide-react";
import { useAuth } from "@/app/lib/auth-context";
import { useMarket } from "@/app/lib/market";
import { MISSION_REWARD, MISSIONS, missionsOf, XP } from "@/app/lib/game";
import { compactWon } from "@/app/lib/format";
import type { Ledger } from "@/app/lib/orders";

// 오늘의 미션: 출석·투자·예측 셋을 하면 하루 한 번 보상 (game.ts). 로그인한 회원에게만 (홈 맨 위 · 이벤트)
export function MissionCard({ className = "" }: { className?: string }) {
  const { user } = useAuth();
  const { ready, orders, checkin, predictions, game, claimMissions } = useMarket();
  const [now, setNow] = useState(() => Date.now());
  const [error, setError] = useState<string | null>(null);

  // 자정이 지나면 새 미션으로 (1분마다 날짜만 다시 본다)
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);

  if (!user || !ready) return null;
  const m = missionsOf({ orders, checkin, predictions, game } as Ledger, now);
  const reward = `+${compactWon(MISSION_REWARD)} 원 · 경험치 +${XP.mission}`;

  return (
    <section aria-labelledby="mission-title" className={`overflow-hidden rounded-2xl border border-foreground/10 ${className}`}>
      <span aria-hidden className="curtain-valance block h-1.5" />
      <div className="p-4 @3xl:p-5">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="mission-title" className="font-bold @3xl:text-lg">
            오늘의 미션
          </h2>
          <span className="text-xs text-muted">자정에 새 미션</span>
        </div>
        <div className="mt-2.5 flex items-center gap-3">
          <div
            role="progressbar"
            aria-label="오늘의 미션"
            aria-valuemin={0}
            aria-valuemax={MISSIONS.length}
            aria-valuenow={m.count}
            className="h-1.5 flex-1 overflow-hidden rounded-full bg-foreground/[0.12]"
          >
            <span className="block h-full rounded-full bg-gradient-to-r from-red-900 to-red-500" style={{ width: `${(m.count / MISSIONS.length) * 100}%` }} />
          </div>
          <b className="text-sm tabular-nums">
            {m.count} / {MISSIONS.length}
          </b>
        </div>
        <ul className="mt-1">
          {MISSIONS.map((x) => (
            <li key={x.key} className="flex min-h-12 items-center gap-3 border-t border-foreground/10 py-2 text-sm first:border-0">
              {m.done[x.key] ? (
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-good text-background">
                  <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden />
                </span>
              ) : (
                <span aria-hidden className="h-5 w-5 shrink-0 rounded-full border-2 border-foreground/25" />
              )}
              <span className={m.done[x.key] ? "text-muted" : ""}>
                {x.label}
                <span className="sr-only">{m.done[x.key] ? " · 완료" : " · 아직"}</span>
              </span>
              {m.done[x.key] ? (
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
        {m.claimed ? (
          <p className="mt-2 rounded-xl bg-foreground/[0.04] px-3 py-2.5 text-sm text-muted">오늘 보상을 받았어요. 내일 새 미션이 열려요.</p>
        ) : m.all ? (
          <button
            type="button"
            onClick={() => {
              const r = claimMissions();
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
