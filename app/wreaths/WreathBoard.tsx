"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useMarket } from "@/app/lib/market";
import { useAuth } from "@/app/lib/auth-context";
import { won } from "@/app/lib/format";
import { loadWreathRanking } from "@/app/lib/wreaths";
import { rankWreaths, WREATH_DAYS, type WreathRank } from "@/app/lib/wreath-core";
import { botWreaths } from "@/app/lib/bots";
import { PosterThumb } from "@/app/components/PosterThumb";
import { SentWreaths, WreathIcon } from "@/app/components/Wreath";

// 화환 순위: 이번 주 응원 화환을 받은 작품 전체 (화환 값이 큰 작품부터, 같으면 개수 — wreath-core rankWreaths).
// 수익률 랭킹이 있던 자리 (11월 30일 바꿈). 줄을 누르면 그 작품의 '응원 화환' 탭으로 가서 보거나 보낸다. 로그인하면 아래에 내가 보낸 화환
export function WreathBoard() {
  const { listings } = useMarket();
  const { user } = useAuth();
  const [ranking, setRanking] = useState<WreathRank[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [now] = useState(() => Date.now()); // 봇 화환 기준 시각 (그리는 중에 시계를 읽지 않게)

  useEffect(() => {
    let alive = true;
    loadWreathRanking()
      .then((r) => alive && setRanking(r))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, []);

  const byId = new Map(listings.map((l) => [l.id, l]));
  const rows = (ranking ?? []).filter((r) => byId.has(r.listingId));

  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight">화환 순위</h1>
      <p className="mt-1 text-[15px] text-muted">
        이번 주({WREATH_DAYS}일) 응원 화환을 많이 받은 작품이에요. 화환은 투자로 번 돈으로, 작품 화면의 ‘응원 화환’ 탭에서 보내요.
      </p>

      {failed ? (
        <p role="alert" className="mt-8 rounded-2xl bg-foreground/[0.04] px-4 py-10 text-center text-sm text-muted">
          화환 순위를 불러오지 못했어요. 잠시 후 다시 열어 주세요.
        </p>
      ) : ranking === null ? (
        <p className="mt-8 py-10 text-center text-sm text-muted">불러오는 중…</p>
      ) : rows.length === 0 ? (
        <div className="mt-8 rounded-2xl bg-foreground/[0.04] px-4 py-10 text-center">
          <p className="font-semibold">이번 주에는 아직 놓인 화환이 없어요</p>
          <p className="mt-1 text-sm text-muted">좋아하는 작품 화면의 ‘응원 화환’ 탭에서 첫 화환을 보내 보세요.</p>
          <Link href="/stock" className="mt-4 inline-flex h-11 items-center rounded-xl bg-accent px-5 font-semibold text-background hover:opacity-90">
            작품 고르러 가기
          </Link>
        </div>
      ) : (
        <ol className="mt-6 flex flex-col divide-y divide-foreground/5 rounded-2xl border border-foreground/10 px-3">
          {rows.map((r, i) => {
            const l = byId.get(r.listingId)!;
            return (
              <li key={r.listingId}>
                <Link href={`/listing/${l.id}/wreath`} className="flex items-center gap-3 py-3 hover:underline">
                  <span aria-hidden className={`w-6 shrink-0 text-center text-lg font-bold tabular-nums ${i === 0 ? "text-warn" : "text-muted"}`}>
                    {i + 1}
                  </span>
                  <PosterThumb l={l} size="lg" />
                  <span className="min-w-0 flex-1">
                    <span className="sr-only">{i + 1}위 </span>
                    <span className="block truncate font-semibold">{l.title}</span>
                    <span className="block text-xs tabular-nums text-muted">
                      화환 {r.count}개 · {won(r.amount)}어치
                    </span>
                    {r.ribbon && <span className="block truncate text-xs text-muted">“{r.ribbon}”</span>}
                  </span>
                  <span aria-hidden className="flex shrink-0 items-end">
                    {r.tiers.slice(0, 3).map((t, k) => (
                      <WreathIcon key={k} tier={t} size={28} />
                    ))}
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      )}

      {/* 봇 화환 순위: 모의 시장의 봇이 보낸 화환 (bots.ts) — 회원 순위와 따로 */}
      {(() => {
        const bots = rankWreaths(botWreaths(listings, now)).filter((r) => byId.has(r.listingId)).slice(0, 10);
        if (!bots.length) return null;
        return (
          <section aria-labelledby="bot-wreaths" className="mt-8">
            <h2 id="bot-wreaths" className="font-semibold">
              봇 화환 순위
            </h2>
            <p className="mt-0.5 text-sm text-muted">모의 시장의 봇이 이번 주 보낸 화환이에요. 회원 화환 순위와 따로 세요.</p>
            <ol className="mt-3 flex flex-col divide-y divide-foreground/5 rounded-2xl border border-foreground/10 px-3">
              {bots.map((r, i) => {
                const l = byId.get(r.listingId)!;
                return (
                  <li key={r.listingId}>
                    <Link href={`/listing/${l.id}/wreath`} className="flex items-center gap-3 py-2.5 hover:underline">
                      <span aria-hidden className="w-6 shrink-0 text-center font-bold tabular-nums text-muted">
                        {i + 1}
                      </span>
                      <PosterThumb l={l} />
                      <span className="min-w-0 flex-1">
                        <span className="sr-only">{i + 1}위 </span>
                        <span className="block truncate text-sm font-semibold">{l.title}</span>
                        <span className="block text-xs tabular-nums text-muted">
                          봇 화환 {r.count}개 · {won(r.amount)}어치
                        </span>
                      </span>
                      <span aria-hidden className="flex shrink-0 items-end">
                        {r.tiers.slice(0, 3).map((t, k) => (
                          <WreathIcon key={k} tier={t} size={24} />
                        ))}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })()}

      {user && <SentWreaths />}
    </>
  );
}
