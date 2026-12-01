"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ChevronDown, ChevronRight, ImageIcon, Plus, Star, TrendingUp } from "lucide-react";
import { useMarket } from "@/app/lib/market";
import { changeRate } from "@/app/lib/explore";
import { pct, won } from "@/app/lib/format";
import { signClass } from "@/app/components/ChangeBadge";
import { loadWork } from "@/app/lib/diary";
import { castCombos, perWork, stampTier, workKey, type CastCombo, type DiaryCategory, type DiaryEntry, type WorkGroup } from "@/app/lib/diary-stats";
import { stampBoard, toStampCard } from "@/app/lib/diary-share";
import { daysToListing } from "@/app/lib/data";
import { PageHead, useDiaryPage, type StartWork } from "../DiaryShell";
import { EntryRow, Poster } from "../parts";
import { ShareImageSheet } from "../ShareImage";

const FILTERS: (DiaryCategory | "전체")[] = ["전체", "뮤지컬", "연극", "영화"];
const dot = (date: string) => date.replaceAll("-", ".");

// 넓은 화면(lg, 1024px~): 왼쪽 작품 목록 · 오른쪽 고른 작품 상세. CSS 로만 숨기면 안 보이는 상세가 출연진을 불러와서 화면 폭으로 나눈다
const WIDE = "(min-width: 1024px)";
function useWide(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(WIDE);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(WIDE).matches,
    () => false
  );
}

