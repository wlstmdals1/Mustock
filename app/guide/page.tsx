import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, CalendarDays, ChartNoAxesColumn, Library, Lock, NotebookPen, Repeat } from "lucide-react";
import { TERMS } from "@/app/lib/terms";
import { LEVEL_REWARD, LEVELS, MAX_LEVEL, MISSION_REWARD, titleOf, XP } from "@/app/lib/game";
import { CARD_HOW, CARD_KINDS, CARD_NAME, COLLECTION_TITLES } from "@/app/lib/cards";
import { compactWon, groupDigits } from "@/app/lib/format";
import { WREATH, WREATH_DAYS, WREATH_TIERS } from "@/app/lib/wreath-core";
import { TitleChip } from "@/app/components/LevelBadge";
import { CardSwatch, Rarity } from "@/app/components/PosterCard";
import { ScrollTopButton } from "@/app/components/ScrollTopButton";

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
// 레벨 칭호 구간 (titleOf 와 같은 경계)과 그 칭호가 되는 누적 경험치
const LEVEL_TITLES = [[1, 2], [3, 4], [5, 6], [7, MAX_LEVEL]].map(([lo, hi]) => ({
  title: titleOf(lo),
  range: `Lv.${lo}~${hi}`,
  from: LEVELS[lo - 1],
}));
const CHIP = "inline-flex min-h-11 items-center rounded-full border border-foreground/10 px-4 text-muted hover:bg-foreground/[0.04] hover:text-foreground";

export const metadata: Metadata = {
  title: "이용 안내 | 뮤즈닷컴",
  description: "뮤즈증권 레벨·미션·포스터 카드와 용어 사전, 뮤즈다이어리 관람 기록·n회차·작품별·연말 결산 사용법",
  alternates: { canonical: "/guide" },
};

// 서비스 이름 표시 (섹션 제목 앞)
function Service({ name }: { name: "뮤즈증권" | "뮤즈다이어리" }) {
  return <span className="mr-2 inline-block rounded bg-foreground/[0.07] px-1.5 py-0.5 align-[3px] text-xs font-semibold text-muted">{name}</span>;
}

// 뮤즈다이어리 화면 (이름·순서는 다이어리 메뉴 DIARY_NAV 와 같게)
const DIARY_SCREENS = [
  {
    href: "/diary",
    name: "내 일지",
    Icon: NotebookPen,
    desc: "한 해 요약(관람 횟수·분야별·작품 수·티켓값·가장 많이 본 작품)과 그해 기록을 달마다 모아 봐요. 시즌 도전(이번 계절 3편·두 분야·같은 작품 2번, 올해 12편·세 분야·공연장 5곳)을 채우면 금빛 도장이 찍혀요. 검색창으로 모든 해의 기록을 작품·배우·공연장으로 찾아요. 맨 아래 ‘기록 가져오기’로 메모장·엑셀에 적어 둔 기록을 한꺼번에 옮겨 오고, ‘기록 내보내기’로 모든 기록을 엑셀용 CSV 파일로 내려받아요.",
  },
  { href: "/diary/calendar", name: "달력", Icon: CalendarDays, desc: "본 날마다 금빛 펀치와 작품 제목이 찍히고, 이달 본 작품을 티켓으로 넘겨 봐요. 빈 날을 누르면 그 날짜로 바로 기록해요." },
  {
    href: "/diary/works",
    name: "작품별",
    Icon: Library,
    desc: "작품마다 몇 번 봤는지, 본 배우와 그 배우로 본 횟수(×n)를 보여 줘요. 카드를 펼치면 캐스트 조합과 이 작품 또 기록하기가 있어요.",
  },
  { href: "/diary/book", name: "티켓북", Icon: BookOpen, desc: "모은 티켓을 처음 본 공연부터 앨범처럼 한 장씩 넘겨 봐요. 양옆 버튼·← → 키·옆으로 밀기로 넘기고, 해를 누르면 그해 첫 장으로 가요." },
  {
    href: "/diary/recap",
    name: "연말 결산",
    Icon: ChartNoAxesColumn,
    desc: "한 해 동안 가장 많이 본 작품·많이 만난 배우·자주 간 곳·바빴던 달을 돌아보고, 스토리 크기 그림으로 저장·공유해요. 1~2월에는 지난해부터 보여 줘요.",
  },
];

