"use client";

import { useMemo, useState, type ComponentType } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Award,
  CalendarClock,
  ChevronDown,
  Clapperboard,
  Columns2,
  Drama,
  Film,
  LayoutGrid,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trophy,
  X,
} from "lucide-react";
import { CATEGORIES, RATINGS, type Category, type Listing } from "@/app/lib/data";
import { useMarket, type Live } from "@/app/lib/market";
import type { WreathRank } from "@/app/lib/wreath-core";
import { useWreathRanking, WreathIcon } from "@/app/components/Wreath";
import {
  activeFilterCount,
  changeRate,
  EMPTY_FILTERS,
  filterOptions,
  getTheme,
  matchFilters,
  matchQuery,
  matchReason,
  OPEN_BUCKETS,
  openLabel,
  RATING_COLOR,
  RATING_LABEL,
  statusLabel,
  TEN_MILLION,
  THEMES,
  type Filters,
  type ThemeKey,
} from "@/app/lib/explore";
import { compactWon, people, pct, won } from "@/app/lib/format";
import { TERMS } from "@/app/lib/terms";
import { ChangeBadge, signClass } from "@/app/components/ChangeBadge";
import { FilterMenu } from "@/app/components/FilterMenu";
import { PosterThumb } from "@/app/components/PosterThumb";
import { Sparkline } from "@/app/components/Sparkline";
import { Term } from "@/app/components/Term";
import { TopTraded } from "@/app/components/TopTraded";

const THEME_ICON: Record<ThemeKey, ComponentType<{ className?: string }>> = {
  all: LayoutGrid,
  now: Film,
  upcoming: CalendarClock,
  ended: Clapperboard,
  classic: Award,
  "hot-musical": Sparkles,
  "ten-million": Trophy,
  mania: Drama,
};

type CategoryFilter = "전체" | Category;
type SortKey = "volume" | "change" | "price" | "open" | "audience" | "name";

const SORTS: { key: SortKey; label: string }[] = [
  { key: "volume", label: `${TERMS.volume.label}순` },
  { key: "change", label: `${TERMS.change.label}순` },
  { key: "price", label: `${TERMS.price.label}순` },
  { key: "open", label: "개봉·개막 최신순" },
  { key: "audience", label: "누적 관객순" },
  { key: "name", label: "이름순" },
];

const FIRST_THEMES: ThemeKey[] = ["all", "now", "upcoming"]; // 처음 보이는 테마 (나머지는 '더보기')

const PAGE = 30; // 한 번에 그리는 작품 수 (전부 그리면 작은 차트까지 170여 개라 폰에서 느리다)

