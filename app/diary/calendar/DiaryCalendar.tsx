"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { byDate, entryColor, monthCells, type DiaryEntry, type DiaryPlan } from "@/app/lib/diary-stats";
import { PageHead, useDiaryPage } from "../DiaryShell";
import { dayLabel, EntryRow, PlanRow, Poster, Stars } from "../parts";

export function DiaryCalendar() {
  const { entries, rounds, badges, fresh, plans, today, open } = useDiaryPage();
  return (
    <>
      <PageHead title="달력" desc="본 날엔 작품 제목이, 예매한 날엔 점선으로 예매가 적혀요. 빈 날을 누르면 그날로 기록하거나 예매를 남겨요." />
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

// 달력: 맨 위는 이달의 한 편(표지), 본 날은 색 점과 제목(별점 있으면 ★, 글자는 늘 읽히는 밝은 색), 누르면 그날 기록.
// 칸이 작은 폰에서는 두 편까지 적고 나머지는 '+n'
// (기록이 없는 날은 그날로 새 기록, 기록 있는 날은 칸 위쪽에 옅은 절취선)
// 앞으로는 6달 뒤까지 넘길 수 있다 (예매한 공연)
const AHEAD_MONTHS = 6;

function Calendar({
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
  const count = cells.reduce((n, c) => n + (c ? (days.get(c)?.length ?? 0) : 0), 0);
  const pickedList = picked ? (days.get(picked) ?? []) : [];
  const pickedPlans = picked ? (planDays.get(picked) ?? []) : [];
  // 월별 표지: 이달 기록 중 별점 높은 것(같으면 최근 본 것)부터
  const cover = useMemo(() => {
    const monthly = entries.filter((e) => e.date.startsWith(ym));
    return [...monthly].sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1) || b.date.localeCompare(a.date))[0];
  }, [entries, ym]);

  return (
    <div className="mt-6">
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => move(-1)} aria-label="지난달" className="hit-44 rounded-lg p-1.5 text-muted hover:text-foreground">
          <ChevronLeft className="h-5 w-5" />
        </button>
        <h3 className="font-bold">
          {y}년 {m}월 <span className="font-medium text-muted">· {count}번</span>
        </h3>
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

      {cover && (
        <div className="mt-3 flex items-center gap-3 rounded-xl bg-foreground/[0.04] p-2.5">
          <Poster e={cover} />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold text-muted">이달의 한 편</p>
            <p className="truncate font-bold leading-tight">{cover.title}</p>
            {cover.memo ? (
              <p className="truncate text-xs text-muted">“{cover.memo}”</p>
            ) : (
              cover.rating !== undefined && <Stars rating={cover.rating} className="mt-0.5" />
            )}
          </div>
        </div>
      )}

      <div className="mt-2 grid grid-cols-7 gap-1 text-center text-xs text-muted" aria-hidden>
        {"일월화수목금토".split("").map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((date, i) => {
          if (!date) return <span key={i} />;
          const list = days.get(date) ?? [];
          const dayPlans = planDays.get(date) ?? [];
          const any = list.length + dayPlans.length;
          const d = Number(date.slice(8));
          return (
            <button
              key={date}
              type="button"
              onClick={() => (any ? setPicked(date === picked ? null : date) : onAdd(date))}
              aria-label={`${dayLabel(date)}${list.length ? `, ${list.length}번 관람 · ${list.map((e) => e.title).join(", ")}` : ""}${dayPlans.length ? `, 예매 ${dayPlans.map((p) => p.title).join(", ")}` : ""}${any ? "" : date > today ? ", 눌러서 예매 남기기" : ", 기록 없음 — 눌러서 기록"}`}
              aria-pressed={any ? picked === date : undefined}
              className={`relative flex aspect-square flex-col gap-0.5 overflow-hidden rounded-md p-1 text-left disabled:opacity-30 ${
                any ? "border-t border-dashed border-foreground/15" : "bg-foreground/[0.03] hover:bg-foreground/[0.07]"
              } ${picked === date ? "ring-2 ring-accent" : ""} ${date === today ? "outline outline-1 outline-foreground/40" : ""}`}
            >
              <span className={`text-[11px] font-semibold ${any ? "" : "text-muted"}`}>{d}</span>
              {list.map((e, n) => (
                <span
                  key={e.id}
                  className={`min-w-0 items-center gap-1 text-[11px] font-medium leading-tight text-foreground/90 ${n >= 2 ? "hidden sm:flex" : "flex"}`}
                >
                  <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: entryColor(e) }} />
                  <span className="truncate">{e.title}</span>
                  {e.rating !== undefined && <span aria-hidden className="shrink-0 text-warn">★</span>}
                </span>
              ))}
              {/* 예매: 금빛 점선 동그라미 + 흐린 제목 (본 기록과 구별) */}
              {dayPlans.map((p, n) => (
                <span
                  key={p.id}
                  className={`min-w-0 items-center gap-1 text-[11px] font-medium leading-tight text-[#e0b75a] ${list.length + n >= 2 ? "hidden sm:flex" : "flex"}`}
                >
                  <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full border border-dashed border-[#e0b75a]" />
                  <span className="truncate">{p.title}</span>
                </span>
              ))}
              {any > 2 && (
                <span aria-hidden className="text-[11px] font-semibold leading-tight text-muted sm:hidden">
                  +{any - 2}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {picked && (
        <section aria-label={`${dayLabel(picked)} 기록`} className="mt-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold text-muted">{dayLabel(picked)}</h4>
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
    </div>
  );
}
