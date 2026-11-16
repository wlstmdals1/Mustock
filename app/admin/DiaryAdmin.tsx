"use client";

import { useCallback, useEffect, useState } from "react";
import { Lock, RefreshCw } from "lucide-react";
import { loadDiaryStats, type DiaryAdminStats } from "@/app/lib/diary";
import { CATEGORY_COLOR } from "@/app/lib/data";
import { groupDigits } from "@/app/lib/format";

// 관리자 · 뮤즈다이어리: 익명 누적 통계만 (회원별 기록은 약관·개인정보처리방침대로 관리자도 볼 수 없다 — firestore.rules)
export function DiaryAdmin() {
  const [stats, setStats] = useState<DiaryAdminStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setStats(await loadDiaryStats());
    } catch {
      setError("통계를 불러오지 못했어요. Firebase 콘솔에 새 보안 규칙(diaryStats·diaryWorks)을 게시했는지 확인해 주세요.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 탭을 열면 한 번 불러온다
    load();
  }, [load]);

  const perUser = stats && stats.users > 0 ? stats.entries / stats.users : 0;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="flex max-w-2xl items-start gap-2 text-sm text-muted">
          <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          회원의 관람 기록은 관리자도 볼 수 없어요(이용약관·개인정보처리방침). 아래는 기록을 남길 때 이름 없이 더해진 누적 숫자예요. 지운
          기록은 빼지 않고, 통계를 만들기 전(2026년 11월 16일 배포 전)에 남긴 기록은 들어 있지 않아요.
        </p>
        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="flex h-9 items-center gap-1.5 rounded-lg border border-foreground/15 px-3 text-sm hover:bg-foreground/[0.04] disabled:opacity-40"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden />
          새로고침
        </button>
      </div>

      {error && (
        <p role="alert" className="rounded-lg bg-red-600/10 px-3 py-2 text-sm text-danger">
          {error}
        </p>
      )}

      {stats && (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <Stat label="다이어리를 시작한 회원 (누적)" value={`${groupDigits(stats.users)}명`} />
            <Stat label="남긴 관람 기록 (누적)" value={`${groupDigits(stats.entries)}건`} />
            <Stat label="회원 한 명당 기록" value={stats.users ? `${perUser.toFixed(1)}건` : "–"} />
          </div>

          <section>
            <h2 className="text-lg font-bold">많이 기록된 작품</h2>
            <p className="mt-0.5 text-sm text-muted">작품마다 남긴 기록 수(누적) · 상위 {stats.works.length}개</p>
            {stats.works.length === 0 ? (
              <p className="mt-3 rounded-2xl bg-foreground/[0.04] py-10 text-center text-sm text-muted">아직 기록이 없어요.</p>
            ) : (
              <div className="mt-3 overflow-x-auto rounded-xl border border-foreground/10">
                <table className="w-full text-sm">
                  <thead className="border-b border-foreground/10 bg-foreground/[0.02] text-muted">
                    <tr>
                      <th className="w-12 px-3 py-2 text-right font-medium">순위</th>
                      <th className="px-3 py-2 text-left font-medium">작품</th>
                      <th className="px-3 py-2 text-left font-medium">분야</th>
                      <th className="px-3 py-2 text-right font-medium">기록 수</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.works.map((w, i) => (
                      <tr key={w.id} className="border-b border-foreground/5 last:border-0">
                        <td className="px-3 py-2 text-right tabular-nums text-muted">{i + 1}</td>
                        <td className="px-3 py-2 font-medium">{w.title}</td>
                        <td className="px-3 py-2">
                          <span className="flex items-center gap-1.5 text-muted">
                            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: CATEGORY_COLOR[w.category] }} aria-hidden />
                            {w.category}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right font-semibold tabular-nums">{groupDigits(w.count)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-foreground/10 p-4">
      <div className="text-xs text-muted">{label}</div>
      <div className="mt-1 text-xl font-bold tabular-nums">{value}</div>
    </div>
  );
}