export default function GuidePage() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
      <h1 className="text-2xl font-bold tracking-tight">이용 안내</h1>
      <p className="mt-1 text-[15px] text-muted">
        뮤즈닷컴에는 영화·뮤지컬·연극 모의투자 <strong className="font-semibold text-foreground">뮤즈증권</strong>과 관람 일지{" "}
        <strong className="font-semibold text-foreground">뮤즈다이어리</strong>가 있어요. 같은 계정으로 둘 다 쓸 수 있어요.
      </p>
      <nav aria-label="이 페이지 차례" className="mt-3 flex flex-wrap gap-2 text-sm">
        <a href="#game" className={CHIP}>
          뮤즈증권 · 레벨 · 미션 · 포스터 카드
        </a>
        <a href="#terms" className={CHIP}>
          뮤즈증권 · 용어 사전
        </a>
        <a href="#diary" className={CHIP}>
          뮤즈다이어리 사용법
        </a>
      </nav>

      <h2 id="game" className="mt-8 scroll-mt-24 text-xl font-bold tracking-tight">
        <Service name="뮤즈증권" />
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
            {CARD_KINDS.map((k) => (
              <div key={k} className="contents">
                <dt className="flex items-center gap-1.5 font-semibold">
                  <CardSwatch kind={k} />
                  {CARD_NAME[k]}
                  <Rarity kind={k} />
                </dt>
                <dd className="mb-1 text-muted sm:mb-0">{CARD_HOW[k]}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-2 text-sm text-muted">
            한 작품에서 {CARD_NAME.normal} + {CARD_NAME.curtain}을 모으면 세트 완성이에요. 경험치 +{XP.set}과 ‘○○ 팬’ 배지를 받아요. 넷 다
            모으면 특별 세트예요. 별은 희귀도예요(많을수록 받기 어려워요). 같은 카드는 한 장만 받아요.
          </p>
        </section>

        <section className="rounded-xl border border-foreground/10 px-4 py-3 sm:col-span-2">
          <h3 className="font-semibold">응원 화환</h3>
          <p className="mt-1 text-sm text-muted">
            투자로 번 돈으로 좋아하는 작품에 화환을 보낼 수 있어요({WREATH_TIERS.map((t) => `${WREATH[t].name} ${compactWon(WREATH[t].price)} 원`).join(" · ")}).
            리본 문구는 직접 써요. 화환은 작품 화면 응원 화환 탭에 {WREATH_DAYS}일 동안 놓이고, 많이 받은 작품은 증권 홈의 ‘응원 화환 순위’에 올라요.
            쓴 돈은 번 돈으로 쳐서 수익률은 깎이지 않아요. 이번 주 화환을 많이 받은 작품은 ‘화환 순위’에서 볼 수 있어요. 화환은 Google 계정으로 로그인한 회원만 보낼 수 있어요(게스트는 Google로 로그인하면 기록이
            그대로 이어져요).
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
            받은 칭호 중 하나를 골라 대표 칭호로 둘 수 있어요.{" "}
            <Link href="/portfolio/collection" className="underline underline-offset-2 hover:text-foreground">
              {TERMS.portfolio.label} › 수집
            </Link>
            에서 골라요.
          </p>
        </section>
      </div>

      <h2 id="terms" className="mt-12 scroll-mt-24 text-xl font-bold tracking-tight">
        <Service name="뮤즈증권" />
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

      <h2 id="diary" className="mt-12 scroll-mt-24 text-xl font-bold tracking-tight">
        <Service name="뮤즈다이어리" />
        사용법
      </h2>
      <p className="mt-1 text-sm text-muted">본 영화·뮤지컬·연극을 기록하고 모아 보는 관람 일지예요. 투자와 상관없이 따로 쓸 수 있어요.</p>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <section className="rounded-xl border border-foreground/10 px-4 py-3 sm:col-span-2">
          <h3 className="flex items-center gap-1.5 font-semibold">
            <NotebookPen className="h-4 w-4 text-muted" aria-hidden />
            기록하기
          </h3>
          <ol className="mt-1.5 flex list-decimal flex-col gap-1 pl-5 text-sm">
            <li>
              <span className="font-medium">작품 이름·분야 입력</span>
              <span className="text-muted">
                {" "}
                — 뮤지컬·연극·영화 중 분야를 고르고 작품 이름을 직접 적어요. 뮤즈증권 작품 화면의 ‘일지에 기록’으로 오면 이름·분야가
                채워지고 그 작품의 출연진 목록을 받아 와요(그날 본 배우를 누르기만 하면 돼요). 자정을 넘겨 새벽 3시 전에 기록하면 본 날짜가 어제로 잡혀요.
              </span>
            </li>
            <li>
              <span className="font-medium">본 날짜</span>
              <span className="text-muted"> — 꼭 필요한 건 작품과 날짜뿐이에요. 오늘이나 그 전 날짜만 고를 수 있어요.</span>
            </li>
            <li>
              <span className="font-medium">나머지는 선택</span>
              <span className="text-muted">
                {" "}
                — 별점(같은 별을 다시 누르면 반 개)은 바로, ‘더 남기기’를 펼치면 공연 시각, 그날 본 캐스트(배우 이름을 적어 추가), 공연장·좌석, 티켓값, 한 줄 메모, 감정 태그(3개까지), 내 사진, 점 색.
              </span>
            </li>
          </ol>
          <p className="mt-2 text-sm text-muted">
            다이어리 화면 오른쪽 위 ‘기록하기’나, 폰에서는 하단 가운데 ‘기록’을 눌러요. 남긴 기록은 눌러서 고치거나 지울 수 있어요.
          </p>
        </section>

        <section className="rounded-xl border border-foreground/10 px-4 py-3">
          <h3 className="flex items-center gap-1.5 font-semibold">
            <Repeat className="h-4 w-4 text-muted" aria-hidden />
            n회차 자동 계산
          </h3>
          <p className="mt-1.5 text-sm text-muted">
            같은 작품을 다시 보면 본 날짜 순서대로 ‘2회차’, ‘3회차’를 붙여요. 분야와 제목이 같으면(띄어쓰기는 무시) 시즌·지역 공연이 달라도 한
            작품으로 세요. 같은 날 두 번 보면 공연 시각 순서예요.
          </p>
        </section>

        <section className="rounded-xl border border-foreground/10 px-4 py-3">
          <h3 className="flex items-center gap-1.5 font-semibold">
            <Lock className="h-4 w-4 text-muted" aria-hidden />
            나만 보는 일지
          </h3>
          <p className="mt-1.5 text-sm text-muted">
            관람 기록은 나만 볼 수 있고 운영자도 볼 수 없어요. 간편 비밀번호를 설정하면 일지를 열 때도 확인해요. 게스트로 쓰다가 Google 계정을
            연결하면 그대로 이어지고, 계정을 지우면 일지도 함께 지워져요.
          </p>
        </section>

        <section className="rounded-xl border border-foreground/10 px-4 py-3 sm:col-span-2">
          <h3 className="font-semibold">화면</h3>
          <ul className="mt-2 flex flex-col gap-2.5 text-sm">
            {DIARY_SCREENS.map(({ href, name, Icon, desc }) => (
              <li key={href} className="flex gap-2.5">
                <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden />
                <span>
                  <Link href={href} className="font-medium underline-offset-2 hover:underline">
                    {name}
                  </Link>
                  <span className="text-muted"> — {desc}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-xl border border-foreground/10 px-4 py-3 sm:col-span-2">
          <h3 className="font-semibold">회전문 관객을 위한 기능</h3>
          <dl className="mt-1.5 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
            <dt className="font-medium">캐스트 조합</dt>
            <dd className="mb-1 text-muted sm:mb-0">같은 배우들로 몇 번 봤는지 (예: A × B · 3번). 두 번 이상 본 작품에 나와요.</dd>
            <dt className="font-medium">아직 못 본 캐스트</dt>
            <dd className="mb-1 text-muted sm:mb-0">
              작품 코드가 있는 기록(뮤즈증권 ‘일지에 기록’으로 남긴 기록, 예전에 작품 찾기로 남긴 기록, 그 작품을 ‘또 기록하기’로 이어 남긴 기록)에만 나와요. KOPIS 출연진 중 내 기록에 없는 배우와 ‘n명 중 n명 봤어요’. 회차마다 바뀌는 캐스팅표가 아니라 공연 전체 출연진 기준이에요.
            </dd>
            <dt className="font-medium">또 기록하기</dt>
            <dd className="text-muted">작품별 카드에서 누르면 이름·분야를 다시 적지 않고 그 작품으로 다음 회차를 바로 기록해요.</dd>
          </dl>
        </section>
      </div>

      <ScrollTopButton />
    </main>
  );
}
