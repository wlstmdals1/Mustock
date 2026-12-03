"use client";

// 메인 대시보드 (토스증권 PC 홈 레이아웃 차용)
// 상단 마켓 지표 · 작품 순위 테이블 (관심 작품·내 투자는 오른쪽 사이드 탭에서)
// 실제로 거래되는 작품과 실시간 시세(useMarket)를 그대로 보여준다.

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Line, LineChart, YAxis } from "recharts";
import { ChevronRight, Flame, Heart } from "lucide-react";
import { daysToListing, type Listing } from "@/app/lib/data";
import { useMarket, type Live } from "@/app/lib/market";
import { useWatchlist } from "@/app/lib/lists";
import { useAuth } from "@/app/lib/auth-context";
import { changeRate, statusLabel } from "@/app/lib/explore";
import { groupDigits } from "@/app/lib/format";
import { DOWN, UP } from "./ValueChart";
import { PosterThumb } from "./PosterThumb";
import { Sparkline } from "./Sparkline";
import { ChangeBadge } from "./ChangeBadge";
import { useWreathRanking, WreathIcon, WreathRanking } from "./Wreath";
import { BotHot } from "./BotFlow";
import { StockTutorial } from "./StockTutorial";

// 홈 순위표는 앞부분만 (전체는 작품 둘러보기에서 필터와 함께)
const HOME_ROWS = 10;

// ── 지표 · 탭 · 정렬 정의 ───────────────────────────────

interface IndexDef {
  name: string;
  match: (l: Listing) => boolean;
}

const INDICES: IndexDef[] = [
  { name: "국내 상업영화 지수", match: (l) => l.category === "영화" && l.info.origin === "국내" },
  { name: "글로벌 박스오피스", match: (l) => l.category === "영화" && l.info.origin === "해외" },
  { name: "대학로 연극 지수", match: (l) => l.category === "연극" },
  { name: "뮤지컬 지수", match: (l) => l.category === "뮤지컬" },
];

// '개봉·개막 예정': 아직 거래 전(사전 예매) 작품 — 첫 화면 포스터 줄 대신 여기서 본다 (개봉·개막일 가까운 순)
const TABS = ["전체", "국내 영화", "해외 영화", "뮤지컬", "연극", "개봉·개막 예정"] as const;
type Tab = (typeof TABS)[number];

const TAB_MATCH: Record<Tab, (l: Listing) => boolean> = {
  전체: () => true,
  "국내 영화": (l) => l.category === "영화" && l.info.origin === "국내",
  "해외 영화": (l) => l.category === "영화" && l.info.origin === "해외",
  뮤지컬: (l) => l.category === "뮤지컬",
  연극: (l) => l.category === "연극",
  "개봉·개막 예정": (l) => daysToListing(l) !== undefined,
};
const UPCOMING: Tab = "개봉·개막 예정";

const SORTS = [
  { key: "volume", label: "거래 활발순" },
  { key: "booking", label: "예매율순" },
  { key: "rise", label: "급상승" },
  { key: "fall", label: "급하락" },
] as const;
type SortKey = (typeof SORTS)[number]["key"];

// ── 분야 지수 데이터 ───────────────────────────────────

// 분야 지수: 어제 마감 = 1,000 기준, 소속 작품들의 평균 가치 변화
function indexSeries(members: Listing[], lives: Record<string, Live>, points = 40) {
  const series: number[] = [];
  for (let k = points; k >= 1; k--) {
    let sum = 0;
    for (const l of members) {
      const lv = lives[l.id];
      const h = lv.history;
      sum += h[Math.max(0, h.length - k)] / lv.prevClose;
    }
    series.push((sum / members.length) * 1000);
  }
  return series;
}

// ── 포맷 ───────────────────────────────────────────────

const toneClass = (v: number) =>
  v > 0 ? "text-up" : v < 0 ? "text-down" : "text-muted";

const pctText = (v: number) => `${v > 0 ? "+" : ""}${v.toFixed(2)}%`;

// 누적매출(억 원): 없으면 누적 관객 × 평균 관람료로 추정
function revenueOf(l: Listing): number | undefined {
  if (l.info.revenue !== undefined) return l.info.revenue;
  if (l.info.audience) return Math.round((l.info.audience * 9500) / 1e8);
  return undefined;
}

function revenueText(eok: number | undefined): string {
  if (eok === undefined) return "-";
  if (eok >= 10000) return `${(eok / 10000).toFixed(1)}조 원`;
  return `${groupDigits(eok)}억 원`;
}

