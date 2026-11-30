"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronRight, Plus, TrendingUp } from "lucide-react";
import { useMarket } from "@/app/lib/market";
import { changeRate } from "@/app/lib/explore";
import { pct, won } from "@/app/lib/format";
import { signClass } from "@/app/components/ChangeBadge";
import { loadWork } from "@/app/lib/diary";
import { castCombos, perWork, unseenCast, workKey, type DiaryCategory, type DiaryEntry, type WorkGroup } from "@/app/lib/diary-stats";
import { daysToListing } from "@/app/lib/data";
import { PageHead, useDiaryPage, type StartWork } from "../DiaryShell";
import { EntryRow, Poster } from "../parts";

const FILTERS: (DiaryCategory | "전체")[] = ["전체", "뮤지컬", "연극", "영화"];
const dot = (date: string) => date.replaceAll("-", ".");

// 작품별: 작품마다 몇 번 봤는지, 처음·마지막 관람, 본 배우 (회전문 관객용).
// 카드를 펼치면 캐스트 조합 · 아직 못 본 캐스트(공연만) · 이 작품 또 기록하기 · 관람 기록
export function DiaryWorks() {
  const { entries, rounds, badges, open } = useDiaryPage();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("전체");
  const works = useMemo(() => perWork(entries), [entries]);
  const shown = filter === "전체" ? works : works.filter((w) => w.category === filter);

  return (
    <>
      <PageHead title="작품별" desc="작품마다 몇 번 봤는지, 어떤 배우를 봤는지 모아 봐요." />
      <div className="mt-6 flex gap-2 overflow-x-auto [scrollbar-width:none]" role="group" aria-label="분야">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={filter === f}
            onClick={() => setFilter(f)}
            className={`h-9 shrink-0 rounded-full border px-4 text-sm ${
              filter === f ? "border-foreground bg-foreground font-semibold text-background" : "border-foreground/15 text-muted hover:text-foreground"
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <div className="mt-6 rounded-2xl bg-foreground/[0.04] py-12 text-center">
          <p className="text-sm text-muted">{filter === "전체" ? "아직 기록이 없어요." : `${filter} 기록이 없어요.`}</p>
          <button type="button" onClick={() => open({})} className="mt-3 text-sm font-semibold hover:underline">
            첫 관람 기록하기
          </button>
        </div>
      ) : (
        <ul className="mt-4 flex flex-col gap-2">
          {shown.map((w) => (
            <li key={w.key}>
              <WorkCard w={w} rounds={rounds} badges={badges} onOpen={(entry) => open({ entry })} onAgain={(work) => open({ work })} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function WorkCard({
  w,
  rounds,
  badges,
  onOpen,
  onAgain,
}: {
  w: WorkGroup;
  rounds: Map<string, number>;
  badges: Map<string, string>;
  onOpen: Parameters<typeof EntryRow>[0]["onOpen"];
  onAgain: (work: StartWork) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const castShown = w.cast.slice(0, 6);
  return (
    <div className="rounded-2xl border border-foreground/10">
      <button type="button" onClick={() => setExpanded((v) => !v)} aria-expanded={expanded} className="flex w-full gap-3 p-3 text-left">
        <Poster e={w} />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="truncate font-semibold">{w.title}</span>
            <span className="shrink-0 text-xs text-muted">{w.category}</span>
          </span>
          <span className="mt-0.5 block text-sm">
            <span className="font-bold tabular-nums">{w.count}번</span>
            <span className="text-muted"> 관람 · {w.count > 1 ? `${dot(w.first)} ~ ${dot(w.last)}` : dot(w.last)}</span>
          </span>
          {castShown.length > 0 && (
            <span className="mt-1.5 flex flex-wrap gap-1">
              {castShown.map((c) => (
                <span key={c.name} className="rounded-full bg-foreground/[0.06] px-2 py-0.5 text-xs">
                  {c.name}
                  {c.count > 1 && <span className="ml-1 font-bold tabular-nums">×{c.count}</span>}
                </span>
              ))}
              {w.cast.length > castShown.length && <span className="px-1 py-0.5 text-xs text-muted">외 {w.cast.length - castShown.length}명</span>}
            </span>
          )}
        </span>
        <ChevronDown className={`mt-1 h-4 w-4 shrink-0 text-muted transition-transform ${expanded ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {expanded && <WorkDetail w={w} rounds={rounds} badges={badges} onOpen={onOpen} onAgain={onAgain} />}
    </div>
  );
}

// 펼친 카드: 회전문 정보 + 또 기록하기 + 관람 기록
function WorkDetail({
  w,
  rounds,
  badges,
  onOpen,
  onAgain,
}: {
  w: WorkGroup;
  rounds: Map<string, number>;
  badges: Map<string, string>;
  onOpen: (e: DiaryEntry) => void;
  onAgain: (work: StartWork) => void;
}) {
  const combos = useMemo(() => castCombos(w.entries), [w.entries]);
  const isShow = w.category !== "영화";
  // 출연진은 가장 최근 기록의 공연(작품 코드)으로 — 시즌·지역이 바뀌면 출연진도 바뀐다
  const latest = w.entries.find((e) => e.code);
  // 또 기록하기: 작품 코드가 있는 가장 최근 기록 기준 (직접 입력한 기록이면 출연진·포스터 없이 열렸다)
  const again = latest ?? w.entries[0];

  return (
    <div className="flex flex-col gap-5 border-t border-foreground/10 p-3">
      <MarketLink w={w} />
      {combos.length > 0 && w.count >= 2 && <Combos combos={combos} />}
      {isShow && latest && <Unseen code={latest.code} entries={w.entries} />}

      <button
        type="button"
        onClick={() => onAgain({ code: again.code, title: again.title, category: again.category, poster: w.poster, venue: again.venue })}
        className="flex h-11 items-center justify-center gap-1.5 rounded-xl bg-foreground/[0.06] text-sm font-semibold hover:bg-foreground/[0.1]"
      >
        <Plus className="h-4 w-4" aria-hidden />이 작품 또 기록하기 ({w.count + 1}회차)
      </button>

      <section aria-label={`${w.title} 관람 기록`}>
        <h4 className="text-sm font-semibold text-muted">관람 기록</h4>
        <ul className="mt-2 flex flex-col gap-2">
          {w.entries.map((e) => (
            <li key={e.id}>
              <EntryRow e={e} round={rounds.get(e.id) ?? 1} badge={badges.get(e.id)} onOpen={onOpen} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

// 캐스트 조합: 같은 배우들로 몇 번 봤는지 (많은 순, 5개까지 + 더 보기)
function Combos({ combos }: { combos: ReturnType<typeof castCombos> }) {
  const [all, setAll] = useState(false);
  const shown = all ? combos : combos.slice(0, 5);
  return (
    <section aria-label="캐스트 조합">
      <h4 className="text-sm font-semibold text-muted">캐스트 조합</h4>
      <ul className="mt-2 flex flex-col divide-y divide-foreground/10 rounded-xl bg-foreground/[0.03]">
        {shown.map((c) => (
          <li key={c.names.join("|")} className="flex items-center gap-3 px-3 py-2.5">
            <span className="min-w-0 flex-1 text-sm">{c.names.join(" × ")}</span>
            <span className="shrink-0 text-right">
              <span className="block text-sm font-bold tabular-nums">{c.count}번</span>
              <span className="block text-xs text-muted">{dot(c.last)}</span>
            </span>
          </li>
        ))}
      </ul>
      {combos.length > 5 && (
        <button type="button" onClick={() => setAll((v) => !v)} className="mt-1.5 text-sm text-muted hover:text-foreground hover:underline">
          {all ? "접기" : `조합 ${combos.length - 5}개 더 보기`}
        </button>
      )}
    </section>
  );
}

// 아직 못 본 캐스트: 공연 출연진 전체(KOPIS) 중 내가 남긴 기록에 없는 배우
function Unseen({ code, entries }: { code: string; entries: DiaryEntry[] }) {
  const [cast, setCast] = useState<{ code: string; list: string[] | null } | null>(null);
  useEffect(() => {
    let alive = true;
    loadWork(code, "show").then((w) => alive && setCast({ code, list: w ? w.cast : null }));
    return () => {
      alive = false;
    };
  }, [code]);
  const loaded = cast?.code === code ? cast : null;
  const full = useMemo(() => loaded?.list ?? [], [loaded]);
  const unseen = useMemo(() => unseenCast(full, entries), [full, entries]);
  const seen = full.length - unseen.length;

  return (
    <section aria-label="아직 못 본 캐스트" aria-busy={!loaded}>
      <h4 className="flex items-baseline justify-between text-sm font-semibold text-muted">
        아직 못 본 캐스트
        {loaded && full.length > 0 && (
          <span className="text-xs font-medium">
            출연진 {full.length}명 중 <span className="font-bold text-foreground tabular-nums">{seen}명</span> 봤어요
          </span>
        )}
      </h4>
      {!loaded ? (
        <p className="mt-2 text-sm text-muted">출연진을 불러오는 중…</p>
      ) : loaded.list === null ? (
        <p className="mt-2 text-sm text-muted">출연진을 불러오지 못했어요.</p>
      ) : full.length === 0 ? (
        <p className="mt-2 text-sm text-muted">이 공연은 출연진 정보가 없어요.</p>
      ) : unseen.length === 0 ? (
        <p className="mt-2 text-sm font-semibold">출연진을 모두 봤어요!</p>
      ) : (
        <>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-foreground/10" aria-hidden>
            <div className="h-full rounded-full bg-[#e0b75a]" style={{ width: `${(seen / full.length) * 100}%` }} />
          </div>
          <ul className="mt-2.5 flex flex-wrap gap-1.5">
            {unseen.map((n) => (
              <li key={n} className="rounded-full border border-dashed border-foreground/20 px-2.5 py-1 text-sm text-muted">
                {n}
              </li>
            ))}
          </ul>
          <p className="mt-1.5 text-xs text-muted">KOPIS 출연진 기준이에요. 회차마다 바뀌는 캐스트는 실제와 다를 수 있어요.</p>
        </>
      )}
    </section>
  );
}

// 뮤즈증권에서 지금 거래 중인 같은 작품 (분야 + 띄어쓰기 뺀 제목이 같으면, diary-stats workKey) → 현재 가치·오늘 등락과 함께 작품 화면으로.
// 상장되지 않은 작품(소극장·지난 공연·직접 입력)은 아무것도 그리지 않는다.
// 실데이터 작품(source 가 있음)만 — 실제 목록을 받기 전 잠깐 보이는 예시 작품과 겹치지 않게. 개봉·개막 전(아직 거래 전)도 뺀다
function MarketLink({ w }: { w: WorkGroup }) {
  const { listings, lives } = useMarket();
  const key = workKey(w);
  const listing = listings.find((l) => l.source && lives[l.id] && daysToListing(l) === undefined && workKey(l) === key);
  if (!listing) return null;
  const live = lives[listing.id];
  const rate = changeRate(live);
  return (
    <Link
      href={`/listing/${listing.id}`}
      className="flex items-center gap-3 rounded-xl border border-foreground/10 px-3 py-2.5 hover:bg-foreground/[0.04]"
    >
      <TrendingUp className="h-4 w-4 shrink-0 text-muted" aria-hidden />
      <span className="min-w-0 flex-1 text-sm">
        <span className="block font-semibold">뮤즈증권에서 응원하기</span>
        <span className="block text-muted">좋아하는 이 작품의 흥행을 투자와 응원 화환으로 응원해요</span>
      </span>
      <span className="shrink-0 text-right text-sm tabular-nums">
        <span className="block font-semibold">{won(live.price)}</span>
        <span className={`block text-xs font-medium ${signClass(rate)}`}>{pct(rate)}</span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-muted" aria-hidden />
    </Link>
  );
}
