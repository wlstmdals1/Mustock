"use client";

// 메인 대시보드 (토스증권 PC 홈 레이아웃 차용)
// 상단 마켓 지표 · 작품 순위 테이블 (관심 작품·내 투자는 오른쪽 사이드 탭에서)
// 실제로 거래되는 작품과 실시간 시세(useMarket)를 그대로 보여준다.

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Line, LineChart, YAxis } from "recharts";
import { ChevronRight, Flame, Heart } from "lucide-react";
import { type Listing } from "@/app/lib/data";
import { useMarket, type Live } from "@/app/lib/market";
import { useWatchlist } from "@/app/lib/lists";
import { changeRate, statusLabel } from "@/app/lib/explore";
import { groupDigits } from "@/app/lib/format";
import { DOWN, UP } from "./ValueChart";
import { PosterThumb } from "./PosterThumb";
import { HomeStories } from "./HomeStories";

// 홈 순위표는 앞부분만 (전체는 작품 둘러보기에서 필터와 함께)
const HOME_ROWS = 10;
// 작품 목록을 이만큼 기다려도 안 오면 뼈대 대신 예시 작품
const WAIT_MS = 6000;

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

const TABS = ["전체", "국내 영화", "해외 영화", "뮤지컬", "연극"] as const;
type Tab = (typeof TABS)[number];