// ── 컴포넌트 ───────────────────────────────────────────

export default function MovieDashboard() {
  const router = useRouter();
  const { listings, lives, listingsLoaded, listingsFailed } = useMarket();
  const wreaths = useWreathRanking(); // 포스터 줄의 화환과 화환 순위가 같이 쓴다
  const [tab, setTab] = useState<Tab>("전체");
  const [sort, setSort] = useState<SortKey>("volume");
  const [all, setAll] = useState(false); // 순위표 전체 펼치기 (둘러보기 대신)

  const tradable = useMemo(() => listings.filter((l) => lives[l.id]), [listings, lives]);

  // 관심 작품: 직접 ♡ 누른 작품 (브라우저에 기억, 사이드 탭과 공유)
  const [watch, setWatch] = useWatchlist();

  function toggleWatch(id: string) {
    setWatch(watch.includes(id) ? watch.filter((x) => x !== id) : [...watch, id]);
  }

  // 이번 주 응원 화환을 받은 작품은 고른 정렬과 상관없이 맨 위에 (화환 값 큰 순, 같으면 개수), 그 아래는 고른 정렬대로
  const wreathOf = useMemo(() => new Map(wreaths.map((w) => [w.listingId, w])), [wreaths]);
  const rows = useMemo(() => {
    const list = tradable.filter(TAB_MATCH[tab]);
    return list.sort((a, b) => {
      const wa = wreathOf.get(a.id);
      const wb = wreathOf.get(b.id);
      // 화환 받은 작품이 맨 위: 화환 값 큰 순, 같으면 개수 (위 응원 화환 순위·화환 순위 화면과 같은 기준 — wreath-core rankWreaths)
      const byWreath = (wb?.amount ?? 0) - (wa?.amount ?? 0) || (wb?.count ?? 0) - (wa?.count ?? 0);
      if (byWreath) return byWreath;
      // 개봉·개막 예정은 거래·등락이 없어 정렬 대신 개봉·개막일 가까운 순
      if (tab === UPCOMING) return (daysToListing(a) ?? 0) - (daysToListing(b) ?? 0);
      if (sort === "rise") return changeRate(lives[b.id]) - changeRate(lives[a.id]);
      if (sort === "fall") return changeRate(lives[a.id]) - changeRate(lives[b.id]);
      if (sort === "booking") return (b.info.booking ?? 0) - (a.info.booking ?? 0);
      return lives[b.id].volume - lives[a.id].volume;
    });
  }, [tradable, tab, sort, lives, wreathOf]);

  // 실제 작품을 받기 전(또는 받지 못했을 때)에는 예시 작품을 가격처럼 보여 주지 않고 자리만 잡아 둔다.
  // 그동안 화면은 막(HomeStage)이 덮고 있다가, 받으면 막이 열린다
  // 보이는 줄의 절반 넘게 누적 매출이 없으면(공연이 많을 때 등) 칸째로 뺀다
  const hasRevenue = rows.slice(0, HOME_ROWS).filter((l) => revenueOf(l) !== undefined).length * 2 >= Math.min(rows.length, HOME_ROWS);
  if (!listingsLoaded || listingsFailed) return <DashboardSkeleton />;
  if (tradable.length === 0) return null;

  return (
    // 폭은 본문 기준 (사이드 탭을 펼쳐 좁아지면 지수 카드는 2줄, 표는 가로 스크롤)
    <div className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-8">
      <StartStrip />
      <StockTutorial />
      {/* 실시간 작품 순위가 첫 화면의 주인공: 맨 위에. 본문이 넓으면(1290px~) 오른쪽 칸에 지수·응원 화환·봇 몰린 작품 (빈 오른쪽 자리를 채운다),
          좁으면 순위표 아래로 */}
      <div className="@page-split:grid @page-split:grid-cols-[minmax(0,1fr)_340px] @page-split:items-start @page-split:gap-6">
      <div className="@container min-w-0 max-w-6xl">
        {/* 작품 리스트 — 넓은 화면에서도 6xl 까지만 (더 넓으면 작품명과 숫자 사이가 600px 가까이 비었다) */}
        {/* 폰(본문 768px 미만): 작품명 옆에 현재가·등락률만 (토스처럼 등락률은 현재가 아래), 나머지 열은 숨긴다 */}
        <section className="rounded-2xl border border-foreground/10 p-4 @3xl:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="flex shrink-0 items-center gap-2 text-lg font-bold @3xl:text-xl">
              <Flame className="h-5 w-5 text-red-500" />
              실시간 작품 순위
            </h2>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 @3xl:mt-5">
            <div className="-mx-4 flex gap-1 overflow-x-auto px-4 [scrollbar-width:none] @3xl:mx-0 @3xl:px-0">
              {TABS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={`shrink-0 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold transition-colors pointer-coarse:min-h-11 @3xl:px-3.5 @3xl:text-[15px] ${
                    tab === t
                      ? "bg-foreground/[0.08] text-foreground"
                      : "text-muted hover:text-foreground"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
            {/* 개봉·개막 예정은 거래가 없어 정렬 대신 안내 한 줄 */}
            {tab === UPCOMING ? (
              <p className="text-sm text-muted">개봉·개막일 가까운 순 · 지금은 사전 예매</p>
            ) : (
            <div className="flex gap-1 text-sm">
              {SORTS.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => setSort(s.key)}
                  className={`min-h-9 whitespace-nowrap px-1.5 pointer-coarse:min-h-11 ${
                    sort === s.key
                      ? "font-semibold text-foreground"
                      : "text-muted hover:text-foreground"
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
            )}
          </div>

          <div className="mt-2 overflow-x-auto [scrollbar-width:thin] @3xl:mt-4">
            {/* 순위표 폭은 이 칸 기준: 56rem 보다 좁으면(오른쪽 칸이 있는 1366 등) '누적 매출' 열을 숨겨 가로로 넘치지 않게 */}
            <table className="w-full text-[15px] @3xl:min-w-[740px] @4xl:min-w-[860px]">
              <thead>
                <tr className="border-b border-foreground/10 text-xs text-muted">
                  {/* 하트 칸은 조금 넓게: 바로 옆 순위·포스터(행 전체가 작품 링크)와 붙어 있어 잘못 누르기 쉬웠다 */}
                  <th className="w-11 py-3 text-left font-medium @3xl:w-12" />
                  <th className="w-8 py-3 pr-3 text-right font-medium @3xl:w-12">
                    {/* 폰에서는 칸이 좁아 "순위작품명"으로 붙어 보인다 */}
                    <span className="hidden @3xl:inline">순위</span>
                  </th>
                  <th className="py-3 text-left font-medium">작품명</th>
                  <ColHead main="현재 가치" />
                  <ColHead main="흥행 등락" wide />
                  <ColHead main="예매율" wide />
                  {hasRevenue && <ColHead main="누적 매출" wide xwide />}
                  <th className="hidden whitespace-nowrap py-3 pr-2 text-right font-medium @3xl:table-cell @3xl:w-[14%]">흐름</th>
                </tr>
              </thead>
              <tbody>
                {(all ? rows : rows.slice(0, HOME_ROWS)).map((l, i) => {
                  const live = lives[l.id];
                  const watched = watch.includes(l.id);
                  return (
                    <tr
                      key={l.id}
                      onClick={() => router.push(`/listing/${l.id}`)}
                      className="cursor-pointer transition-colors hover:bg-accent/[0.04]"
                    >
                      <td className="rounded-l-xl py-3 pl-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleWatch(l.id);
                          }}
                          aria-label={`${l.title} ${watched ? "관심 작품 해제" : "관심 작품 추가"}`} // 하트 10개가 같은 이름이면 어느 작품인지 모른다
                          className="hit-44 -m-1 flex h-9 w-9 items-center justify-center rounded-full hover:bg-foreground/10"
                        >
                          <Heart
                            className={`h-4 w-4 ${watched ? "text-red-500" : "text-muted/50"}`}
                            fill={watched ? "currentColor" : "none"}
                          />
                        </button>
                      </td>
                      {/* 오른쪽 정렬 + 고정 간격: 두 자리 순위(10)도 한 자리와 같은 거리에서 포스터가 시작한다 */}
                      <td className="whitespace-nowrap py-3 pr-3 text-right font-semibold tabular-nums text-muted">{i + 1}</td>
                      {/* 폰: max-w-0 + w-full 로 남는 폭만 쓰고 작품명은 말줄임 */}
                      <td className="w-full max-w-0 py-3 @3xl:w-auto @3xl:max-w-none">
                        {/* 행 어디를 눌러도 작품 상세(주문) 화면으로 */}
                        <Link
                          href={`/listing/${l.id}`}
                          onClick={(e) => e.stopPropagation()}
                          // 긴 부제목(출연진)이 작품명 칸을 넓혀 장르 칸을 밀어내지 않게 폭을 묶고 말줄임
                          className="group/title flex w-fit max-w-full items-center gap-3 @3xl:max-w-[360px]"
                        >
                          <PosterThumb l={l} />
                          <div className="min-w-0">
                            <div className="flex min-w-0 items-center gap-1.5">
                              <span className="truncate font-semibold group-hover/title:underline">{l.title}</span>
                              {/* 이번 주 응원 화환 (맨 위로 올라온 까닭) */}
                              {wreathOf.get(l.id) && (
                                <span className="flex shrink-0 items-center gap-0.5 text-xs font-semibold text-muted">
                                  <WreathIcon tier={wreathOf.get(l.id)!.tiers[0] ?? "small"} size={16} />
                                  <span className="tabular-nums">{wreathOf.get(l.id)!.count}</span>
                                  <span className="sr-only">개의 응원 화환</span>
                                </span>
                              )}
                            </div>
                            <div className="truncate text-xs text-muted">
                              {statusLabel(l) && `${statusLabel(l)} · `}
                              {l.info.origin ? `${l.info.origin} ${l.category}` : l.category}
                              {l.info.director && ` · ${l.info.director}`}
                            </div>
                          </div>
                        </Link>
                      </td>
                      <td className="whitespace-nowrap rounded-r-xl py-3 pl-3 text-right font-semibold tabular-nums @3xl:rounded-none @3xl:pl-0">
                        {groupDigits(live.price)}원
                        <div className="text-xs @3xl:hidden">
                          <ChangeBadge current={live.price} base={live.prevClose} />
                        </div>
                      </td>
                      <td className="hidden py-3 text-right @3xl:table-cell">
                        <ChangeBadge current={live.price} base={live.prevClose} />
                      </td>
                      <td className="hidden py-3 text-right tabular-nums @3xl:table-cell">
                        {l.info.booking !== undefined ? `${l.info.booking.toFixed(1)}%` : "-"}
                      </td>
                      {hasRevenue && (
                        <td className="hidden py-3 text-right tabular-nums @4xl:table-cell">{revenueText(revenueOf(l))}</td>
                      )}
                      <td className="hidden rounded-r-xl py-3 pr-2 @3xl:table-cell">
                        <div className="flex justify-end">
                          <Sparkline data={live.history} base={live.prevClose} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {/* 둘러보기 화면을 숨겨서 이 표 안에서 펼쳐 본다 */}
          {rows.length > HOME_ROWS && (
            <button
              type="button"
              onClick={() => setAll((v) => !v)}
              aria-expanded={all}
              className="mt-3 flex min-h-11 w-full items-center justify-center gap-1 rounded-xl bg-foreground/[0.04] text-sm font-medium hover:bg-foreground/[0.07]"
            >
              {all ? "10편만 보기" : `전체 ${rows.length.toLocaleString("ko-KR")}편 보기`}
              <ChevronRight className={`h-4 w-4 transition-transform ${all ? "-rotate-90" : "rotate-90"}`} />
            </button>
          )}
        </section>
      </div>

      <aside aria-label="시장 한눈에" className="@container mt-8 flex min-w-0 flex-col gap-8 @page-split:mt-0">
        {/* 마켓 지표: 오른쪽 칸에서는 2×2, 좁은 화면에서는 본문 폭에 맞춰 2·4칸 */}
        <section aria-label="시장 지수" className="grid max-w-6xl grid-cols-2 gap-3 @2xl:grid-cols-4">
          {/* 소속 작품이 없는 지수(예: 영화 순위를 못 받은 날)는 '-' 카드 대신 뺀다 */}
          {INDICES.map((def) => ({ def, members: tradable.filter(def.match) }))
            .filter((x) => x.members.length > 0)
            .map(({ def, members }) => (
              <IndexCard key={def.name} name={def.name} members={members} lives={lives} />
            ))}
        </section>
        {/* 이번 주 응원 화환 순위 (화환이 없으면 숨김) */}
        <WreathRanking ranking={wreaths} listings={tradable} lives={lives} />
        {/* 지금 봇이 몰린 작품 (모의 시장의 봇 거래 — 가치에는 영향 없음, bots.ts) */}
        <BotHot listings={tradable} lives={lives} />
      </aside>
      </div>
    </div>
  );
}

// wide: 폰에서는 숨기는 열. 넓은 화면에서는 숫자 칸을 비율(14%)로 나눠 작품명 뒤에 큰 빈칸이 생기지 않게
// xwide: 순위표 칸이 넉넉할 때(56rem~)만 보이는 열 (누적 매출)
function ColHead({ main, wide = false, xwide = false }: { main: string; wide?: boolean; xwide?: boolean }) {
  return (
    <th className={`whitespace-nowrap py-3 text-right font-medium @3xl:w-[14%] ${xwide ? "hidden @4xl:table-cell" : wide ? "hidden @3xl:table-cell" : ""}`}>
      {main}
    </th>
  );
}

// 이야기 줄 + 지수 카드 4개 + 순위표 몇 줄 크기의 빈 자리 (받은 뒤에 화면이 덜 밀리게 실제 배치와 같은 틀)
function DashboardSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-8" aria-busy>
      <span className="sr-only">작품 가치를 불러오는 중이에요</span>
      <div aria-hidden className="animate-pulse motion-reduce:animate-none">
        <div className="h-6 w-36 rounded bg-foreground/[0.08]" />
        <div className="mt-3 flex gap-3 overflow-hidden">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <div key={i} className="h-[230px] w-28 shrink-0 rounded-lg bg-foreground/[0.06] @3xl:h-[278px] @3xl:w-36" />
          ))}
        </div>
        <div className="mt-8 grid max-w-6xl grid-cols-2 gap-3 @page-xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-[88px] rounded-2xl bg-foreground/[0.04]" />
          ))}
        </div>
        <div className="mt-6 flex flex-col gap-4 rounded-2xl border border-foreground/10 p-4 @3xl:p-6">
          <div className="h-6 w-40 rounded bg-foreground/[0.08]" />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="flex items-center gap-3">
              <div className="h-12 w-9 shrink-0 rounded-md bg-foreground/[0.06]" />
              <div className="h-4 flex-1 rounded bg-foreground/[0.06]" />
              <div className="h-4 w-20 rounded bg-foreground/[0.06]" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function IndexCard({
  name,
  members,
  lives,
}: {
  name: string;
  members: Listing[];
  lives: Record<string, Live>;
}) {
  const series = members.length ? indexSeries(members, lives) : [];
  const value = series[series.length - 1];
  const change = value !== undefined ? (value / 1000 - 1) * 100 : 0;
  const color = change >= 0 ? UP : DOWN;
  return (
    // 카드가 좁으면(폰 두 칸) 작은 차트를 빼고 숫자만 — 96px 차트가 눌려 숫자와 겹쳤다
    <div className="@container flex items-end justify-between gap-2 rounded-2xl bg-foreground/[0.04] px-4 py-4 @min-[200px]:px-5">
      <div className="min-w-0">
        <div className="text-sm text-muted">{name}</div>
        {/* 숫자만으로는 뜻을 몰라서: 기준점 */}
        <div className="text-xs text-muted/80">어제 마감 = 1,000</div>
        <div className="mt-1 flex items-baseline gap-2">
          <span className="text-lg font-bold tabular-nums">
            {value !== undefined
              ? value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
              : "-"}
          </span>
          {value !== undefined && (
            <span className={`text-sm font-medium tabular-nums ${toneClass(change)}`}>
              {pctText(change)}
            </span>
          )}
        </div>
      </div>
      {series.length > 0 && (
        <div aria-hidden className="hidden shrink-0 @min-[200px]:block">
        <LineChart width={96} height={40} data={series.map((v) => ({ v }))} accessibilityLayer={false}>
          <YAxis hide domain={["dataMin", "dataMax"]} />
          <Line
            type="monotone"
            dataKey="v"
            stroke={color}
            strokeWidth={1.75}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
        </div>
      )}
    </div>
  );
}

// 로그인 전 홈 맨 위의 얇은 띠: 소개(막)를 지나 메인에 온 사람에게도 무엇을 하는 곳인지와 시작하기가 계속 보이게
function StartStrip() {
  const { user, ready } = useAuth();
  if (!ready || user) return null;
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl bg-foreground/[0.04] px-4 py-2">
      <p className="text-sm">
        <span className="font-semibold">가상 투자금 1,000만 원으로 시작해 보세요.</span>{" "}
        <span className="text-muted">진짜 돈은 들지 않아요.</span>
      </p>
      <Link href="/login?next=/" className="hit-44 shrink-0 rounded-full bg-accent px-4 py-1.5 text-sm font-semibold text-background hover:opacity-90">
        시작하기
      </Link>
    </div>
  );
}
