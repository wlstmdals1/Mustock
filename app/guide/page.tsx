import type { Metadata } from "next";
import Link from "next/link";
import { TERMS } from "@/app/lib/terms";
import { LEVEL_REWARD, LEVELS, MAX_LEVEL, MISSION_REWARD, titleOf, XP } from "@/app/lib/game";
import { CARD_NAME, COLLECTION_TITLES } from "@/app/lib/cards";
import { compactWon, groupDigits } from "@/app/lib/format";
import { TitleChip } from "@/app/components/LevelBadge";

// 내 계좌 레벨 카드(LevelBadge.tsx SOURCES)와 같은 이름·순서
const XP_ROWS = [
  { label: "거래 체결 한 번", xp: XP.trade, note: `하루 ${XP.tradeDailyCap}까지` },
  { label: "출석", xp: XP.checkin },
  { label: "흥행 예측 적중", xp: XP.win },
  { label: "업적 달성 (배지)", xp: XP.badge },
  { label: "포스터 카드 세트 완성", xp: XP.set },
  { label: "오늘의 미션 다 하기", xp: XP.mission },
];
const MISSIONS = ["오늘 출석하기", "작품 1편에 투자하기", "내일 1위 예측하기"];
const CARD_ROWS = [
  { kind: "normal", how: "그 작품에 처음 투자하면" },
  { kind: "premiere", how: "개봉·개막 첫날 투자하거나 사전 예매로 배정받으면" },
  { kind: "curtain", how: "공연 종료(영화는 상영 종료)나 최종 막까지 갖고 있으면" },
  { kind: "gold", how: "갖고 있는 동안 그 작품이 실제 순위 1위에 오르면" },
] as const;
// 레벨 칭호 구간 (titleOf 와 같은 경계)과 그 칭호가 되는 누적 경험치
const LEVEL_TITLES = [[1, 2], [3, 4], [5, 6], [7, MAX_LEVEL]].map(([lo, hi]) => ({
  title: titleOf(lo),
  range: `Lv.${lo}~${hi}`,
  from: LEVELS[lo - 1],
}));
const CHIP = "inline-flex min-h-11 items-center rounded-full border border-foreground/10 px-4 text-muted hover:bg-foreground/[0.04] hover:text-foreground";

export const metadata: Metadata = {
  title: "이용 안내 · 뮤즈증권",
  alternates: { canonical: "/guide" },
};