const TAB_MATCH: Record<Tab, (l: Listing) => boolean> = {
  전체: () => true,
  "국내 영화": (l) => l.category === "영화" && l.info.origin === "국내",
  "해외 영화": (l) => l.category === "영화" && l.info.origin === "해외",
  뮤지컬: (l) => l.category === "뮤지컬",
  연극: (l) => l.category === "연극",
};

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
  const { listings, lives, listingsLoaded } = useMarket();
  const [tab, setTab] = useState<Tab>("전체");
  const [sort, setSort] = useState<SortKey>("volume");

  const tradable = useMemo(() => listings.filter((l) => lives[l.id]), [listings, lives]);

  // 관심 작품: 직접 ♡ 누른 작품 (브라우저에 기억, 사이드 탭과 공유)
  const [watch, setWatch] = useWatchlist();

  function toggleWatch(id: string) {
    setWatch(watch.includes(id) ? watch.filter((x) => x !== id) : [...watch, id]);
  }

  const rows = useMemo(() => {
    const list = tradable.filter(TAB_MATCH[tab]);
    return list.sort((a, b) => {
      if (sort === "rise") return changeRate(lives[b.id]) - changeRate(lives[a.id]);
      if (sort === "fall") return changeRate(lives[a.id]) - changeRate(lives[b.id]);
      if (sort === "booking") return (b.info.booking ?? 0) - (a.info.booking ?? 0);
      return lives[b.id].volume - lives[a.id].volume;
    });
  }, [tradable, tab, sort, lives]);

  // 목록이 오래 안 오면(공공 API 가 느리거나 저장해 둔 응답이 없을 때 처음 받기는 수십 초) 빈 화면 대신 예시 작품을 보여 준다
  const [waitedLong, setWaitedLong] = useState(false);
  useEffect(() => {
    if (listingsLoaded) return;
    const t = setTimeout(() => setWaitedLong(true), WAIT_MS);
    return () => clearTimeout(t);
  }, [listingsLoaded]);

  // 실제 작품을 받기 전에는 샘플 작품을 가격처럼 보여 주지 않고 자리만 잡아 둔다 (곧 다른 목록으로 바뀌어 헷갈린다)
  if (!listingsLoaded && !waitedLong) return <DashboardSkeleton />;
  if (tradable.length === 0) return null;

  return (
    // 폭은 본문 기준 (사이드 탭을 펼쳐 좁아지면 지수 카드는 2줄, 표는 가로 스크롤)
    <div className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-8">
      {!listingsLoaded && (
        <p role="status" className="mb-6 rounded-xl bg-foreground/[0.04] px-4 py-3 text-sm text-muted">
          실시간 작품 목록을 불러오는 중이에요. 그동안 예시 작품을 보여 드려요.
        </p>
      )}
      {/* 오늘 이야기: 막 오른 · 곧 막 내리는 · 상장 예정 작품 */}
      <HomeStories tradable={tradable} lives={lives} />

      {/* 상단 마켓 지표 */}
      <section className="mt-8 grid grid-cols-2 gap-3 @page-xl:grid-cols-4">
        {INDICES.map((def) => (
          <IndexCard
            key={def.name}
            name={def.name}
            members={tradable.filter(def.match)}
            lives={lives}
          />
        ))}
      </section>

      <div className="mt-6">
        {/* 작품 리스트 */}
        {/* 폰(본문 768px 미만): 작품명 옆에 현재가·등락률만 (토스처럼 등락률은 현재가 아래), 나머지 열은 숨긴다 */}
        <section className="rounded-2xl border border-foreground/10 p-4 @3xl:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="flex shrink-0 items-center gap-2 text-lg font-bold @3xl:text-xl">
              <Flame className="h-5 w-5 text-red-500" />
              실시간 작품 순위
            </h2>
            <Link
              href="/explore"
              className="flex min-h-10 items-center gap-0.5 text-sm text-muted hover:text-foreground"
            >
              <span className="hidden @3xl:inline">테마·필터로&nbsp;</span>더 찾아보기
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 @3xl:mt-5">
            <div className="-mx-4 flex gap-1 overflow-x-auto px-4 [scrollbar-width:none] @3xl:mx-0 @3xl:px-0">
              {TABS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={`shrink-0 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold transition-colors @3xl:px-3.5 @3xl:text-[15px] ${
                    tab === t
                      ? "bg-foreground/[0.08] text-foreground"
                      : "text-muted hover:text-foreground"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
            <div className="flex gap-1 text-sm">
              {SORTS.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => setSort(s.key)}
                  className={`min-h-9 whitespace-nowrap px-1.5 ${
                    sort === s.key
                      ? "font-semibold text-foreground"
                      : "text-muted hover:text-foreground"
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-2 overflow-x-auto [scrollbar-width:thin] @3xl:mt-4">
            <table className="w-full text-[15px] @3xl:min-w-[860px]">
              <thead>
                <tr className="border-b border-foreground/10 text-xs text-muted">
                  <th className="w-9 py-3 text-left font-medium @3xl:w-10" />
                  <th className="w-8 py-3 pr-3 text-right font-medium @3xl:w-12">
                    {/* 폰에서는 칸이 좁아 "순위작품명"으로 붙어 보인다 */}
                    <span className="hidden @3xl:inline">순위</span>
                  </th>
                  {/* 작품명·숫자 열은 폭을 정해 두고 남는 폭은 마지막 장르 열이 가져간다 (작품명과 현재가가 멀어지지 않게) */}
                  <th className="py-3 text-left font-medium @3xl:w-[280px]">작품명</th>
                  <ColHead main="현재가" sub="티켓파워 가치" />
                  <ColHead main="등락률" wide />
                  <ColHead main="예매율" sub="거래대금" wide />
                  <ColHead main="누적매출" sub="시가총액" wide />
                  <th className="hidden whitespace-nowrap py-3 pl-6 text-left font-medium @3xl:table-cell">
                    장르<span className="ml-1 text-xs opacity-70">산업</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, HOME_ROWS).map((l, i) => {
                  const live = lives[l.id];
                  const rate = changeRate(live);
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
                          aria-label={watched ? "관심 작품 해제" : "관심 작품 추가"}
                          className="-m-1 flex h-9 w-9 items-center justify-center rounded-full hover:bg-foreground/10"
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
                          className="group/title flex w-fit max-w-full items-center gap-3 @3xl:max-w-[300px]"
                        >
                          <PosterThumb l={l} />
                          <div className="min-w-0">
                            <div className="truncate font-semibold group-hover/title:underline">{l.title}</div>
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
                        <div className={`text-xs font-medium @3xl:hidden ${toneClass(rate)}`}>{pctText(rate)}</div>
                      </td>
                      <td className={`hidden py-3 text-right font-medium tabular-nums @3xl:table-cell ${toneClass(rate)}`}>
                        {pctText(rate)}
                      </td>
                      <td className="hidden py-3 text-right tabular-nums @3xl:table-cell">
                        {l.info.booking !== undefined ? `${l.info.booking.toFixed(1)}%` : "-"}
                      </td>
                      <td className="hidden py-3 text-right tabular-nums @3xl:table-cell">{revenueText(revenueOf(l))}</td>
                      {/* 한글은 글자마다 줄이 바뀔 수 있어서, 표가 좁아지면 이 칸이 한 글자 폭까지 줄어 세로로 쌓였다 */}
                      <td className="hidden whitespace-nowrap rounded-r-xl py-3 pl-6 text-sm text-muted @3xl:table-cell">
                        {l.info.genres.slice(0, 2).join("·") || "-"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {rows.length > HOME_ROWS && (
            <Link
              href="/explore"
              className="mt-3 flex min-h-11 items-center justify-center gap-1 rounded-xl bg-foreground/[0.04] text-sm font-medium hover:bg-foreground/[0.07]"
            >
              전체 {tradable.length.toLocaleString("ko-KR")}편 보기
              <ChevronRight className="h-4 w-4" />
            </Link>
          )}
        </section>

      </div>
    </div>
  );
}

// wide: 폰에서는 숨기는 열
function ColHead({ main, sub, wide = false }: { main: string; sub?: string; wide?: boolean }) {
  return (
    <th className={`whitespace-nowrap py-3 text-right font-medium @3xl:w-32 ${wide ? "hidden @3xl:table-cell" : ""}`}>
      {main}
      {sub && <span className="ml-1 text-xs opacity-70">{sub}</span>}
    </th>
  );
}

// 이야기 줄 + 지수 카드 4개 + 순위표 몇 줄 크기의 빈 자리 (받은 뒤에 화면이 덜 밀리게 실제 배치와 같은 틀)
function DashboardSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-8" aria-busy>
      <span className="sr-only">작품 시세를 불러오는 중이에요</span>
      <div aria-hidden className="animate-pulse motion-reduce:animate-none">
        <div className="h-6 w-36 rounded bg-foreground/[0.08]" />
        <div className="mt-3 flex gap-3 overflow-hidden">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <div key={i} className="h-[230px] w-28 shrink-0 rounded-lg bg-foreground/[0.06] @3xl:h-[278px] @3xl:w-36" />
          ))}
        </div>
        <div className="mt-8 grid grid-cols-2 gap-3 @page-xl:grid-cols-4">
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
    <div className="flex items-end justify-between rounded-2xl bg-foreground/[0.04] px-5 py-4">
      <div>
        <div className="text-sm text-muted">{name}</div>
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
        <LineChart width={96} height={40} data={series.map((v) => ({ v }))}>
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
      )}
    </div>
  );
}
