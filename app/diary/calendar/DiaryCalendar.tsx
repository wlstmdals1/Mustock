"use client";

import { useMemo, useState, type CSSProperties } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { byDate, DIARY_CATEGORY_COLOR, monthCells, sortRecent, workKey, type DiaryEntry, type DiaryPlan } from "@/app/lib/diary-stats";
import { PageHead, useDiaryPage } from "../DiaryShell";
import { dayLabel, EntryRow, PlanRow, Poster } from "../parts";
import { ChalkLine, HeartSticker, SketchPaper, StarSticker, TodayCircle } from "../doodles";

export function DiaryCalendar() {
  const { entries, rounds, badges, fresh, plans, today, open } = useDiaryPage();
  return (
    <>
      <PageHead title="달력" desc="본 날마다 금빛 펀치 자국이, 예매한 날엔 점선 동그라미가 찍혀요. 빈 날을 누르면 그날로 기록하거나 예매를 남겨요." />
      <Calendar
        entries={entries}
        plans={plans}
        rounds={rounds}
        badges={badges}
        fresh={fresh}
        today={today}
        onOpen={(entry) => open({ entry })}
        onOpenPlan={(plan) => open({ plan })}
        onAdd={(date) => open({ date })}
      />
    </>
  );
}

// 펀치 달력: 맨 위는 이달 요약 티켓(관람 수·작품·배우·예매, 분야 막대), 본 날은 금빛 티켓 펀치 자국
// (여러 편 본 날은 펀치 안에 편수, 제목은 두 편까지 작은 글씨로 두 줄), 예매한 날은 점선 동그라미. 그림일기처럼 오늘은 빨간 크레용 동그라미,
// 별 5개 준 날은 노란 별 스티커, 기념 도장이 찍힌 날은 분홍 하트 스티커 (손그림: ../doodles.tsx). 누르면 그날 기록, 빈 날은 그날로 새 기록.
// 아래 '이달의 티켓'은 그달 기록을 날짜순으로 옆으로 넘겨 보고, 별점이 가장 높은 한 장에 '이달의 한 편'
// 앞으로는 6달 뒤까지 넘길 수 있다 (예매한 공연)
const AHEAD_MONTHS = 6;

// 티켓 펀치 구멍 (Ticket.tsx 와 같은 반원): 요약 티켓은 꼬리표 절취선 위아래, 작은 티켓은 아래 절취선 양옆
const stubHoles = (stub: number): CSSProperties => {
  const mask = `radial-gradient(circle 8px at calc(100% - ${stub}px) 0, #0000 98%, #000) top/100% 51% no-repeat, radial-gradient(circle 8px at calc(100% - ${stub}px) 100%, #0000 98%, #000) bottom/100% 51% no-repeat`;
  return { mask, WebkitMask: mask };
};
const sideHoles = (fromBottom: number): CSSProperties => {
  const mask = `radial-gradient(circle 6px at 0 calc(100% - ${fromBottom}px), #0000 98%, #000) left/51% 100% no-repeat, radial-gradient(circle 6px at 100% calc(100% - ${fromBottom}px), #0000 98%, #000) right/51% 100% no-repeat`;
  return { mask, WebkitMask: mask };
};

