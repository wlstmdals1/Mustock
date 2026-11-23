"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { byDate, monthCells, type DiaryEntry } from "@/app/lib/diary-stats";
import { CATEGORY_COLOR } from "@/app/lib/data";
import { PageHead, useDiaryPage } from "../DiaryShell";
import { dayLabel, EntryRow } from "../parts";

export function DiaryCalendar() {
  const { entries, rounds, today, open } = useDiaryPage();
  return (
    <>
      <PageHead title="달력" desc="본 날이 작품 분야 색으로 칠해지고 제목이 보여요. 빈 날을 누르면 그날로 기록해요." />
      <Calendar entries={entries} rounds={rounds} today={today} onOpen={(entry) => open({ entry })} onAdd={(date) => open({ date })} />
    </>
  );
}

// 달력: 본 날은 분야 색 바탕에 제목, 누르면 그날 기록 (기록이 없는 날은 그날로 새 기록)
function Calendar({
  entries,
  rounds,
  today,
  onOpen,
  onAdd,
}: {
  entries: DiaryEntry[];
  rounds: Map<string, number>;
  today: string;
  onOpen: (e: DiaryEntry) => void;
  onAdd: (date: string) => void;
}) {
  const [ym, setYm] = useState(() => today.slice(0, 7));
  const [picked, setPicked] = useState<string | null>(null);
  const [y, m] = ym.split("-").map(Number);
  const cells = monthCells(y, m);
  const days = useMemo(() => byDate(entries), [entries]);
  const move = (delta: number) => {
    const d = new Date(Date.UTC(y, m - 1 + delta, 1));
    setYm(d.toISOString().slice(0, 7));
    setPicked(null);
  };
  const count = cells.reduce((n, c) => n + (c ? (days.get(c)?.length ?? 0) : 0), 0);
  const pickedList = picked ? (days.get(picked) ?? []) : [];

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
          disabled={ym >= today.slice(0, 7)}
          aria-label="다음 달"
          className="hit-44 rounded-lg p-1.5 text-muted hover:text-foreground disabled:opacity-30"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>
      <div className="mt-2 grid grid-cols-7 gap-1 text-center text-xs text-muted" aria-hidden>
        {"일월화수목금토".split("").map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((date, i) => {
          if (!date) return <span key={i} />;
          const list = days.get(date) ?? [];
          const last = list[list.length - 1];
          const future = date > today;
          const d = Number(date.slice(8));
          const color = last ? CATEGORY_COLOR[last.category] : undefined;
          return (
            <button
              key={date}
              type="button"
              disabled={future}
              onClick={() => (list.length ? setPicked(date === picked ? null : date) : onAdd(date))}
              aria-label={`${dayLabel(date)}${last ? `, ${list.length}번 관람 · ${last.title}` : ", 기록 없음 — 눌러서 기록"}`}
              aria-pressed={list.length ? picked === date : undefined}
              style={color ? { backgroundColor: `${color}30` } : undefined}
              className={`relative flex aspect-square flex-col gap-0.5 overflow-hidden rounded-md p-1 text-left disabled:opacity-30 ${
                list.length ? "" : "bg-foreground/[0.03] hover:bg-foreground/[0.07]"
              } ${picked === date ? "ring-2 ring-accent" : ""} ${date === today ? "outline outline-1 outline-foreground/40" : ""}`}
            >
              <span className={`text-[11px] font-semibold ${color ? "" : "text-muted"}`} style={color ? { color } : undefined}>
                {d}
              </span>
              {last && (
                <span className="line-clamp-2 break-words text-[11px] font-medium leading-tight" style={{ color }}>
                  {last.title}
                </span>
              )}
              {list.length > 1 && (
                <span className="absolute bottom-0.5 right-1 text-[10px] font-bold" style={{ color }}>
                  +{list.length - 1}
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
            <button type="button" onClick={() => onAdd(picked)} className="text-sm font-semibold hover:underline">
              이 날 하나 더 기록
            </button>
          </div>
          <ul className="mt-2 flex flex-col gap-2">
            {pickedList.map((e) => (
              <li key={e.id}>
                <EntryRow e={e} round={rounds.get(e.id) ?? 1} onOpen={onOpen} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
