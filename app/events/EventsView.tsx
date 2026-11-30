"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarCheck, Check, Drama, Film, Gift, Medal, Sparkles } from "lucide-react";
import { useAuth } from "@/app/lib/auth-context";
import { useMarket, usePortfolioTotals } from "@/app/lib/market";
import { PosterThumb } from "@/app/components/PosterThumb";
import { CHECKIN_REWARD, kstDate, STREAK_BONUS, STREAK_DAYS, type Prediction } from "@/app/lib/orders";
import { useKstToday } from "@/app/lib/today";
import { badgeStats, shownBadges } from "@/app/lib/badges";
import { OTHER, putPick, useCrowd, useQuestions, type Question } from "@/app/lib/predict";
import { compactWon, KST, won } from "@/app/lib/format";
import { MissionCard } from "@/app/components/MissionCard";

// "2026-10-30" → "10월 30일 (금)"
const dayLabel = (iso: string, offset = 0) =>
  new Date(Date.parse(`${iso}T00:00:00+09:00`) + offset * 86400000).toLocaleDateString("ko-KR", {
    month: "long",
    day: "numeric",
    weekday: "short",
    timeZone: "Asia/Seoul",
  });

function leftText(ms: number): string {
  if (ms <= 0) return "마감";
  const m = Math.floor(ms / 60000);
  return m >= 60 ? `${Math.floor(m / 60)}시간 ${m % 60}분 남음` : `${m}분 남음`;
}

// 이벤트: 출석 체크 · 흥행 예측 · 업적. 보상은 투자금으로 들어오고, 수익률 계산에서는 원금으로 본다
export function EventsView() {
  const pathname = usePathname();
  const { user, ready } = useAuth();
  const loginHref = `/login?next=${encodeURIComponent(pathname)}`;

  return (
    <>
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-red-500/15 text-red-500">
          <Gift className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">이벤트</h1>
          <p className="mt-0.5 text-[15px] text-muted">매일 출석하고, 내일 1위를 맞히고, 업적을 모아 보세요.</p>
        </div>
      </div>

      <MissionCard className="mt-6" />
      <CheckinCard signedIn={ready && !!user} loginHref={loginHref} />
      {/* 회원 선택 비율에는 Google 회원만 센다 (게스트 계정은 얼마든지 만들 수 있어서, firestore.rules) */}
      <Predictions signedIn={ready && !!user} uid={user?.provider === "google" ? user.id : undefined} loginHref={loginHref} />
      <Badges signedIn={ready && !!user} loginHref={loginHref} />

      <p className="mt-8 text-xs leading-relaxed text-muted">
        출석·흥행 예측 보상은 투자 가능 금액으로 바로 들어와요. 수익률·랭킹을 계산할 때는 수익이 아니라 원금으로 봐요.
      </p>
    </>
  );
}

// ── 출석 체크 ──

function CheckinCard({ signedIn, loginHref }: { signedIn: boolean; loginHref: string }) {
  const { checkin, bonus, checkIn } = useMarket();
  const today = useKstToday();
  const yesterday = kstDate(Date.parse(`${today}T00:00:00+09:00`) - 1);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const done = checkin?.last === today;
  // 어제나 오늘 출석했으면 연속이 이어지는 중
  const streak = checkin && (checkin.last === today || checkin.last === yesterday) ? checkin.streak : 0;
  // 이번 7일 묶음에서 채운 칸 (어제 7일째를 채웠으면 오늘은 새 묶음)
  const filled = done ? ((streak - 1) % STREAK_DAYS) + 1 : streak % STREAK_DAYS;

  function onCheckIn() {
    const r = checkIn();
    setMsg(
      r.ok
        ? { ok: true, text: `${won(r.reward)}을 받았어요! ${r.streak}일 연속 출석${r.reward > CHECKIN_REWARD ? " · 연속 보너스 포함" : ""}` }
        : { ok: false, text: r.error }
    );
  }

  return (
    <section className="mt-6 rounded-2xl border border-foreground/10 p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <CalendarCheck className="h-5 w-5 text-red-500" />
          출석 체크
        </h2>
        <span className="text-xs text-muted">
          매일 {compactWon(CHECKIN_REWARD)}원 · {STREAK_DAYS}일 연속마다 {compactWon(STREAK_BONUS)}원 더
        </span>
      </div>

      <ol className="mt-4 grid grid-cols-7 gap-1.5" aria-label={`${STREAK_DAYS}일 연속 출석 진행`}>
        {Array.from({ length: STREAK_DAYS }, (_, i) => {
          const on = i < filled;
          const last = i === STREAK_DAYS - 1;
          return (
            <li
              key={i}
              className={`flex aspect-square flex-col items-center justify-center rounded-xl text-xs font-semibold ${
                on ? "bg-red-500 text-white" : "bg-foreground/[0.05] text-muted"
              }`}
            >
              {on ? <Check className="h-4 w-4" /> : <span>{i + 1}일</span>}
              {last && <span className={`mt-0.5 text-xs ${on ? "text-white/90" : "text-red-500"}`}>+{compactWon(STREAK_BONUS)}</span>}
            </li>
          );
        })}
      </ol>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        {signedIn ? (
          <button
            type="button"
            onClick={onCheckIn}
            disabled={done}
            className="rounded-xl bg-red-500 px-5 py-2.5 font-semibold text-white hover:opacity-90 disabled:bg-foreground/10 disabled:text-muted"
          >
            {done ? "오늘 출석 완료 · 내일 또 만나요" : `출석하고 ${compactWon(CHECKIN_REWARD)}원 받기`}
          </button>
        ) : (
          <Link href={loginHref} className="rounded-xl bg-foreground px-5 py-2.5 font-semibold text-background">
            로그인하고 출석하기
          </Link>
        )}
        {signedIn && (
          <p className="text-sm text-muted">
            연속 <b className="text-foreground">{streak}일</b> · 모두 {checkin?.days ?? 0}일 · 받은 보상 {won(bonus)}
          </p>
        )}
      </div>
      {msg && (
        <p role="status" className={`mt-3 rounded-lg px-3 py-2 text-sm ${msg.ok ? "bg-red-500/10 text-up" : "bg-foreground/[0.05] text-muted"}`}>
          {msg.text}
        </p>
      )}
    </section>
  );
}