export default function GuidePage() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
      <h1 className="text-2xl font-bold tracking-tight">이용 안내</h1>
      <nav aria-label="이 페이지 차례" className="mt-3 flex flex-wrap gap-2 text-sm">
        <a href="#game" className={CHIP}>
          레벨 · 미션 · 포스터 카드
        </a>
        <a href="#terms" className={CHIP}>
          용어 사전
        </a>
      </nav>

      <h2 id="game" className="mt-8 scroll-mt-24 text-xl font-bold tracking-tight">
        레벨 · 미션 · 포스터 카드
      </h2>
      <p className="mt-1 text-sm text-muted">
        투자 말고도 하는 일마다 경험치와 카드가 쌓여요. 카드와 칭호는 한 일로 받는 거라 투자금은 쓰지 않아요.
      </p>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <section className="flex flex-col rounded-xl border border-foreground/10 px-4 py-3">
          <h3 className="font-semibold">오늘의 미션</h3>
          <ol className="mt-1.5 flex flex-col gap-1 text-sm">
            {MISSIONS.map((m, i) => (
              <li key={m} className="flex gap-2">
                <span aria-hidden className="w-4 shrink-0 text-right font-semibold tabular-nums text-muted">
                  {i + 1}
                </span>
                <span>
                  {m}
                  {i === 2 && <span className="block text-xs text-muted">예측 문제가 열리기 전에는 ‘작품 소식 1개 읽기’</span>}
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-auto pt-2 text-sm text-muted">
            셋을 다 하면 {compactWon(MISSION_REWARD)} 원과 경험치 +{XP.mission}. 매일 자정에 새로 시작해요.
          </p>
        </section>

        <section className="rounded-xl border border-foreground/10 px-4 py-3">
          <h3 className="font-semibold">관객 레벨</h3>
          <ul className="mt-1.5 flex flex-col gap-1 text-sm">
            {XP_ROWS.map((r) => (
              <li key={r.label} className="flex justify-between gap-3">
                <span className="text-muted">
                  {r.label}
                  {r.note && <span className="ml-1 text-xs">({r.note})</span>}
                </span>
                <span className="shrink-0 font-semibold tabular-nums">+{r.xp}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-sm text-muted">
            레벨이 오를 때마다 {compactWon(LEVEL_REWARD)} 원을 받아요. Lv.{MAX_LEVEL}({groupDigits(LEVELS[MAX_LEVEL - 1])} 경험치)까지 있어요.
          </p>
        </section>

        <section className="rounded-xl border border-foreground/10 px-4 py-3 sm:col-span-2">
          <h3 className="font-semibold">포스터 카드</h3>
          <dl className="mt-1.5 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
            {CARD_ROWS.map((r) => (
              <div key={r.kind} className="contents">
                <dt className="font-semibold">{CARD_NAME[r.kind]}</dt>
                <dd className="mb-1 text-muted sm:mb-0">{r.how}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-2 text-sm text-muted">
            한 작품에서 {CARD_NAME.normal} + {CARD_NAME.curtain}을 모으면 세트 완성이에요. 경험치 +{XP.set}과 ‘○○ 마니아’ 배지를 받아요. 넷 다
            모으면 특별 세트예요. 같은 카드는 한 장만 받아요.
          </p>
        </section>

        <section className="rounded-xl border border-foreground/10 px-4 py-3 sm:col-span-2">
          <h3 className="font-semibold">칭호</h3>
          <div className="mt-2 grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <p className="text-xs text-muted">레벨 칭호</p>
              <ul className="mt-1 flex flex-col gap-1">
                {LEVEL_TITLES.map((t) => (
                  <li key={t.title} className="flex items-center gap-2">
                    <TitleChip title={t.title} className="" />
                    <span className="tabular-nums text-muted">
                      {t.range} · {t.from ? `경험치 ${groupDigits(t.from)}부터` : "처음부터"}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="text-xs text-muted">수집 칭호</p>
              <ul className="mt-1 flex flex-col gap-1">
                {COLLECTION_TITLES.map((t) => (
                  <li key={t.title} className="flex items-center gap-2">
                    <TitleChip title={t.title} className="" />
                    <span className="text-muted">{t.need}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <p className="mt-3 text-sm text-muted">
            받은 칭호 중 하나를 골라 대표 칭호로 두면 랭킹·피드·관객 토론에서 이름 옆에 보여요.{" "}
            <Link href="/portfolio/collection" className="underline underline-offset-2 hover:text-foreground">
              {TERMS.portfolio.label} › 수집
            </Link>
            에서 골라요.
          </p>
        </section>
      </div>

      <h2 id="terms" className="mt-12 scroll-mt-24 text-xl font-bold tracking-tight">
        용어 사전
      </h2>
      <p className="mt-1 text-sm text-muted">
        뮤즈증권은 어려운 주식 용어 대신 익숙한 공연·영화 용어를 써요. 화면에서
        점선 밑줄이 있는 단어를 누르거나 마우스를 올리면 언제든 다시 볼 수 있어요.
      </p>

      {/* 폰: 용어마다 카드 한 장 (세 칸 표는 뜻이 4~6줄로 꺾여 읽기 힘들다) */}
      <ul className="mt-6 flex flex-col gap-2 sm:hidden">
        {Object.entries(TERMS).map(([k, t]) => (
          <li key={k} className="rounded-xl border border-foreground/10 px-4 py-3">
            <p className="font-semibold">
              {t.label}
              <span className="ml-2 text-sm font-normal text-muted">주식 용어 {t.stock}</span>
            </p>
            <p className="mt-1 text-sm text-muted">{t.desc}</p>
          </li>
        ))}
      </ul>
      <div className="mt-6 hidden overflow-x-auto rounded-xl border border-foreground/10 sm:block">
        <table className="w-full text-sm">
          <thead className="border-b border-foreground/10 bg-foreground/[0.02] text-muted">
            <tr>
              <th className="whitespace-nowrap px-4 py-2.5 text-left font-medium">
                뮤즈증권 용어
              </th>
              <th className="whitespace-nowrap px-4 py-2.5 text-left font-medium">
                주식 용어
              </th>
              <th className="px-4 py-2.5 text-left font-medium">뜻</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(TERMS).map(([k, t]) => (
              <tr key={k} className="border-b border-foreground/5 last:border-0">
                <td className="whitespace-nowrap px-4 py-3 font-semibold">{t.label}</td>
                <td className="whitespace-nowrap px-4 py-3 text-muted">{t.stock}</td>
                <td className="px-4 py-3 text-muted">{t.desc}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
