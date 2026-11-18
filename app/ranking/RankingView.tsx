"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Medal, RefreshCw, Trophy } from "lucide-react";
import { useAuth } from "@/app/lib/auth-context";
import { useMarket, usePortfolioTotals } from "@/app/lib/market";
import { badgeOf, earnedIds } from "@/app/lib/badges";
import { isRankingBanned, leaveRanking, NAME_MAX, periodReturn, saveRanking, useMyRanking, useRankings, type Period, type RankEntry } from "@/app/lib/ranking";
import { compactWon, pct } from "@/app/lib/format";
import { signClass } from "@/app/components/ChangeBadge";
import { TitleChip } from "@/app/components/LevelBadge";
import { displayTitle } from "@/app/lib/cards";
import { titleOf } from "@/app/lib/game";

const PERIODS: { key: Period; label: string; desc: string }[] = [
  { key: "week", label: "주간", desc: "이번 주(월요일부터) 수익률" },
  { key: "month", label: "월간", desc: "이번 달 수익률" },
  { key: "all", label: "전체", desc: "처음 투자금 대비 수익률" },
];
const SHOWN = 50;
const FEW = 5; // 이보다 적으면 순위표 대신 '모이면 열려요' 안내
const MEDAL = ["text-amber-400", "text-slate-400", "text-amber-700"];

// 랭킹 이름 옆에 보일 칭호: 대표 칭호(없으면 레벨 칭호)가 '관객'보다 높을 때만
const showTitle = (e: RankEntry) => {
  const t = e.title ?? (e.level ? titleOf(e.level) : undefined);
  return !!t && t !== "관객";
};

