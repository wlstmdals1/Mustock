"use client";

import Link from "next/link";
import { useAuth } from "@/app/lib/auth-context";
import { useMarket } from "@/app/lib/market";
import { levelProgress, titleOf, XP } from "@/app/lib/game";
import { displayTitle } from "@/app/lib/cards";
import { groupDigits } from "@/app/lib/format";

// 관객 레벨 (game.ts): 머리글의 작은 표시와 내 계좌의 레벨 카드

const COIN = "bg-[radial-gradient(circle_at_35%_30%,#fde68a,#f59e0b_60%,#92400e)] text-[#2a1c00]";

// 지금 대표 칭호 (글에 붙인다). '관객'은 누구나라서 붙이지 않는다
export function useDisplayTitle(): string | undefined {
  const { game, cards } = useMarket();
  const t = displayTitle(titleOf(game.level), game.title, cards);
  return t === "관객" ? undefined : t;
}

// 'Lv.4 단골' — 누르면 내 계좌의 수집 탭으로 (className: 머리글은 폰에서 숨기고, 폰 더보기 메뉴에서는 보인다)
export function LevelChip({ className = "hidden sm:flex" }: { className?: string }) {
  const { user, ready: authReady } = useAuth();
  const { ready, game } = useMarket();
  if (!authReady || !user || !ready) return null;
  const p = levelProgress(game.xp);
  return (
    <Link
      href="/portfolio/collection"
      aria-label={`관객 레벨 ${p.level} · ${p.title}`}
      className={`intro-hide h-8 items-center gap-1.5 rounded-full bg-amber-500/15 py-1 pl-1 pr-2.5 text-xs font-bold text-warn hover:bg-amber-500/25 ${className}`}
    >
      <span className={`rounded-full px-1.5 py-px text-[11px] ${COIN}`}>Lv.{p.level}</span>
      {p.title}
    </Link>
  );
}

// 칭호 칩: 칭호마다 색 (레벨: 관객 회색 · 단골 금색 · 평론가 파랑 · 제작자 보라 / 수집: 수집가 초록 · 큐레이터 분홍 · 전설의 관객 진한 금색)
const TITLE_CLASS: Record<string, string> = {
  관객: "bg-foreground/[0.06] text-muted",
  단골: "bg-amber-500/15 text-warn",
  평론가: "bg-blue-500/15 text-blue-300",
  제작자: "bg-purple-500/15 text-purple-300",
  수집가: "bg-green-600/15 text-green-300",
  큐레이터: "bg-pink-500/15 text-pink-300",
  "전설의 관객": "bg-amber-400/20 text-amber-300",
};
// title 이 없으면 레벨 칭호 (예전 랭킹 기록에는 칭호 없이 레벨만 있다)
export function TitleChip({ level, title, className = "ml-1.5" }: { level?: number; title?: string; className?: string }) {
  const t = title ?? titleOf(level ?? 1);
  return (
    <span title={level ? `관객 레벨 ${level}` : undefined} className={`${className} whitespace-nowrap rounded px-1.5 py-0.5 text-xs font-semibold ${TITLE_CLASS[t] ?? TITLE_CLASS.관객}`}>
      {t}
      {level && <span className="sr-only">, 관객 레벨 {level}</span>}
    </span>
  );
}

// 이용 안내(/guide)와 같은 이름·순서
const SOURCES = [
  { xp: XP.trade, label: "거래", note: `하루 ${XP.tradeDailyCap}까지` },
  { xp: XP.checkin, label: "출석" },
  { xp: XP.win, label: "예측 적중" },
  { xp: XP.badge, label: "업적 (배지)" },
  { xp: XP.set, label: "세트 완성" },
  { xp: XP.mission, label: "오늘의 미션" },
];

// 내 계좌: 레벨 · 다음 레벨까지 · 경험치 얻는 방법
export function LevelCard() {
  const { game } = useMarket();
  const p = levelProgress(game.xp);
  return (
    <section id="level" aria-labelledby="level-title" className="mb-6 scroll-mt-24 rounded-2xl border border-foreground/10 p-4">
      <div className="flex items-center gap-3">
        <span aria-hidden className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-lg font-black ${COIN}`}>
          {p.level}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-muted">관객 레벨</p>
          <h2 id="level-title" className="font-bold">
            Lv.{p.level} {p.title}
          </h2>
        </div>
        {p.next !== undefined && (
          <p className="text-right text-xs tabular-nums text-muted">
            다음 레벨까지
            <br />
            {groupDigits(p.next - p.xp)}
          </p>
        )}
      </div>
      <div
        role="progressbar"
        aria-label="다음 레벨까지"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(p.ratio * 100)}
        className="mt-3 h-1.5 overflow-hidden rounded-full bg-foreground/[0.12]"
      >
        <span className="block h-full rounded-full bg-gradient-to-r from-amber-700 to-amber-400" style={{ width: `${p.ratio * 100}%` }} />
      </div>
      <p className="mt-1.5 text-xs tabular-nums text-muted">
        경험치 {groupDigits(p.xp)}
        {p.next !== undefined && ` / ${groupDigits(p.next)}`} · 레벨이 오르면 투자금 보너스
      </p>
      <ul className="mt-3 grid grid-cols-3 gap-1.5 text-center text-xs text-muted sm:grid-cols-6">
        {SOURCES.map((s) => (
          <li key={s.label} className="rounded-xl bg-foreground/[0.04] px-1 py-2">
            <b className="block text-sm tabular-nums text-foreground">+{s.xp}</b>
            {s.label}
            {s.note && <span className="block text-[11px]">{s.note}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}