export function ExploreView() {
  const router = useRouter();
  const params = useSearchParams();
  const { listings, lives, ready, live, fundamentals, listingsLoaded } = useMarket();

  const theme = getTheme(params.get("theme"));
  const [q, setQ] = useState(params.get("q") ?? "");
  const [category, setCategory] = useState<CategoryFilter>("전체");
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [moreFilters, setMoreFilters] = useState(false);
  const [sortChoice, setSortChoice] = useState<SortKey | null>(null);
  const [limit, setLimit] = useState(PAGE);
  const [allThemes, setAllThemes] = useState(false);
  // 천만 관객 테마는 누적 관객순이 기본
  const sort: SortKey = sortChoice ?? (theme.key === "ten-million" ? "audience" : "volume");
  // 이번 주 응원 화환을 받은 작품은 고른 정렬과 상관없이 맨 위에 (화환 많은 순, 같으면 화환 값 큰 순) — 증권 홈 실시간 작품 순위와 같다
  const wreaths = useWreathRanking();
  const wreathOf = useMemo(() => new Map(wreaths.map((w) => [w.listingId, w])), [wreaths]);

  // 실제 목록을 받기 전에는 예시 작품을 그리지 않는다 (예시 104편이 보였다가 실제 목록으로 바뀌어 숫자를 믿기 어려웠다)
  const tradable = useMemo(() => (listingsLoaded ? listings.filter((l) => lives[l.id]) : []), [listingsLoaded, listings, lives]);
  const options = useMemo(() => filterOptions(tradable), [tradable]);
  // '더보기'로 접어 둔 테마 수 (작품이 없는 테마·지금 고른 테마는 세지 않는다)
  const hiddenThemes = THEMES.filter((t) => !FIRST_THEMES.includes(t.key) && t.key !== theme.key && tradable.some(t.match)).length;

  const rows = useMemo(() => {
    const list = tradable.filter(
      (l) =>
        theme.match(l) &&
        (category === "전체" || l.category === category) &&
        matchQuery(l, q) &&
        matchFilters(l, filters)
    );
    const by = (f: (l: Listing) => number) => (a: Listing, b: Listing) => f(b) - f(a);
    const cmp: Record<SortKey, (a: Listing, b: Listing) => number> = {
      volume: by((l) => lives[l.id].volume),
      change: by((l) => changeRate(lives[l.id])),
      price: by((l) => lives[l.id].price),
      open: by((l) => l.info.openDay ?? -9999), // 예정작 → 최근 개봉 → 오래된 순
      audience: by((l) => l.info.audience ?? -1),
      name: (a, b) => a.title.localeCompare(b.title, "ko"),
    };
    const wreathFirst = (a: Listing, b: Listing) => {
      const wa = wreathOf.get(a.id);
      const wb = wreathOf.get(b.id);
      return (wb?.count ?? 0) - (wa?.count ?? 0) || (wa && wb ? wb.amount - wa.amount : 0);
    };
    return list.sort((a, b) => wreathFirst(a, b) || cmp[sort](a, b));
  }, [tradable, theme, category, q, filters, sort, lives, wreathOf]);

  function setTheme(key: ThemeKey) {
    const sp = new URLSearchParams(params.toString());
    if (key === "all") sp.delete("theme");
    else sp.set("theme", key);
    setSortChoice(null);
    const qs = sp.toString();
    router.replace(`/explore${qs ? `?${qs}` : ""}`, { scroll: false });
  }

  function setFilter<K extends keyof Filters>(key: K, value: Filters[K]) {
    setFilters((f) => ({ ...f, [key]: value }));
  }

  function resetAll() {
    setQ("");
    setCategory("전체");
    setFilters(EMPTY_FILTERS);
  }

  // 관람 등급은 영화만 있다 → 보이는 줄의 절반 넘게 비어 있으면 칸째로 뺀다 ('-'만 늘어선 칸은 고장 난 것처럼 보였다)
  const hasRating = rows.slice(0, limit).filter((l) => l.info.rating).length * 2 >= Math.min(rows.length, limit);
  const filterCount = activeFilterCount(filters) + (category !== "전체" ? 1 : 0) + (q ? 1 : 0);
  const avg = useMemo(() => {
    const rates = tradable.map((l) => changeRate(lives[l.id]));
    return rates.length ? rates.reduce((s, v) => s + v, 0) / rates.length : 0;
  }, [tradable, lives]);

  return (
    // 배치는 화면이 아니라 본문 폭 기준(@container) — 오른쪽 사이드 탭을 펼쳐 좁아져도 표가 찌그러지지 않게
    <div className="mx-auto w-full max-w-[1600px] px-4 py-8 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          {/* 멀티 차트 링크는 제목 옆에 두되 제목(h1) 밖에 — 화면 읽기 프로그램이 제목을 '작품 둘러보기 멀티 차트'로 읽었다 */}
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight">작품 둘러보기</h1>
            <Link
              href="/compare"
              className="hit-44 flex items-center gap-1 rounded-full border border-foreground/15 px-3 py-1 text-sm font-medium hover:bg-accent/[0.06]"
            >
              <Columns2 className="h-4 w-4" />
              멀티 차트
            </Link>
          </div>
          <p className="mt-1 hidden text-sm text-muted sm:block">
            테마로 고르고, 장르·배우·감독으로 좁혀 보세요. 순위는 실제 집계(KOBIS·KOPIS), 예매율은 순위로 어림한 값, 가치와 거래는 모의투자예요.
          </p>
          <p className="mt-1 text-xs text-muted sm:hidden">순위는 실제 집계, 예매율은 어림, 가치·거래는 모의투자예요.</p>
        </div>
        <div className="-mt-1 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted sm:mt-0">
          <span className="flex items-center gap-1.5 text-foreground">
            <span className={`h-2 w-2 rounded-full ${ready ? "animate-pulse bg-red-500 motion-reduce:animate-none" : "bg-muted"}`} />
            {ready ? "LIVE" : "연결 중"}
          </span>
          <span>
            <Term k="index" />{" "}
            <span className={`font-semibold tabular-nums ${signClass(avg)}`}>
              {pct(avg)}
            </span>
          </span>
          {/* 폰에서는 숨긴다 (첫 작품이 화면 위쪽에 오게) — 편수는 아래 목록 위에, 테마 칩에도 있다 */}
          <span className="hidden sm:inline">
            <Term k="opening">개봉·개막 작품</Term> {tradable.length}편
          </span>
          <span className="hidden sm:inline">
            {live ? (
              <span>
                실제 순위 연결 <span className="tabular-nums">{Object.keys(fundamentals).length}</span>편
              </span>
            ) : (
              "시드 모드"
            )}
          </span>
        </div>
      </div>

      {/* 테마: 한 줄 칩 (예전 카드 8장은 폰에서 목록보다 먼저 1.6화면을 차지했다). 넘치면 옆으로 넘기고, 오른쪽 끝을 흐려 더 있다는 걸 보여 준다 */}
      {/* 처음엔 3개만, '더보기'를 누르면 나머지를 펼친다 (지금 고른 테마는 접혀 있어도 늘 보인다) */}
      <nav
        aria-label="테마"
        className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 [mask-image:linear-gradient(to_right,#000_calc(100%-2rem),transparent)] [scrollbar-width:none] sm:mx-0 sm:mt-5 sm:flex-wrap sm:overflow-visible sm:px-0 sm:[mask-image:none]"
      >
        {THEMES.map((t) => {
          const Icon = THEME_ICON[t.key];
          const n = tradable.filter(t.match).length;
          const on = t.key === theme.key;
          if (n === 0 && !on) return null; // 지금 작품이 없는 테마 (예: 마니아 연극 0편)
          const folded = !allThemes && !on && !FIRST_THEMES.includes(t.key); // 넓은 화면에서만 접는다 (폰은 옆으로 넘긴다)
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTheme(t.key)}
              aria-pressed={on}
              className={`${folded ? "sm:hidden " : ""}flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-sm transition-colors pointer-coarse:h-11 ${
                on ? "border-foreground bg-foreground font-semibold text-background" : "border-foreground/15 hover:bg-foreground/[0.06]"
              }`}
            >
              <Icon className={`h-4 w-4 ${on ? "" : "text-muted"}`} />
              {t.label}
              <span className={`tabular-nums ${on ? "opacity-70" : "text-muted"}`}>{n}</span>
            </button>
          );
        })}
        {hiddenThemes > 0 && (
          <button
            type="button"
            onClick={() => setAllThemes((v) => !v)}
            aria-expanded={allThemes}
            className="hidden h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-dashed border-foreground/25 px-3.5 text-sm text-muted hover:bg-foreground/[0.06] hover:text-foreground sm:flex"
          >
            {allThemes ? "접기" : `더보기 ${hiddenThemes}`}
            <ChevronDown className={`h-4 w-4 transition-transform ${allThemes ? "rotate-180" : ""}`} aria-hidden />
          </button>
        )}
      </nav>
      <p className="mt-3 hidden text-sm text-muted sm:block">
        <span className="font-semibold text-foreground">{theme.label}</span> · {theme.desc}
      </p>

      {/* 표 옆 TOP 10 은 본문이 넉넉할 때만 (좁으면 표 아래로) */}
      <div className="mt-4 grid grid-cols-1 gap-6 sm:mt-6 @page-split:grid-cols-[minmax(0,1fr)_320px]">
        <section className="min-w-0">
          {/* 검색 + 상세 필터 */}
          <div className="flex flex-wrap items-center gap-2">
            {/* 폰에서는 한 줄을 다 써서 안내 글(작품·배우·감독·제작사)이 잘리지 않게 */}
            <label className="flex h-9 w-full items-center gap-2 rounded-full bg-foreground/[0.06] px-3.5 text-base focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent pointer-coarse:h-11 sm:w-48 sm:text-sm">
              <Search className="h-4 w-4 shrink-0 text-muted" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="작품·배우·감독·제작사"
                aria-label="결과 안에서 검색"
                className="w-full bg-transparent outline-none placeholder:text-muted"
              />
              {q && (
                <button type="button" onClick={() => setQ("")} aria-label="검색어 지우기">
                  <X className="h-3.5 w-3.5 text-muted" />
                </button>
              )}
            </label>

            <div className="flex rounded-full border border-foreground/15 p-0.5 text-sm">
              {(["전체", ...CATEGORIES] as CategoryFilter[]).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCategory(c)}
                  className={`rounded-full px-3 py-1 transition-colors pointer-coarse:min-h-11 ${
                    category === c ? "bg-foreground text-background" : "text-muted hover:text-foreground"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>

            {/* 상세 필터 6개는 접어 둔다: 처음 온 사람이 목록보다 먼저 선택 칸 19개를 보지 않게. 걸어 둔 필터는 아래 칩으로 늘 보인다 */}
            <button
              type="button"
              onClick={() => setMoreFilters((v) => !v)}
              aria-expanded={moreFilters}
              aria-controls="explore-filters"
              className={`flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm transition-colors pointer-coarse:h-11 ${
                moreFilters ? "border-foreground/40 bg-foreground/[0.06]" : "border-foreground/15 hover:bg-foreground/[0.06]"
              }`}
            >
              <SlidersHorizontal className="h-4 w-4 text-muted" />
              필터
              {activeFilterCount(filters) > 0 && (
                <span className="rounded-full bg-foreground px-1.5 text-xs font-semibold tabular-nums text-background">{activeFilterCount(filters)}</span>
              )}
            </button>
            {filterCount > 0 && (
              <button
                type="button"
                onClick={resetAll}
                className="flex h-9 items-center gap-1 px-2 text-sm text-muted hover:text-foreground"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                초기화
              </button>
            )}
          </div>

          {moreFilters && (
            <div id="explore-filters" className="mt-2 flex flex-wrap items-center gap-2">
              <FilterMenu label="장르" options={options.genres} selected={filters.genres} onChange={(v) => setFilter("genres", v)} />
              <FilterMenu label="출연 배우" options={options.cast} selected={filters.cast} onChange={(v) => setFilter("cast", v)} />
              <FilterMenu label="감독·연출" options={options.directors} selected={filters.directors} onChange={(v) => setFilter("directors", v)} />
              <FilterMenu label="제작사" options={options.producers} selected={filters.producers} onChange={(v) => setFilter("producers", v)} />
              <FilterMenu
                label="개봉일"
                options={OPEN_BUCKETS.map((b) => ({ value: b.key, label: b.label }))}
                selected={filters.open}
                onChange={(v) => setFilter("open", v as Filters["open"])}
              />
              <FilterMenu
                label="관람 등급"
                options={RATINGS.map((r) => ({ value: r, label: RATING_LABEL[r] }))}
                selected={filters.ratings}
                onChange={(v) => setFilter("ratings", v as Filters["ratings"])}
              />
            </div>
          )}

          <ActiveChips filters={filters} onRemove={setFilter} />

          <div className="mt-3 flex items-center justify-between text-sm sm:mt-4">
            <span className="text-muted">
              <span className="font-semibold text-foreground">{rows.length}</span>편
            </span>
            <select
              value={sort}
              onChange={(e) => setSortChoice(e.target.value as SortKey)}
              aria-label="정렬"
              className="rounded-md border border-foreground/10 bg-background px-2 py-1 pointer-coarse:min-h-11"
            >
              {SORTS.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          {!listingsLoaded ? (
            <div aria-busy className="mt-3 flex flex-col gap-2">
              <span className="sr-only">작품 목록을 불러오는 중이에요</span>
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div key={i} aria-hidden className="h-14 animate-pulse rounded-xl bg-foreground/[0.05] motion-reduce:animate-none" />
              ))}
            </div>
          ) : rows.length === 0 ? (
            <div className="mt-3 rounded-2xl border border-dashed border-foreground/15 py-16 text-center text-sm text-muted">
              조건에 맞는 작품이 없어요.
              {filterCount > 0 && (
                <button
                  type="button"
                  onClick={resetAll}
                  className="ml-2 font-medium text-foreground underline underline-offset-4"
                >
                  필터 초기화
                </button>
              )}
            </div>
          ) : (
            // 표는 640px 아래로 줄이지 않는다 (열이 찌그러져 글자가 세로로 쌓이지 않게) — 더 좁으면 가로 스크롤.
            // 본문이 충분히 넓으면 머리글 용어 풀이 말풍선이 잘리지 않도록 overflow 를 풀어 둔다.
            <>
            <div className="mt-3 overflow-x-auto rounded-2xl border border-foreground/10 @page-table:overflow-visible">
              {/* 폰(본문 768px 미만): 작품 + 현재 가치(아래에 등락)만 — 다른 열까지 넣으면 표가 옆으로 밀려 가치가 화면 밖으로 나간다 */}
              <table className="w-full text-sm @page-md:min-w-[640px]">
                <thead className="whitespace-nowrap border-b border-foreground/10 bg-foreground/[0.02] text-muted">
                  <tr>
                    <th className="px-4 py-2.5 text-left font-medium">
                      <Term k="listing" align="left" />
                    </th>
                    <th className="px-4 py-2.5 text-right font-medium">
                      <Term k="price" align="right" />
                    </th>
                    <th className="hidden px-4 py-2.5 text-right font-medium @page-md:table-cell">
                      <Term k="change" align="right" />
                    </th>
                    <th className="hidden px-4 py-2.5 text-right font-medium @page-md:table-cell">
                      <Term k="volume" align="right" />
                    </th>
                    {theme.key === "ten-million" ? (
                      <th className="hidden px-4 py-2.5 text-left font-medium @page-md:table-cell">누적 관객</th>
                    ) : (
                      <th className="hidden px-4 py-2.5 text-right font-medium @page-md:table-cell">개봉·개막</th>
                    )}
                    {hasRating && <th className="hidden px-4 py-2.5 text-center font-medium @page-md:table-cell">등급</th>}
                    {/* 흐름(작은 차트)은 본문이 좁으면 빼서 표가 가로로 넘치지 않게 */}
                    <th className="hidden px-4 py-2.5 text-right font-medium @page-table:table-cell">흐름</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, limit).map((l) => (
                    <Row
                      key={l.id}
                      l={l}
                      live={lives[l.id]}
                      q={q}
                      audienceMode={theme.key === "ten-million"}
                      showRating={hasRating}
                      wreath={wreathOf.get(l.id)}
                      onOpen={() => router.push(`/listing/${l.id}`)}
                    />
                  ))}
                </tbody>
              </table>
            </div>
            {hasRating && (
              <p className="mt-2 text-xs text-muted">등급은 영화 관람 등급이에요 · ALL 전체 관람가 · 12·15 그 나이 이상 · 19 청소년 관람 불가. 공연은 관람 연령이 작품 정보에 있어요.</p>
            )}
            {rows.length > limit && (
              <button type="button" onClick={() => setLimit((n) => n + PAGE)} className="mt-3 w-full rounded-xl bg-foreground/[0.04] py-3 text-sm font-medium hover:bg-foreground/[0.07]">
                더 보기 <span className="tabular-nums text-muted">{limit} / {rows.length}편</span>
              </button>
            )}
            </>
          )}
        </section>

        <aside className="self-start @page-split:sticky @page-split:top-20">
          <TopTraded />
        </aside>
      </div>
    </div>
  );
}

function Row({
  l,
  live,
  q,
  audienceMode,
  showRating,
  wreath,
  onOpen,
}: {
  l: Listing;
  live: Live;
  q: string;
  audienceMode: boolean;
  showRating: boolean;
  wreath?: WreathRank; // 이번 주 받은 응원 화환 (맨 위로 올라온 까닭)
  onOpen: () => void;
}) {
  const i = l.info;
  const reason = matchReason(l, q);
  const meta = [
    // 폰에서는 누적 관객 열이 빠지므로 천만 관객 테마에서는 설명 줄 맨 앞에
    audienceMode && i.audience ? `누적 ${people(i.audience)}` : undefined,
    statusLabel(l),
    i.origin ? `${i.origin} ${l.category}` : l.category,
    i.genres.slice(0, 2).join("·"),
    i.director,
  ].filter(Boolean);

  return (
    <tr
      onClick={onOpen}
      className="cursor-pointer whitespace-nowrap border-b border-foreground/5 transition-colors last:border-0 hover:bg-accent/[0.05]"
    >
      {/* 폰: max-w-0 + w-full 로 남는 폭만 쓰고 제목은 말줄임 (홈 순위표와 같은 방식) */}
      <td className="w-full max-w-0 px-4 py-3 @page-md:w-auto @page-md:max-w-none">
        <div className="flex items-center gap-3">
          <PosterThumb l={l} />
          {/* 작품 칸 폭을 묶어 두어 긴 제목·설명이 표를 밀어내지 않게 (넘치면 말줄임) */}
          <div className="min-w-0 @page-md:max-w-[15rem]">
            <div className="flex min-w-0 items-center gap-1.5">
              <Link href={`/listing/${l.id}`} onClick={(e) => e.stopPropagation()} className="truncate font-semibold hover:underline">
                {l.title}
              </Link>
              {wreath && (
                <span className="flex shrink-0 items-center gap-0.5 text-xs font-semibold text-muted">
                  <WreathIcon tier={wreath.tiers[0] ?? "small"} size={16} />
                  <span className="tabular-nums">{wreath.count}</span>
                  <span className="sr-only">개의 응원 화환</span>
                </span>
              )}
            </div>
            <div className="truncate text-xs text-muted">
              {reason ? <span className="font-medium text-foreground">{reason}</span> : meta.join(" · ")}
            </div>
          </div>
        </div>
      </td>
      <td className="px-4 py-3 text-right font-medium tabular-nums">
        {won(live.price)}
        <div className="text-xs @page-md:hidden">
          <ChangeBadge current={live.price} base={live.prevClose} />
        </div>
      </td>
      <td className="hidden px-4 py-3 text-right @page-md:table-cell">
        <ChangeBadge current={live.price} base={live.prevClose} />
      </td>
      <td className="hidden px-4 py-3 text-right tabular-nums text-muted @page-md:table-cell">{compactWon(live.volume)}</td>
      {audienceMode ? (
        <td className="hidden px-4 py-3 @page-md:table-cell">
          <AudienceBar audience={i.audience ?? 0} />
        </td>
      ) : (
        <td
          className={`hidden px-4 py-3 text-right tabular-nums @page-md:table-cell ${
            (i.openDay ?? 0) > 0 ? "font-semibold text-amber-600" : "text-muted"
          }`}
        >
          {openLabel(l)}
        </td>
      )}
      {showRating && <td className="hidden px-4 py-3 text-center @page-md:table-cell">
        {i.rating ? (
          <span
            className="inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs font-bold text-white"
            style={{ backgroundColor: RATING_COLOR[i.rating] }}
            title={RATING_LABEL[i.rating]}
          >
            {i.rating === "전체" ? "ALL" : i.rating.replace("세", "")}
          </span>
        ) : (
          <span className="text-muted">-</span>
        )}
      </td>}
      <td className="hidden px-4 py-3 @page-table:table-cell">
        <div className="flex justify-end">
          <Sparkline data={live.history} base={live.prevClose} />
        </div>
      </td>
    </tr>
  );
}

function AudienceBar({ audience }: { audience: number }) {
  const ratio = Math.min(1, audience / TEN_MILLION);
  return (
    <div className="w-40">
      <div className="flex justify-between text-xs tabular-nums">
        <span className="font-medium">{people(audience)}</span>
        <span className="text-muted">{Math.round(ratio * 100)}%</span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-foreground/10">
        <div className="h-full rounded-full bg-amber-500" style={{ width: `${ratio * 100}%` }} />
      </div>
    </div>
  );
}

const FILTER_LABEL: Record<keyof Filters, string> = {
  genres: "장르",
  cast: "출연",
  directors: "감독·연출",
  producers: "제작",
  open: "개봉",
  ratings: "등급",
};

function ActiveChips({
  filters,
  onRemove,
}: {
  filters: Filters;
  onRemove: <K extends keyof Filters>(key: K, value: Filters[K]) => void;
}) {
  const chips = (Object.keys(filters) as (keyof Filters)[]).flatMap((key) =>
    (filters[key] as string[]).map((value) => ({ key, value }))
  );
  if (chips.length === 0) return null;
  const display = (key: keyof Filters, v: string) =>
    key === "open"
      ? OPEN_BUCKETS.find((b) => b.key === v)?.label ?? v
      : key === "ratings"
      ? RATING_LABEL[v as keyof typeof RATING_LABEL]
      : v;
  return (
    <div className="mt-3 flex flex-wrap gap-1.5">
      {chips.map(({ key, value }) => (
        <button
          key={`${key}-${value}`}
          type="button"
          onClick={() =>
            onRemove(key, (filters[key] as string[]).filter((x) => x !== value) as Filters[typeof key])
          }
          className="flex items-center gap-1 rounded-full bg-foreground/[0.06] px-2.5 py-1 text-xs hover:bg-foreground/10"
        >
          <span className="text-muted">{FILTER_LABEL[key]}</span>
          {display(key, value)}
          <X className="h-3 w-3 text-muted" />
        </button>
      ))}
    </div>
  );
}