// 수익률 랭킹: 참여한 회원만, 기간별로. 내 순위는 위에 따로
export function RankingView() {
  const pathname = usePathname();
  const { user } = useAuth();
  const [period, setPeriod] = useState<Period>("week");
  const [reloadKey, setReloadKey] = useState(0);
  const [openedAt, setOpenedAt] = useState(() => Date.now());
  const entries = useRankings(reloadKey);
  const allLocked = entries !== null && entries.length < FEW;
  const mine = useMyRanking(user?.id);

  const ranked = (entries ?? [])
    .flatMap((e) => {
      const r = periodReturn(e, period, openedAt);
      return r === undefined ? [] : [{ e, r }];
    })
    .sort((a, b) => b.r - a.r || b.e.total - a.e.total);
  const myIndex = ranked.findIndex((x) => x.e.uid === user?.id);
  const desc = PERIODS.find((p) => p.key === period)!.desc;

  return (
    <>
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600">
          <Trophy className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">수익률 랭킹</h1>
          <p className="mt-0.5 text-[15px] text-muted">참여한 회원끼리 모의투자 수익률을 겨뤄요.</p>
        </div>
      </div>

      <MyCard
        signedIn={!!user}
        defaultName={user?.name ?? ""}
        uid={user?.id}
        mine={mine}
        rank={myIndex >= 0 ? myIndex + 1 : undefined}
        loginHref={`/login?next=${encodeURIComponent(pathname)}`}
        onChanged={() => {
          setOpenedAt(Date.now());
          setReloadKey((k) => k + 1);
        }}
      />

      {/* 전체 참여자도 FEW 명이 안 되면 어느 기간도 열리지 않는다 → 기간·새로고침은 순위표가 열린 뒤에 */}
      {!allLocked && (
      <>
      <div className="mt-8 flex items-center gap-2">
        <div className="flex rounded-xl bg-foreground/[0.05] p-1 text-sm">
          {PERIODS.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => setPeriod(p.key)}
              aria-pressed={period === p.key}
              className={`rounded-lg px-4 py-1.5 font-semibold ${period === p.key ? "bg-background shadow-sm" : "text-muted hover:text-foreground"}`}
            >
              {p.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => {
            setOpenedAt(Date.now());
            setReloadKey((k) => k + 1);
          }}
          className="ml-auto flex h-9 items-center gap-1.5 rounded-lg border border-foreground/10 px-3 text-sm text-muted hover:text-foreground"
        >
          <RefreshCw className="h-4 w-4" />
          새로고침
        </button>
      </div>
      <p className="mt-2 text-xs text-muted">{desc} · 참여자 {ranked.length}명</p>
      </>
      )}

      {entries === null ? (
        <p className="mt-6 py-16 text-center text-sm text-muted">불러오는 중…</p>
      ) : ranked.length < FEW ? (
        // 참여자가 몇 명뿐이면 순위표 대신 안내 — 1명짜리 순위표는 오히려 사람이 없는 곳처럼 보인다
        <div className="mt-6 rounded-2xl bg-foreground/[0.04] px-4 py-12 text-center text-sm">
          <p className="font-semibold">
            {period === "all" ? "참여자" : "이 기간 참여자"} {ranked.length}명
          </p>
          <p className="mx-auto mt-1 max-w-[34ch] text-muted">
            {FEW}명이 모이면 순위표가 열려요. 지금 투자를 시작하면 첫 순위에 이름을 올릴 수 있어요.
          </p>
          {/* 로그인 전에는 바로 위 카드에 '로그인하고 참여하기'가 있어서, 로그인한 뒤의 다음 할 일(첫 투자)만 */}
          {user ? (
            <Link href="/explore" className="mt-5 inline-block rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-background hover:opacity-90">
              작품 골라 투자하기
            </Link>
          ) : (
            <Link href="/explore?theme=now" className="mt-4 inline-block text-sm font-medium text-muted underline underline-offset-4 hover:text-foreground">
              막 오른 작품 둘러보기
            </Link>
          )}
        </div>
      ) : (
        <ol className="mt-3 divide-y divide-foreground/5 rounded-2xl border border-foreground/10">
          {ranked.slice(0, SHOWN).map(({ e, r }, i) => {
            const me = e.uid === user?.id;
            return (
              <li key={e.uid} className={`flex items-center gap-3 px-4 py-3 ${me ? "bg-amber-500/[0.07]" : ""}`}>
                <span className="w-8 shrink-0 text-center font-bold tabular-nums">
                  {i < 3 ? <Medal className={`mx-auto h-5 w-5 ${MEDAL[i]}`} aria-label={`${i + 1}위`} /> : i + 1}
                </span>
                <span className="min-w-0 flex-1 truncate font-medium">
                  {e.name}
                  {/* 이름 옆 장식은 하나만: 칭호가 있으면 칭호, 없으면 업적 배지 (다 같은 '관객' 칩은 보이지 않는다) */}
                  {showTitle(e) && <TitleChip level={e.level} title={e.title} />}
                  {me && <span className="ml-1.5 rounded bg-amber-500/15 px-1.5 py-0.5 text-xs font-semibold text-warn">나</span>}
                  {!showTitle(e) && e.badges.length > 0 && (
                    <span
                      className="ml-1.5 text-sm"
                      title={e.badges.map((b) => badgeOf(b)?.name).filter(Boolean).join(", ")}
                      aria-label={`업적 ${e.badges.length}개`}
                    >
                      {e.badges.slice(-4).map((id) => {
                        const B = badgeOf(id)?.icon;
                        return B ? <B key={id} className="inline h-3.5 w-3.5 align-[-2px] text-amber-500" aria-hidden /> : null;
                      })}
                      {e.badges.length > 4 && <span className="ml-0.5 text-xs text-muted">+{e.badges.length - 4}</span>}
                    </span>
                  )}
                </span>
                <span className="hidden text-sm tabular-nums text-muted sm:block">{compactWon(e.total)}원</span>
                <span className={`w-20 text-right font-bold tabular-nums ${r > 0 ? "text-up" : r < 0 ? "text-down" : ""}`}>
                  {pct(r)}
                </span>
              </li>
            );
          })}
        </ol>
      )}

      <p className="mt-4 text-xs leading-relaxed text-muted">
        주간·월간 수익률은 그 기간에 처음 기록된 수익률과의 차이예요. 따로 지급받은 투자금과 출석·흥행 예측 보상은 수익이 아니라 원금으로 봐요. 순위는 참여한 회원이
        사이트를 열어 둔 동안 10분마다, 거래할 때마다 갱신돼요.
      </p>
    </>
  );
}