// ── 흥행 예측 ──

function Predictions({ signedIn, uid, loginHref }: { signedIn: boolean; uid?: string; loginHref: string }) {
  const questions = useQuestions();
  const { predictions } = useMarket();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  const open = (questions ?? []).filter((q) => q.deadline > now);
  const waiting = (questions ?? []).filter((q) => q.deadline <= now && !q.answer);
  const mine = useMemo(() => new Map(predictions.map((p) => [p.qid, p])), [predictions]);
  // 마감된 문제는 내가 고른 것만 카드로 (결과를 기다리는 중), 나머지는 한 줄로
  const waitingMine = waiting.filter((q) => mine.has(q.id));
  const waitingRest = waiting.filter((q) => !mine.has(q.id));
  const crowd = useCrowd([...open, ...waitingMine].map((q) => q.id));
  const settled = predictions.filter((p) => p.result);
  const wins = settled.filter((p) => p.result === "win");

  return (
    <section className="mt-8">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <Sparkles className="h-5 w-5 text-amber-500" />
          흥행 예측
        </h2>
        {settled.length > 0 && (
          <span className="text-sm text-muted">
            적중 {wins.length} / {settled.length} · 받은 상금 {won(wins.reduce((s, p) => s + p.reward, 0))}
          </span>
        )}
      </div>
      <p className="mt-1 text-sm text-muted">
        내일 1위를 맞혀 보세요. 순위가 낮은 작품일수록 상금이 커요. 마감은 그날 0시, 결과는 다음 날 아침 실제 집계(KOBIS·KOPIS)로 나와요.
      </p>

      {questions === null ? (
        <div className="mt-4 h-48 animate-pulse rounded-2xl motion-reduce:animate-none bg-foreground/[0.04]" />
      ) : open.length === 0 && waiting.length === 0 ? (
        <p className="mt-4 rounded-2xl bg-foreground/[0.04] py-10 text-center text-sm text-muted">
          지금은 열린 문제가 없어요. 어제 순위 집계가 나오는 아침에 새 문제가 열려요.
        </p>
      ) : (
        <>
          {open.length + waitingMine.length > 0 && (
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {open.map((q) => (
                <QuestionCard key={q.id} q={q} now={now} mine={mine.get(q.id)} counts={crowd[q.id] ?? {}} signedIn={signedIn} uid={uid} loginHref={loginHref} />
              ))}
              {waitingMine.map((q) => (
                <QuestionCard key={q.id} q={q} now={now} mine={mine.get(q.id)} counts={crowd[q.id] ?? {}} signedIn={signedIn} uid={uid} loginHref={loginHref} />
              ))}
            </div>
          )}
          {waitingRest.length > 0 && (
            <ul className="mt-3 flex flex-col gap-1.5">
              {waitingRest.map((q) => (
                <li key={q.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 rounded-xl bg-foreground/[0.04] px-4 py-2.5 text-sm">
                  <span>
                    {dayLabel(q.date)} {q.category === "영화" ? "박스오피스" : "뮤지컬 예매"} 1위 예측
                  </span>
                  <span className="text-xs text-muted">{now - q.deadline > 36 * 3600_000 ? "마감 · 집계 지연" : "마감 · 결과는 다음 날 아침"}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {settled.length > 0 && (
        <div className="mt-5">
          <h3 className="text-sm font-semibold">지난 예측</h3>
          <ul className="mt-2 divide-y divide-foreground/5 rounded-2xl border border-foreground/10 text-sm">
            {settled.slice(0, 14).map((p) => (
              <li key={p.qid} className="flex items-center gap-3 px-4 py-2.5">
                <span className={`shrink-0 rounded px-1.5 py-0.5 text-xs font-semibold ${p.result === "win" ? "bg-red-500/10 text-up" : "bg-foreground/10 text-muted"}`}>
                  {p.result === "win" ? "적중" : "빗나감"}
                </span>
                <span className="min-w-0 flex-1 truncate">
                  <span className="text-muted">
                    {dayLabel(p.date)} {p.category} ·{" "}
                  </span>
                  {p.pick}
                  {p.result === "lose" && p.answer && <span className="text-muted"> → 1위 {p.answer}</span>}
                </span>
                {p.result === "win" && <span className="shrink-0 font-semibold tabular-nums text-up">+{compactWon(p.reward)}원</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function QuestionCard({
  q,
  now,
  mine,
  counts,
  signedIn,
  uid,
  loginHref,
}: {
  q: Question;
  now: number;
  mine?: Prediction;
  counts: Record<string, number>;
  signedIn: boolean;
  uid?: string;
  loginHref: string;
}) {
  const { listings, predict } = useMarket();
  const [error, setError] = useState<string | null>(null);
  const byId = useMemo(() => new Map(listings.map((l) => [l.id, l])), [listings]);
  const closed = q.deadline <= now;
  // 결과는 다음 날 아침에 나온다. 하루 반이 지나도 없으면 실제 집계를 아직 못 받은 것
  const late = closed && now - q.deadline > 36 * 3600_000;
  const total = Object.values(counts).reduce((s, n) => s + n, 0);
  const what = q.category === "영화" ? "박스오피스" : "뮤지컬 예매";

  function choose(title: string, reward: number) {
    if (closed) return;
    const r = predict({ qid: q.id, category: q.category, date: q.date, pick: title, reward }, q.deadline);
    if (!r.ok) {
      setError(r.error ?? "고르지 못했어요. 잠시 후 다시 시도해 주세요.");
      return;
    }
    setError(null);
    if (uid) putPick(uid, q.id, title).catch(() => {});
  }

  return (
    <div className="flex flex-col rounded-2xl border border-foreground/10 p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs text-muted">{dayLabel(q.date)}</p>
          <h3 className="mt-0.5 font-bold">
            {q.category === "영화" ? <Film className="mr-1 inline h-4 w-4 align-[-2px]" aria-hidden /> : <Drama className="mr-1 inline h-4 w-4 align-[-2px]" aria-hidden />}
            {what} 1위는?
          </h3>
        </div>
        <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${closed ? "bg-foreground/10 text-muted" : "bg-red-500/10 text-up"}`}>
          {late ? "집계 지연" : closed ? "결과 대기" : leftText(q.deadline - now)}
        </span>
      </div>
      <p className="mt-1 text-xs text-muted">후보 순위는 {dayLabel(q.date, -2)} 기준</p>

      <ul className="mt-3 flex flex-col gap-1.5" role="radiogroup" aria-label={`${dayLabel(q.date)} ${what} 1위 예측`}>
        {q.candidates.map((c) => {
          const l = c.listingId ? byId.get(c.listingId) : undefined;
          const picked = mine?.pick === c.title;
          const share = total ? Math.round(((counts[c.title] ?? 0) / total) * 100) : 0;
          return (
            <li key={c.title}>
              <button
                type="button"
                role="radio"
                aria-checked={picked}
                disabled={closed || !signedIn}
                onClick={() => choose(c.title, c.reward)}
                className={`relative flex w-full items-center gap-2.5 overflow-hidden rounded-xl border px-2.5 py-2 text-left text-sm transition-colors disabled:cursor-default pointer-coarse:min-h-11 ${
                  picked ? "border-red-500/60 bg-red-500/[0.06]" : "border-foreground/10 enabled:hover:bg-foreground/[0.03]"
                }`}
              >
                {/* 회원 선택 비율 */}
                {total > 0 && <span aria-hidden className="absolute inset-y-0 left-0 bg-foreground/[0.04]" style={{ width: `${share}%` }} />}
                <span className="relative w-7 shrink-0 text-center text-xs font-bold text-muted">{c.rank ? `${c.rank}위` : "?"}</span>
                {l ? (
                  <span className="relative">
                    <PosterThumb l={l} />
                  </span>
                ) : (
                  c.title !== OTHER && <span className="relative flex h-12 w-8 shrink-0 items-center justify-center rounded-lg bg-foreground/[0.06] text-sm text-muted">{c.title.slice(0, 1)}</span>
                )}
                <span className="relative min-w-0 flex-1">
                  <span className={`block truncate ${picked ? "font-semibold" : ""}`}>{c.title === OTHER ? "그 밖의 작품 (후보 밖에서 1위)" : c.title}</span>
                  {/* 아무도 안 고른 후보에 '회원 0%'를 줄줄이 달지 않는다 */}
                  {share > 0 && <span className="text-xs text-muted">회원 {share}%</span>}
                </span>
                <span className="relative shrink-0 text-xs font-semibold tabular-nums text-up">+{compactWon(c.reward)}</span>
                {picked && <Check className="relative h-4 w-4 shrink-0 text-red-500" />}
              </button>
            </li>
          );
        })}
      </ul>

      <div className="mt-3 text-xs text-muted">
        {!signedIn && !closed ? (
          <Link href={loginHref} className="flex h-11 items-center justify-center rounded-lg bg-foreground text-sm font-semibold text-background hover:opacity-90">
            로그인하고 예측하기
          </Link>
        ) : mine ? (
          closed ? (
            <>내 예측: <b className="text-foreground">{mine.pick}</b> · {late ? "실제 집계를 받는 대로 채점돼요" : "다음 날 아침 결과가 나오면 자동으로 채점돼요"}</>
          ) : (
            <>내 예측: <b className="text-foreground">{mine.pick}</b> · 마감 전까지 바꿀 수 있어요</>
          )
        ) : closed ? (
          "마감됐어요"
        ) : (
          "한 작품을 골라 주세요"
        )}
        {/* 참여자가 몇 명뿐이면 숫자 대신 비워 둔다 ("1명 참여"는 빈 방처럼 보인다) */}
        {total >= 5 && <span> · {total}명 참여</span>}
      </div>
      {error && <p className="mt-2 text-xs text-danger">{error}</p>}
    </div>
  );
}

// ── 업적 ──

function Badges({ signedIn, loginHref }: { signedIn: boolean; loginHref: string }) {
  const { listings, cash, holdings, orders, subs, dividends, checkin, predictions, badges } = useMarket();
  const { totalReturn } = usePortfolioTotals();
  const stats = useMemo(() => {
    const category = new Map(listings.map((l) => [l.id, l.category]));
    return badgeStats({ cash, holdings, orders, subs, dividends, checkin, predictions, badges }, (id) => category.get(id), totalReturn);
  }, [listings, cash, holdings, orders, subs, dividends, checkin, predictions, badges, totalReturn]);
  const list = shownBadges(badges);
  const count = list.filter((b) => badges[b.id]).length;

  return (
    <section className="mt-8">
      <div className="flex items-end justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <Medal className="h-5 w-5 text-amber-500" />
          업적
        </h2>
        <span className="text-sm text-muted">
          {signedIn ? `${count} / ${list.length}` : `${list.length}개`}
        </span>
      </div>
      <p className="mt-1 text-sm text-muted">업적마다 경험치 +100, 수익률 랭킹에서 이름 옆에 배지로 보여요. 대표 칭호(단골 이상이나 수집 칭호)를 두면 배지 대신 칭호가 보여요.</p>
      <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {/* 로그인 전에는 견본 3개만 (0점 업적 13개가 할 수 있는 일들보다 길게 늘어섰다) */}
        {(signedIn ? list : list.slice(0, 3)).map((b) => {
          const at = badges[b.id];
          const v = Math.max(0, Math.min(b.goal, Math.floor(b.value(stats))));
          return (
            <li key={b.id} className={`rounded-2xl border p-3 ${at ? "border-amber-500/40 bg-amber-500/[0.06]" : "border-foreground/10"}`}>
              <b.icon className={`h-7 w-7 ${at ? "text-amber-500" : "text-muted"}`} aria-hidden />
              <p className="mt-1 text-sm font-semibold">{b.name}</p>
              <p className="text-xs text-muted">{b.desc}</p>
              {!signedIn ? null : at ? (
                <p className="mt-2 text-xs font-medium text-amber-600">{new Date(at).toLocaleDateString("ko-KR", KST)} 달성</p>
              ) : (
                <div className="mt-2">
                  <div className="h-1.5 overflow-hidden rounded-full bg-foreground/10">
                    <div className="h-full rounded-full bg-amber-500" style={{ width: `${(v / b.goal) * 100}%` }} />
                  </div>
                  <p className="mt-1 text-xs tabular-nums text-muted">
                    {v} / {b.goal}
                    {b.id.startsWith("return") && "%"}
                  </p>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {!signedIn && (
        <p className="mt-3 text-sm text-muted">
          업적은 모두 {list.length}개예요.{" "}
          <Link href={loginHref} className="font-medium text-foreground underline-offset-4 hover:underline">
            로그인
          </Link>
          하면 다 보고 모을 수 있어요.
        </p>
      )}
    </section>
  );
}
