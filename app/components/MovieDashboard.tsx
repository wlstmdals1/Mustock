"use client";

// 메인 대시보드 (토스증권 PC 홈 레이아웃 차용)
// 상단 마켓 지표 · 중앙 작품 순위 테이블 · 우측 관심 작품 + 선택 작품 요약
// 실제로 거래되는 작품과 실시간 시세(useMarket)를 그대로 보여준다.

import { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Bar,
  ComposedChart,
  Line,
  LineChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowRight,
  ChevronRight,
  Flame,
  Heart,
  Newspaper,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { CATEGORY_COLOR, type Listing } from "@/app/lib/data";
import { useMarket, type Live } from "@/app/lib/market";
import { changeRate } from "@/app/lib/explore";
import { compactWon, groupDigits } from "@/app/lib/format";
import { Candle, DOWN, niceTicks, UP } from "./ValueChart";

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

// ── 차트 데이터 ─────────────────────────────────────────

interface CandlePoint {
  label: string;
  open: number;
  close: number;
  high: number;
  low: number;
}

// 가격 이력을 3틱씩 묶어 캔들로 (시가 = 직전 캔들의 종가)
function toCandles(history: number[], size = 3): CandlePoint[] {
  const out: CandlePoint[] = [];
  const start = history.length % size;
  let open = history[Math.max(0, start - 1)] ?? history[0];
  for (let i = start; i < history.length; i += size) {
    const group = history.slice(i, i + size);
    const close = group[group.length - 1];
    out.push({
      label: "",
      open,
      close,
      high: Math.max(open, ...group),
      low: Math.min(open, ...group),
    });
    open = close;
  }
  return out.map((c, i) => ({ ...c, label: i === out.length - 1 ? "현재" : `${out.length - 1 - i}구간 전` }));
}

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
  const pathname = usePathname();
  const params = useSearchParams();
  const { listings, lives } = useMarket();
  const [tab, setTab] = useState<Tab>("전체");
  const [sort, setSort] = useState<SortKey>("volume");

  const tradable = useMemo(() => listings.filter((l) => lives[l.id]), [listings, lives]);

  // 관심 작품: 직접 고르기 전(null)에는 현재 작품 중 예매율 Top 10
  const [picked, setPicked] = useState<string[] | null>(null);
  const watch =
    picked ??
    [...tradable]
      .sort((a, b) => (b.info.booking ?? 0) - (a.info.booking ?? 0))
      .slice(0, 10)
      .map((l) => l.id);
  const watchList = watch
    .map((id) => tradable.find((l) => l.id === id))
    .filter((l): l is Listing => Boolean(l));

  // 선택한 작품은 URL(?work=)로 관리
  const selected =
    tradable.find((l) => l.id === params.get("work")) ?? watchList[0] ?? tradable[0];

  function select(id: string) {
    router.replace(`${pathname}?work=${id}`, { scroll: false });
  }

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

  if (!selected) return null;

  return (
    <div className="mx-auto w-full min-w-[1200px] max-w-[1600px] px-8 py-6">
      {/* 상단 마켓 지표 */}
      <section className="grid grid-cols-4 gap-3">
        {INDICES.map((def) => (
          <IndexCard
            key={def.name}
            name={def.name}
            members={tradable.filter(def.match)}
            lives={lives}
          />
        ))}
      </section>

      <div className="mt-6 grid grid-cols-[minmax(0,1fr)_360px] gap-6">
        {/* 중앙 작품 리스트 */}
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

          <div className="mt-5 flex items-center justify-between">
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

          <table className="mt-4 w-full text-[15px]">
            <thead>
              <tr className="border-b border-foreground/10 text-xs text-muted">
                <th className="w-10 py-3 text-left font-medium" />
                <th className="w-12 py-3 text-left font-medium">순위</th>
                <th className="py-3 text-left font-medium">작품명</th>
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
                const active = l.id === selected.id;
                const watched = watch.includes(l.id);
                return (
                  <tr
                    key={l.id}
                    onClick={() => select(l.id)}
                    className={`cursor-pointer transition-colors ${
                      active ? "bg-accent/[0.06]" : "hover:bg-accent/[0.04]"
                    }`}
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
                      {/* 작품명을 누르면 작품 상세(주문) 화면으로, 행의 나머지는 오른쪽 요약 패널 */}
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
        </section>

        {/* 우측 사이드바 */}
        <aside className="sticky top-20 flex flex-col gap-4 self-start">
          <section className="rounded-2xl border border-foreground/10 p-5">
            <h2 className="flex items-center justify-between font-bold">
              관심 작품
              <span className="text-xs font-normal text-muted">{watchList.length}개</span>
            </h2>
            {watchList.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted">
                작품 옆 하트를 눌러 관심 작품을 추가해 보세요.
              </p>
            ) : (
              <ul className="mt-3 flex max-h-[296px] flex-col overflow-y-auto">
                {watchList.slice(0, 10).map((l) => {
                  const live = lives[l.id];
                  const rate = changeRate(live);
                  return (
                    <li key={l.id}>
                      <button
                        type="button"
                        onClick={() => select(l.id)}
                        className={`flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors ${
                          l.id === selected.id ? "bg-accent/[0.06]" : "hover:bg-accent/[0.04]"
                        }`}
                      >
                        <Thumb l={l} size="sm" />
                        <span className="min-w-0 flex-1 truncate text-sm font-medium">
                          {l.title}
                        </span>
                        <span className="text-right text-xs tabular-nums">
                          <span className="block font-semibold">{groupDigits(live.price)}원</span>
                          <span className={toneClass(rate)}>{pctText(rate)}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <DetailPanel l={selected} live={lives[selected.id]} />
        </aside>
      </div>
    </div>
  );
}

function ColHead({ main, sub }: { main: string; sub?: string }) {
  return (
    <th className="py-3 text-right font-medium">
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

function CandleTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: CandlePoint }>;
}) {
  const p = payload?.[0]?.payload;
  if (!active || !p) return null;
  return (
    <div className="rounded-lg border border-foreground/10 bg-background px-3 py-2 text-xs shadow-lg">
      <div className="mb-1 font-semibold">{p.label}</div>
      {(
        [
          ["시가", p.open],
          ["고가", p.high],
          ["저가", p.low],
          ["종가", p.close],
        ] as const
      ).map(([k, v]) => (
        <div key={k} className="flex justify-between gap-4 tabular-nums">
          <span className="text-muted">{k}</span>
          {groupDigits(v)}
        </div>
      ))}
    </div>
  );
}

function DetailPanel({ l, live }: { l: Listing; live: Live }) {
  const data = useMemo(() => toCandles(live.history), [live.history]);
  const ticks = useMemo(
    () => niceTicks(Math.min(...data.map((d) => d.low)), Math.max(...data.map((d) => d.high)), 4),
    [data]
  );
  const rate = changeRate(live);
  const up = rate >= 0;
  const Trend = up ? TrendingUp : TrendingDown;
  // 관람평 요약은 최근 흐름(시작가 vs 어제 마감) 기준으로 쓰여 있다
  const storyUp = l.basePrice >= l.prevClose;
  const insight =
    l.info.insight ??
    `최근 ${l.category === "영화" ? "박스오피스" : "예매"} 순위 변화에 따라 가치가 움직이고 있어요.`;

  return (
    <section className="rounded-2xl border border-foreground/10 p-5">
      <div className="flex items-center gap-3">
        <Thumb l={l} />
        <div className="min-w-0">
          <div className="truncate font-bold">{l.title}</div>
          <div className="truncate text-xs text-muted">
            {l.category}
            {l.info.genres.length > 0 && ` · ${l.info.genres.slice(0, 2).join("·")}`}
            {l.info.cast.length > 0 && ` · ${l.info.cast.slice(0, 2).join(", ")}`}
          </div>
        </div>
      </div>

      <div className="mt-3 flex items-baseline gap-2">
        <span className="text-2xl font-bold tabular-nums">{groupDigits(live.price)}원</span>
        <span className={`font-semibold tabular-nums ${toneClass(rate)}`}>{pctText(rate)}</span>
        <span className="ml-auto text-xs text-muted">거래 {compactWon(live.volume)}</span>
      </div>

      <div className="-mx-1 mt-3">
        <ComposedChart width={318} height={168} data={data} margin={{ top: 4, right: 0, bottom: 4, left: 0 }}>
          <XAxis dataKey="label" hide />
          <YAxis
            orientation="right"
            domain={[ticks[0], ticks[ticks.length - 1]]}
            ticks={ticks}
            tick={{ fontSize: 10, fill: "var(--muted)" }}
            tickFormatter={(v: number) => groupDigits(v)}
            tickLine={false}
            axisLine={false}
            width={52}
          />
          <Tooltip content={<CandleTooltip />} cursor={{ fill: "var(--foreground)", fillOpacity: 0.05 }} />
          <Bar
            dataKey={(d: CandlePoint) => [d.low, d.high]}
            shape={Candle}
            isAnimationActive={false}
          />
        </ComposedChart>
      </div>

      <div className="mt-4 rounded-xl bg-foreground/[0.04] p-4">
        <div className="flex items-center gap-1.5 text-sm font-bold">
          <Sparkles className="h-4 w-4 text-violet-500" />
          왜 {up ? "올랐을까?" : "떨어졌을까?"}
          <Trend className={`ml-auto h-4 w-4 ${up ? "text-red-500" : "text-blue-500"}`} />
        </div>
        <p className="mt-2 text-sm leading-relaxed text-foreground/80">
          {up !== storyUp && "오늘은 반대로 움직이고 있지만, 최근 관람평 흐름은 이래요. "}
          {insight}
        </p>
        <p className="mt-2 text-[11px] text-muted">AI 관람평 요약 · 모의 데이터</p>
      </div>

      {l.info.news.length > 0 && (
        <div className="mt-4">
          <div className="flex items-center gap-1.5 text-sm font-bold">
            <Newspaper className="h-4 w-4 text-muted" />
            캐스팅·작품 뉴스
          </div>
          <ul className="mt-2 flex flex-col">
            {l.info.news.map((n) => (
              <li
                key={n}
                className="flex items-center justify-between gap-2 border-b border-foreground/5 py-2 text-sm last:border-0"
              >
                <span className="truncate">{n}</span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
              </li>
            ))}
          </ul>
        </div>
      )}

      <Link
        href={`/listing/${l.id}`}
        className="mt-4 flex items-center justify-center gap-1 rounded-xl bg-red-600 py-3 font-semibold text-white transition-opacity hover:opacity-90"
      >
        투자하러 가기
        <ArrowRight className="h-4 w-4" />
      </Link>
    </section>
  );
}