function MyCard({
  signedIn,
  defaultName,
  uid,
  mine,
  rank,
  loginHref,
  onChanged,
}: {
  signedIn: boolean;
  defaultName: string;
  uid?: string;
  mine: ReturnType<typeof useMyRanking>;
  rank?: number;
  loginHref: string;
  onChanged: () => void;
}) {
  const { total, totalReturn } = usePortfolioTotals();
  const { badges, game, cards } = useMarket();
  const [name, setName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!signedIn) {
    return (
      <div className="mt-6 flex flex-wrap items-center gap-3 rounded-2xl border border-foreground/10 p-4">
        <p className="text-sm text-muted">로그인하면 랭킹에 참여할 수 있어요. 작품 가치와 소식은 로그인 없이도 볼 수 있어요.</p>
        <div className="ml-auto flex gap-2">
          <Link href="/explore" className="rounded-lg border border-foreground/15 px-4 py-2 text-sm font-medium hover:bg-foreground/[0.06]">
            작품 둘러보기
          </Link>
          <Link href={loginHref} className="rounded-lg bg-foreground px-4 py-2 text-sm font-semibold text-background">
            로그인하고 참여하기
          </Link>
        </div>
      </div>
    );
  }
  if (mine === undefined) return <div className="mt-6 h-[84px] rounded-2xl bg-foreground/[0.03]" />;

  const editing = name !== null || !mine;
  const value = name ?? mine?.name ?? defaultName.slice(0, NAME_MAX);

  async function save() {
    if (!uid || !value.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      await saveRanking(uid, value, totalReturn, total, mine ?? null, earnedIds(badges), game.level, displayTitle(titleOf(game.level), game.title, cards));
      setName(null);
      onChanged();
    } catch {
      setError(
        (await isRankingBanned(uid))
          ? "운영자가 이 계정의 랭킹 참여를 막았어요. 이유가 궁금하면 고객센터로 문의해 주세요."
          : "저장하지 못했어요. 잠시 후 다시 시도해 주세요."
      );
    } finally {
      setBusy(false);
    }
  }

  async function leave() {
    if (!uid || !confirm("랭킹에서 빠질까요? 닉네임과 수익률 기록이 지워져요.")) return;
    setBusy(true);
    try {
      await leaveRanking(uid);
      onChanged();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-6 rounded-2xl border border-foreground/10 p-4">
      {mine && !editing ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div>
            <div className="text-xs text-muted">내 순위</div>
            <div className="text-xl font-bold tabular-nums">{rank ? `${rank}위` : "-"}</div>
          </div>
          <div>
            <div className="text-xs text-muted">닉네임</div>
            <div className="font-semibold">{mine.name}</div>
          </div>
          <div>
            <div className="text-xs text-muted">전체 수익률</div>
            <div className={`font-semibold tabular-nums ${signClass(totalReturn)}`}>{pct(totalReturn)}</div>
          </div>
          <div className="ml-auto flex gap-2 text-sm">
            <button type="button" onClick={() => setName(mine.name)} className="rounded-lg border border-foreground/10 px-3 py-1.5 text-muted hover:text-foreground">
              닉네임 바꾸기
            </button>
            <button type="button" onClick={leave} disabled={busy} className="rounded-lg border border-foreground/10 px-3 py-1.5 text-muted hover:text-foreground">
              빠지기
            </button>
          </div>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
          className="flex flex-wrap items-center gap-2"
        >
          <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
            <span className="text-muted">{mine ? "새 닉네임" : "랭킹에 보일 닉네임 (다른 회원에게 공개돼요)"}</span>
            <input
              value={value}
              maxLength={NAME_MAX}
              onChange={(e) => setName(e.target.value)}
              className="h-10 rounded-lg border border-foreground/15 bg-transparent px-3 outline-none focus:border-foreground/40"
            />
          </label>
          <div className="flex gap-2 self-end">
            {mine && (
              <button type="button" onClick={() => setName(null)} className="h-10 rounded-lg border border-foreground/10 px-3 text-sm text-muted">
                취소
              </button>
            )}
            <button type="submit" disabled={!value.trim() || busy} className="h-10 rounded-lg bg-foreground px-4 text-sm font-semibold text-background disabled:opacity-40">
              {mine ? "바꾸기" : "랭킹 참여하기"}
            </button>
          </div>
          {error && <p className="w-full text-sm text-danger">{error}</p>}
        </form>
      )}
    </div>
  );
}
