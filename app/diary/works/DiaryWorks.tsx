"use client";

import { useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
import { perWork, type DiaryCategory, type WorkGroup } from "@/app/lib/diary-stats";
import { PageHead, useDiaryPage } from "../DiaryShell";
import { EntryRow, Poster } from "../parts";

const FILTERS: (DiaryCategory | "전체")[] = ["전체", "뮤지컬", "연극", "영화"];
const dot = (date: string) => date.replaceAll("-", ".");

// 작품별: 작품마다 몇 번 봤는지, 처음·마지막 관람, 본 배우 (회전문 관객용)
export function DiaryWorks() {
  const { entries, rounds, open } = useDiaryPage();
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
              <WorkCard w={w} rounds={rounds} onOpen={(entry) => open({ entry })} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function WorkCard({ w, rounds, onOpen }: { w: WorkGroup; rounds: Map<string, number>; onOpen: Parameters<typeof EntryRow>[0]["onOpen"] }) {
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
      {expanded && (
        <ul className="flex flex-col gap-2 border-t border-foreground/10 p-3" aria-label={`${w.title} 관람 기록`}>
          {w.entries.map((e) => (
            <li key={e.id}>
              <EntryRow e={e} round={rounds.get(e.id) ?? 1} onOpen={onOpen} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