// 작품별: 작품마다 몇 번 봤는지, 처음·마지막 관람, 본 배우 (회전문 관객용).
// 카드를 펼치면 캐스트 조합 · 아직 못 본 캐스트(공연만) · 이 작품 또 기록하기 · 관람 기록
export function DiaryWorks() {
  const { entries, rounds, badges, open } = useDiaryPage();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("전체");
  const works = useMemo(() => perWork(entries), [entries]);
  const shown = filter === "전체" ? works : works.filter((w) => w.category === filter);
  const wide = useWide();
  const [pickedKey, setPickedKey] = useState<string | null>(null);
  const picked = shown.find((w) => w.key === pickedKey) ?? shown[0]; // 처음엔(또는 분야를 바꿔 목록에서 빠지면) 맨 위 작품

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
            className={`h-9 shrink-0 rounded-full border px-4 text-sm pointer-coarse:h-11 ${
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
        <div data-wide className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-start lg:gap-6">
          <ul className="mt-4 flex flex-col gap-2">
            {shown.map((w) => (
              <li key={w.key}>
                <WorkCard
                  w={w}
                  rounds={rounds}
                  badges={badges}
                  onOpen={(entry) => open({ entry })}
                  onAgain={(work) => open({ work })}
                  {...(wide && { selected: picked?.key === w.key, onSelect: () => setPickedKey(w.key) })}
                />
              </li>
            ))}
          </ul>
          {/* 넓은 화면: 고른 작품 상세 (목록을 내려도 따라온다) */}
          {wide && picked && (
            <section
              aria-label={`${picked.title} 자세히`}
              className="sticky top-24 mt-4 max-h-[calc(100dvh-7rem)] overflow-y-auto rounded-2xl border border-foreground/10 [scrollbar-width:thin]"
            >
              <div className="flex items-center gap-3 p-3">
                <Poster e={picked} />
                <div className="min-w-0">
                  <h2 className="truncate text-lg font-bold">{picked.title}</h2>
                  <p className="text-sm text-muted">
                    {picked.category} · <span className="font-bold tabular-nums text-foreground">{picked.count}번</span> 관람
                  </p>
                </div>
              </div>
              <WorkDetail key={picked.key} w={picked} rounds={rounds} badges={badges} onOpen={(entry) => open({ entry })} onAgain={(work) => open({ work })} />
            </section>
          )}
        </div>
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
  selected,
  onSelect,
}: {
  w: WorkGroup;
  rounds: Map<string, number>;
  badges: Map<string, string>;
  onOpen: Parameters<typeof EntryRow>[0]["onOpen"];
  onAgain: (work: StartWork) => void;
  selected?: boolean; // 넓은 화면: 오른쪽 상세에 보이는 작품
  onSelect?: () => void; // 넓은 화면: 펼치는 대신 오른쪽 상세로
}) {
  const [expanded, setExpanded] = useState(false);
  const castShown = w.cast.slice(0, 6);
  const side = onSelect !== undefined;
  return (
    <div className={`rounded-2xl border ${selected ? "border-[#e0b75a]/60 bg-[#e0b75a]/[0.05]" : "border-foreground/10"}`}>
      <button
        type="button"
        onClick={side ? onSelect : () => setExpanded((v) => !v)}
        {...(side ? { "aria-pressed": selected } : { "aria-expanded": expanded })}
        className="flex w-full gap-3 p-3 text-left"
      >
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
        {side ? (
          <ChevronRight className={`mt-1 h-4 w-4 shrink-0 ${selected ? "text-[#e0b75a]" : "text-muted"}`} aria-hidden />
        ) : (
          <ChevronDown className={`mt-1 h-4 w-4 shrink-0 text-muted transition-transform ${expanded ? "rotate-180" : ""}`} aria-hidden />
        )}
      </button>
      {expanded && !side && <WorkDetail w={w} rounds={rounds} badges={badges} onOpen={onOpen} onAgain={onAgain} />}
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
      <StampSection w={w} code={isShow ? latest?.code : undefined} combos={combos} />

      <button
        type="button"
        onClick={() => onAgain({ code: again.code, title: again.title, category: again.category, poster: w.poster, venue: again.venue })}
        className="flex h-11 items-center justify-center gap-1.5 rounded-xl bg-foreground/[0.06] text-sm font-semibold hover:bg-foreground/[0.1]"
      >
        <Plus className="h-4 w-4" aria-hidden />이 작품 또 기록하기 ({w.count + 1}회차)
      </button>

      <section aria-label={`${w.title} 관람 기록`}>
        <h2 className="text-sm font-semibold text-muted">관람 기록</h2>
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
      <h2 className="text-sm font-semibold text-muted">캐스트 조합</h2>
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

const STAMP_CLASS = {
  0: "",
  1: "border-2 border-[#e0b75a] text-[#e0b75a]",
  2: "bg-[#e0b75a] text-[#17130d]",
  3: "bg-[#e0b75a] text-[#17130d] ring-2 ring-[#e0b75a] ring-offset-2 ring-offset-background",
} as const;
const LEGEND_CLASS = [
  "border-[1.5px] border-[#e0b75a]",
  "bg-[#e0b75a]",
  "bg-[#e0b75a] ring-[1.5px] ring-[#e0b75a] ring-offset-[1.5px] ring-offset-background",
];

// 회전문 도장판: 출연진(공연은 KOPIS 출연진 전체, 영화·직접 입력은 내가 본 배우만)을 칸으로, 본 배우는 금빛 도장(×본 횟수),
// 아직 못 본 배우는 점선 빈 칸. 그대로 스토리 그림으로 저장·공유 (회전문 관객이 손으로 만들어 쓰던 도장판)
function StampSection({ w, code, combos }: { w: WorkGroup; code?: string; combos: CastCombo[] }) {
  const [cast, setCast] = useState<{ code: string; list: string[] | null } | null>(null);
  const [sharing, setSharing] = useState(false);
  useEffect(() => {
    if (!code) return;
    let alive = true;
    loadWork(code, "show").then((x) => alive && setCast({ code, list: x ? x.cast : null }));
    return () => {
      alive = false;
    };
  }, [code]);
  const loaded = !code || cast?.code === code;
  const full = useMemo(() => (code && cast?.code === code ? (cast.list ?? []) : []), [code, cast]);
  const board = useMemo(() => stampBoard(full, w.entries), [full, w.entries]);
  const { total, seen } = toStampCard(w, full, combos);
  if (loaded && board.length === 0) return null;

  return (
    <section aria-label="회전문 도장판" aria-busy={!loaded}>
      <h2 className="flex items-baseline justify-between text-sm font-semibold text-muted">
        회전문 도장판
        {total > 0 && (
          <span className="text-xs font-medium">
            출연진 {total}명 중 <span className="font-bold text-foreground tabular-nums">{seen}명</span> 만났어요
          </span>
        )}
      </h2>
      {!loaded ? (
        <p className="mt-2 text-sm text-muted">출연진을 불러오는 중…</p>
      ) : (
        <>
          {/* 본 횟수가 모양으로 보이게 (그림 share-image.tsx Stamp 와 같은 단계): 한두 번 금빛 고리 · 세네 번 꽉 찬 금빛 · 다섯 번 이상 바깥 고리와 별 */}
          <ul className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(68px,1fr))] gap-3 p-1">
            {board.map((s, i) =>
              s.count > 0 ? (
                <li
                  key={s.name}
                  className={`flex aspect-square flex-col items-center justify-center rounded-full px-1 text-center ${STAMP_CLASS[stampTier(s.count)]}`}
                  // 찍은 도장은 조금씩 비뚤게 (그림과 같은 각도)
                  style={{ rotate: `${((i * 37) % 17) - 8}deg` }}
                >
                  {stampTier(s.count) === 3 && <Star className="h-3 w-3 fill-current" aria-hidden />}
                  <span className="line-clamp-2 break-keep text-[13px] font-extrabold leading-tight">{s.name}</span>
                  <span className="text-[11px] font-bold tabular-nums">×{s.count}</span>
                </li>
              ) : (
                <li key={s.name} className="flex aspect-square items-center justify-center rounded-full border-2 border-dashed border-foreground/20 text-muted">
                  <span className="line-clamp-2 break-keep px-1 text-center text-[13px] leading-tight">{s.name}</span>
                  <span className="sr-only"> (아직 못 봄)</span>
                </li>
              )
            )}
          </ul>
          <p aria-hidden className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
            {(["1~2번", "3~4번", "5번 이상"] as const).map((label, t) => (
              <span key={label} className="flex items-center gap-1.5">
                <span className={`h-3 w-3 rounded-full ${LEGEND_CLASS[t]}`} />
                {label}
              </span>
            ))}
          </p>
          {code && cast?.list === null && <p className="mt-2 text-xs text-muted">출연진을 불러오지 못해 내가 본 배우만 보여요.</p>}
          {total > 0 && (
            <p className="mt-2 text-xs text-muted">
              {seen >= total ? "출연진을 모두 만났어요! " : ""}KOPIS 출연진 기준이에요. 회차마다 바뀌는 캐스트는 실제와 다를 수 있어요.
            </p>
          )}
          <button
            type="button"
            onClick={() => setSharing(true)}
            className="mt-3 flex h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-[#e0b75a]/40 text-sm font-semibold text-[#e0b75a] hover:bg-[#e0b75a]/10"
          >
            <ImageIcon className="h-4 w-4" aria-hidden />
            도장판 그림으로 저장·공유
          </button>
        </>
      )}
      {sharing && (
        <ShareImageSheet
          kind="stamps"
          heading="회전문 도장판 그림"
          alt={`${w.title} 회전문 도장판 그림: ${w.count}회 관람`}
          fileName={`뮤즈다이어리-${w.title.replace(/[\\/:*?"<>|\s]+/g, "")}-도장판.png`}
          shareTitle={`${w.title} 회전문 도장판`}
          card={(name) => toStampCard(w, full, combos, name)}
          note="그림은 저장되지 않아요. 좌석·메모·날짜별 기록은 들어가지 않아요."
          onClose={() => setSharing(false)}
        />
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