export function Calendar({
  entries,
  plans,
  rounds,
  badges,
  fresh,
  today,
  onOpen,
  onOpenPlan,
  onAdd,
}: {
  entries: DiaryEntry[];
  plans: DiaryPlan[];
  rounds: Map<string, number>;
  badges: Map<string, string>;
  fresh: string | null;
  today: string;
  onOpen: (e: DiaryEntry) => void;
  onOpenPlan: (p: DiaryPlan) => void;
  onAdd: (date: string) => void;
}) {
  const [ym, setYm] = useState(() => today.slice(0, 7));
  const [picked, setPicked] = useState<string | null>(null);
  const [y, m] = ym.split("-").map(Number);
  const cells = monthCells(y, m);
  const days = useMemo(() => byDate(entries), [entries]);
  const planDays = useMemo(() => {
    const map = new Map<string, DiaryPlan[]>();
    for (const p of [...plans].sort((a, b) => (a.time ?? "").localeCompare(b.time ?? ""))) map.set(p.date, [...(map.get(p.date) ?? []), p]);
    return map;
  }, [plans]);
  const lastYm = (() => {
    const [ty, tm] = today.split("-").map(Number);
    return new Date(Date.UTC(ty, tm - 1 + AHEAD_MONTHS, 1)).toISOString().slice(0, 7);
  })();
  const move = (delta: number) => {
    const d = new Date(Date.UTC(y, m - 1 + delta, 1));
    setYm(d.toISOString().slice(0, 7));
    setPicked(null);
  };
  const pickedList = picked ? (days.get(picked) ?? []) : [];
  const pickedPlans = picked ? (planDays.get(picked) ?? []) : [];
  // 이달 기록 (본 순서대로) · 요약 · 이달의 한 편(별점 높은 것, 같으면 최근 본 것)
  const month = useMemo(() => {
    const list = sortRecent(entries.filter((e) => e.date.startsWith(ym))).reverse();
    const cover = [...list].sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1) || b.date.localeCompare(a.date))[0];
    const byCat = { 뮤지컬: 0, 연극: 0, 영화: 0 };
    for (const e of list) byCat[e.category]++;
    return {
      list,
      cover,
      byCat,
      works: new Set(list.map(workKey)).size,
      actors: new Set(list.flatMap((e) => e.cast)).size,
      plans: plans.filter((p) => p.date.startsWith(ym)).length,
    };
  }, [entries, plans, ym]);
  const count = month.list.length;

  // 주마다 한 줄 (줄 사이에 분필 줄을 긋는다)
  const weeks = Array.from({ length: Math.ceil(cells.length / 7) }, (_, w) => cells.slice(w * 7, w * 7 + 7));

  // 이달 요약 티켓: 폰은 스케치북 안 달력 위, 넓은 화면(lg)은 오른쪽 칸 맨 위
  const summary = (
        <section aria-label={`${m}월 요약`} className="flex rounded-2xl bg-[#17130d]" style={stubHoles(90)}>
          <div className="min-w-0 flex-1 px-4 py-3.5">
            <p className="text-lg font-extrabold">{count ? `이달 ${count}번 객석에` : month.plans ? "이달은 예매만 있어요" : "이달은 아직 기록이 없어요"}</p>
            <p className="mt-0.5 text-xs text-muted">
              {count ? `작품 ${month.works}편 · 배우 ${month.actors}명` : "빈 날을 눌러 기록해 보세요"}
              {month.plans > 0 && ` · 예매 ${month.plans}편`}
            </p>
            {count > 0 && (
              <p className="mt-2 flex flex-wrap gap-x-3 text-xs text-muted">
                {(["뮤지컬", "연극", "영화"] as const)
                  .filter((c) => month.byCat[c] > 0)
                  .map((c) => (
                    <span key={c} className="flex items-center gap-1">
                      <i aria-hidden className="block h-2 w-2 rounded-full" style={{ backgroundColor: DIARY_CATEGORY_COLOR[c] }} />
                      {c} <span className="font-semibold tabular-nums text-foreground">{month.byCat[c]}</span>
                    </span>
                  ))}
              </p>
            )}
          </div>
          <div aria-hidden className="my-3 border-l-[1.5px] border-dashed border-[#e0b75a]/35" />
          <div className="flex w-[88px] shrink-0 flex-col items-center justify-center">
            <span className="font-[family-name:var(--font-ticket)] text-[44px] leading-none tabular-nums text-[#e0b75a]">{count}</span>
            <span className="mt-0.5 text-[11px] font-semibold text-muted">번 관람</span>
          </div>
        </section>
  );

  // 넓은 화면(lg)은 두 칸: 왼쪽 스케치북 달력, 오른쪽 요약·고른 날·이달의 티켓 — 스크롤 없이 한눈에 (날짜 칸은 화면 높이에 맞춰 줄어든다)
  return (
    <div data-wide className="mt-8 lg:mt-5 lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-6">
      {/* 검은 도화지 스케치북: 스프링 고리·종이 결·분필 줄 (그림일기처럼, 어두운 화면은 그대로) */}
      <SketchPaper>
        <div className="flex items-center justify-between">
          <button type="button" onClick={() => move(-1)} aria-label="지난달" className="hit-44 rounded-lg p-1.5 text-muted hover:text-foreground">
            <ChevronLeft className="h-5 w-5" />
          </button>
          <h2 className="font-bold">
            {y}년 {m}월
          </h2>
          <button
            type="button"
            onClick={() => move(1)}
            disabled={ym >= lastYm}
            aria-label="다음 달"
            className="hit-44 rounded-lg p-1.5 text-muted hover:text-foreground disabled:opacity-30"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        {/* 이달 요약 티켓 (넓은 화면은 오른쪽 칸에) */}
        <div className="mt-3 lg:hidden">{summary}</div>

        <div className="mt-4 grid grid-cols-7 gap-1 text-center text-xs text-muted" aria-hidden>
          {"일월화수목금토".split("").map((d, i) => (
            <span key={d} className={i === 0 ? "text-[#d4949a]" : ""}>
              {d}
            </span>
          ))}
        </div>
        <ChalkLine variant={0} className="mt-1.5" />
        {weeks.map((week, w) => (
          <div key={w}>
            {w > 0 && <ChalkLine variant={w} className="my-0.5" />}
            <div className="mt-1 grid grid-cols-7 gap-x-1">
              {week.map((date, i) => {
                if (!date) return <span key={i} />;
                const list = days.get(date) ?? [];
                const dayPlans = planDays.get(date) ?? [];
                const any = list.length + dayPlans.length;
                const d = Number(date.slice(8));
                const top = list.some((e) => e.rating === 10); // 별 5개 준 날
                const badge = list.map((e) => badges.get(e.id)).find(Boolean); // 기념 도장이 찍힌 날
                // 여러 편 본 날은 제목을 두 줄로 보여 주므로 펀치는 키우지 않고 숫자로 편수 (칸 높이 안에 들어가게)
                const punch = list.length >= 2 ? "h-5 w-5 text-[10px]" : "h-[22px] w-[22px] text-[11px]";
                const titles = [...list.map((e) => ({ title: e.title, seen: true })), ...dayPlans.map((pl) => ({ title: pl.title, seen: false }))].slice(0, 2);
                return (
                  <button
                    key={date}
                    type="button"
                    onClick={() => (any ? setPicked(date === picked ? null : date) : onAdd(date))}
                    aria-label={`${date === today ? "오늘, " : ""}${dayLabel(date)}${badge ? `, 기념 도장 ${badge}` : ""}${list.length ? `, ${list.length}번 관람 · ${list.map((e) => e.title).join(", ")}` : ""}${dayPlans.length ? `, 예매 ${dayPlans.map((p) => p.title).join(", ")}` : ""}${any ? "" : date > today ? ", 눌러서 예매 남기기" : ", 기록 없음 — 눌러서 기록"}`}
                    aria-pressed={any ? picked === date : undefined}
                    className={`relative flex h-[4.25rem] min-w-0 flex-col items-center rounded-[10px] pt-1 ${titles.length > 1 ? "gap-0.5" : "gap-1"} @min-[560px]:max-lg:h-[4.75rem] lg:h-[clamp(2.75rem,calc((100dvh-29rem)/6),4.75rem)] ${
                      picked === date ? "bg-[#e0b75a]/12" : "hover:bg-foreground/[0.05]"
                    }`}
                  >
                    <span className={`relative text-xs tabular-nums ${date === today ? "font-extrabold text-[#e0b75a]" : any ? "font-semibold" : "font-medium text-muted"}`}>
                      {d}
                      {date === today && <TodayCircle className="pointer-events-none absolute left-1/2 top-1/2 h-[26px] w-[36px] -translate-x-1/2 -translate-y-1/2" />}
                    </span>
                    {list.length > 0 ? (
                      <span aria-hidden className={`relative flex items-center justify-center rounded-full bg-[#e0b75a] font-extrabold text-[#17130d] ${punch}`}>
                        {list.length > 1 && list.length}
                        {/* 스티커는 살짝 비뚤게 붙인 듯 */}
                        {top && <StarSticker className="pointer-events-none absolute -right-3 -top-2.5 h-[18px] w-[18px] rotate-12" />}
                        {badge && <HeartSticker className="pointer-events-none absolute -bottom-1.5 -left-3.5 h-[17px] w-[17px] -rotate-12" />}
                        {dayPlans.length > 0 && <span className="absolute -bottom-1 -right-1.5 h-2.5 w-2.5 rounded-full border-[1.5px] border-dashed border-[#e0b75a] bg-background" />}
                      </span>
                    ) : (
                      dayPlans.length > 0 && <span aria-hidden className="h-[22px] w-[22px] rounded-full border-[1.5px] border-dashed border-[#e0b75a]" />
                    )}
                    {/* 제목: 한 편이면 한 줄, 두 편 이상이면 작은 글씨로 두 줄 (본 공연은 진하게, 예매는 흐리게).
                        넓은 화면은 칸이 화면 높이에 맞춰 줄어드니 두 줄이 들어갈 만큼 높을 때(880px 넘게)만 */}
                    {titles.length > 0 && (
                      <span aria-hidden className={`flex w-full min-w-0 flex-col px-0.5 leading-tight @min-[560px]:px-1 lg:[@media(max-height:880px)]:hidden ${titles.length > 1 ? "text-[11px] @max-[559px]:text-[10px]" : "text-[11px]"}`}>
                        {titles.map((t, k) => (
                          <span key={k} className={`block truncate ${t.seen ? "font-semibold" : "text-muted"}`}>
                            {t.title}
                          </span>
                        ))}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}

        <p aria-hidden className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#e0b75a]" />본 날 (숫자는 편수)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full border-[1.5px] border-dashed border-[#e0b75a]" />예매한 날
          </span>
          <span className="flex items-center gap-1.5">
            <StarSticker className="h-4 w-4" />별 5개 준 날
          </span>
          <span className="flex items-center gap-1.5">
            <HeartSticker className="h-4 w-4" />기념 도장 날
          </span>
        </p>
      </SketchPaper>

      <div data-side className="lg:flex lg:max-h-[calc(100dvh-15rem)] lg:flex-col lg:overflow-y-auto lg:[scrollbar-width:thin]">
      <div className="hidden lg:block">{summary}</div>
      {/* 기록이 없는 달: 붉은 막과 텅 빈 객석 손그림 (public/diary/empty-month.webp, 원본 assets/diary-doodle/extras.html) */}
      {count === 0 && !picked && (
        <figure className="mt-5 rounded-2xl bg-foreground/[0.04] px-4 py-5 text-center lg:mt-4">
          {/* eslint-disable-next-line @next/next/no-img-element -- 작은 정적 손그림 (글자는 화면 글로) */}
          <img src="/diary/empty-month.webp" width={440} height={195} alt="" loading="lazy" className="mx-auto h-auto w-[220px]" />
          <figcaption className="mt-2">
            <span className="block text-sm font-semibold">객석이 비어 있어요</span>
            <span className="mt-0.5 block text-sm text-muted">이달 본 공연을 남기면 여기에 티켓이 쌓여요.</span>
          </figcaption>
          <button
            type="button"
            onClick={() => onAdd(ym === today.slice(0, 7) ? today : `${ym}-01`)}
            className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-[#e0b75a] hover:underline"
          >
            {ym > today.slice(0, 7) ? "이 달 예매 남기기" : "이 달 기록하기"}
          </button>
        </figure>
      )}

      {picked && (
        <section aria-label={`${dayLabel(picked)} 기록`} className="mt-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-muted">{dayLabel(picked)}</h3>
            <button type="button" onClick={() => onAdd(picked)} className="hit-44 text-sm font-semibold hover:underline">
              {picked > today ? "이 날 예매 하나 더" : "이 날 하나 더 기록"}
            </button>
          </div>
          <ul className="mt-2 flex flex-col gap-2">
            {pickedPlans.map((p) => (
              <li key={p.id}>
                <PlanRow p={p} today={today} onOpen={onOpenPlan} />
              </li>
            ))}
            {pickedList.map((e) => (
              <li key={e.id}>
                <EntryRow e={e} round={rounds.get(e.id) ?? 1} badge={badges.get(e.id)} fresh={fresh === e.id} onOpen={onOpen} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 이달의 티켓: 그달 기록을 날짜순으로 옆으로 넘긴다 */}
      {count > 0 && (
        <section aria-labelledby="month-tickets" className="mt-6">
          <div className="flex items-baseline justify-between">
            <h3 id="month-tickets" className="text-sm font-bold">
              이달의 티켓
            </h3>
            <span className="text-xs text-muted">
              날짜순<span className="lg:hidden"> · 옆으로 넘겨요</span>
            </span>
          </div>
          {/* 폰은 옆으로 넘기고, 넓은 화면 오른쪽 칸은 두 줄 격자 */}
          <ul className="-mx-4 mt-2 flex snap-x gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] lg:mx-0 lg:grid lg:grid-cols-2 lg:overflow-visible lg:px-0">
            {month.list.map((e) => {
              const [, mm, dd] = e.date.split("-");
              return (
                <li key={e.id} className="w-28 shrink-0 snap-start lg:w-auto">
                  <button type="button" onClick={() => onOpen(e)} className="block w-full rounded-xl text-left transition-[filter] hover:brightness-125">
                    <div className="relative rounded-xl bg-[#17130d] p-2" style={sideHoles(34)}>
                      <div className="h-24 overflow-hidden rounded-md">
                        <Poster e={e} size="lg" />
                      </div>
                      {month.cover?.id === e.id && (
                        // 포스터 아래 가장자리를 가로지르는 띠 (손그림 포스터에는 글자가 없어 절취선만 가려진다 — 제목은 카드 아래에)
                        <span className="absolute inset-x-2 top-[76px] flex h-7 items-center justify-center rounded-b-md bg-[#17130d] text-[11px] font-bold text-[#e0b75a]">이달의 한 편</span>
                      )}
                      <p className="mt-1.5 truncate text-[13px] font-bold">{e.title}</p>
                      <div className="mt-1.5 flex items-baseline justify-between border-t-[1.5px] border-dashed border-[#e0b75a]/30 pt-1">
                        <span className="font-[family-name:var(--font-ticket)] text-lg leading-none tabular-nums">{Number(dd)}</span>
                        <span className="text-[11px] tabular-nums text-muted">
                          {mm}.{dd} · {rounds.get(e.id) ?? 1}회차
                        </span>
                      </div>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      </div>
    </div>
  );
}
