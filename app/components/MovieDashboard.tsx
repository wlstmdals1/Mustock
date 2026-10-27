"use client";

// 메인 대시보드 (토스증권 PC 홈 레이아웃 차용)
// 상단 마켓 지표 · 작품 순위 테이블 (관심 작품·내 투자는 오른쪽 사이드 탭에서)
// 실제로 거래되는 작품과 실시간 시세(useMarket)를 그대로 보여준다.

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Line, LineChart, YAxis } from "recharts";
import { ChevronRight, Flame, Heart } from "lucide-react";
import { CATEGORY_COLOR, type Listing } from "@/app/lib/data";
import { useMarket, type Live } from "@/app/lib/market";
import { resolveWatch, useWatchlist } from "@/app/lib/lists";
import { changeRate } from "@/app/lib/explore";
import { groupDigits } from "@/app/lib/format";
import { DOWN, UP } from "./ValueChart";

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

const TABS = ["전체", "국내 영화", "해외 영화", "연극/뮤지컬"] as const;
type Tab = (typeof TABS)[number];

const TAB_MATCH: Record<Tab, (l: Listing) => boolean> = {
  전체: () => true,
  "국내 영화": (l) => l.category === "영화" && l.info.origin === "국내",
  "해외 영화": (l) => l.category === "영화" && l.info.origin === "해외",
  "연극/뮤지컬": (l) => l.category !== "영화",
};

const SORTS = [
  { key: "volume", label: "거래 활발순" },
  { key: "booking", label: "예매율순" },
  { key: "rise", label: "급상승" },
  { key: "fall", label: "급하락" },
] as const;
type SortKey = (typeof SORTS)[number]["key"];

const OVERSEAS_COLOR = "#0284c7";

const colorOf = (l: Listing) =>
  l.category === "영화" && l.info.origin === "해외" ? OVERSEAS_COLOR : CATEGORY_COLOR[l.category];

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
  v > 0 ? "text-red-600" : v < 0 ? "text-blue-600" : "text-muted";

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
  const { listings, lives } = useMarket();
  const [tab, setTab] = useState<Tab>("전체");
  const [sort, setSort] = useState<SortKey>("volume");

  const tradable = useMemo(() => listings.filter((l) => lives[l.id]), [listings, lives]);

  // 관심 작품: 직접 고르기 전(null)에는 현재 작품 중 예매율 Top 10 (브라우저에 기억, 사이드 탭과 공유)
  const [picked, setPicked] = useWatchlist();
  const watch = resolveWatch(picked, tradable);

  function toggleWatch(id: string) {
    setPicked(watch.includes(id) ? watch.filter((x) => x !== id) : [...watch, id]);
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

  if (tradable.length === 0) return null;

  return (
    // 폭은 본문 기준 (사이드 탭을 펼쳐 좁아지면 지수 카드는 2줄, 표는 가로 스크롤)
    <div className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-8">
      {/* 상단 마켓 지표 */}
      <section className="grid grid-cols-2 gap-3 @page-xl:grid-cols-4">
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
        <section className="rounded-2xl border border-foreground/10 p-6">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-xl font-bold">
              <Flame className="h-5 w-5 text-red-500" />
              실시간 작품 순위
            </h2>
            <Link
              href="/explore"
              className="flex items-center gap-0.5 text-sm text-muted hover:text-foreground"
            >
              테마·필터로 더 찾아보기
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-1">
              {TABS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={`rounded-lg px-3.5 py-2 text-[15px] font-semibold transition-colors ${
                    tab === t
                      ? "bg-foreground/[0.08] text-foreground"
                      : "text-muted hover:text-foreground"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
            <div className="flex gap-3 text-sm">
              {SORTS.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => setSort(s.key)}
                  className={
                    sort === s.key
                      ? "font-semibold text-foreground"
                      : "text-muted hover:text-foreground"
                  }
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 overflow-x-auto [scrollbar-width:thin]">
            <table className="w-full min-w-[860px] text-[15px]">
              <thead>
                <tr className="border-b border-foreground/10 text-xs text-muted">
                  <th className="w-10 py-3 text-left font-medium" />
                  <th className="w-12 py-3 text-left font-medium">순위</th>
                  {/* 작품명·숫자 열은 폭을 정해 두고 남는 폭은 마지막 장르 열이 가져간다 (작품명과 현재가가 멀어지지 않게) */}
                  <th className="w-[280px] py-3 text-left font-medium">작품명</th>
                  <ColHead main="현재가" sub="티켓파워 가치" />
                  <ColHead main="등락률" />
                  <ColHead main="예매율" sub="거래대금" />
                  <ColHead main="누적매출" sub="시가총액" />
                  <th className="py-3 pl-6 text-left font-medium">
                    장르<span className="ml-1 text-[11px] opacity-70">산업</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((l, i) => {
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
                          className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-foreground/10"
                        >
                          <Heart
                            className={`h-4 w-4 ${watched ? "text-red-500" : "text-muted/50"}`}
                            fill={watched ? "currentColor" : "none"}
                          />
                        </button>
                      </td>
                      <td className="py-3 font-semibold tabular-nums text-muted">{i + 1}</td>
                      <td className="py-3">
                        {/* 행 어디를 눌러도 작품 상세(주문) 화면으로 */}
                        <Link
                          href={`/listing/${l.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="group/title flex w-fit max-w-full items-center gap-3"
                        >
                          <Thumb l={l} />
                          <div className="min-w-0">
                            <div className="truncate font-semibold group-hover/title:underline">{l.title}</div>
                            <div className="truncate text-xs text-muted">
                              {l.info.origin ? `${l.info.origin} ${l.category}` : l.category}
                              {l.info.director && ` · ${l.info.director}`}
                            </div>
                          </div>
                        </Link>
                      </td>
                      <td className="py-3 text-right font-semibold tabular-nums">
                        {groupDigits(live.price)}원
                      </td>
                      <td className={`py-3 text-right font-medium tabular-nums ${toneClass(rate)}`}>
                        {pctText(rate)}
                      </td>
                      <td className="py-3 text-right tabular-nums">
                        {l.info.booking !== undefined ? `${l.info.booking.toFixed(1)}%` : "-"}
                      </td>
                      <td className="py-3 text-right tabular-nums">{revenueText(revenueOf(l))}</td>
                      <td className="rounded-r-xl py-3 pl-6 text-sm text-muted">
                        {l.info.genres.slice(0, 2).join("·") || "-"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

      </div>
    </div>
  );
}

function ColHead({ main, sub }: { main: string; sub?: string }) {
  return (
    <th className="w-32 whitespace-nowrap py-3 text-right font-medium">
      {main}
      {sub && <span className="ml-1 text-[11px] opacity-70">{sub}</span>}
    </th>
  );
}

function Thumb({ l, size = "md" }: { l: Listing; size?: "sm" | "md" }) {
  const color = colorOf(l);
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-xl font-bold ${
        size === "sm" ? "h-8 w-8 text-xs" : "h-10 w-10 text-sm"
      }`}
      style={{ backgroundColor: `${color}22`, color }}
      aria-hidden
    >
      {l.title.slice(0, 1)}
    </span>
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
    <div className="flex items-center justify-between rounded-2xl bg-foreground/[0.04] px-5 py-4">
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
