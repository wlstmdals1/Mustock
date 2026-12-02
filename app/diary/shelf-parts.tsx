"use client";

import { useMemo } from "react";
import { Check, Download, FileUp, Search, X } from "lucide-react";
import { challenges, type Challenge, type DiaryEntry } from "@/app/lib/diary-stats";
import { csvFileName, diaryCsv } from "@/app/lib/diary-export";

// 한 달 다이어리(Notebook.tsx)의 책장·뒷장이 쓰는 조각: 내 기록 찾기 · 시즌 도전 · 기록 옮기기

// 내 기록 찾기: 작품 이름·배우·공연장·좌석·메모 (모든 해). 찾은 개수는 화면 읽기 프로그램에도 알린다
export function SearchBox({ query, setQuery, count }: { query: string; setQuery: (q: string) => void; count: number | null }) {
  return (
    <div className="mt-6">
      <div role="search" className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="작품·배우·공연장으로 찾기"
          aria-label="내 기록 찾기"
          enterKeyHint="search"
          className="h-11 w-full rounded-xl border border-foreground/15 bg-transparent pl-9 pr-11 text-base outline-none focus:border-foreground/40 [&::-webkit-search-cancel-button]:appearance-none"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label="검색어 지우기"
            className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center text-muted hover:text-foreground"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        )}
      </div>
      {/* 0건이면 아래 안내가 대신 말하므로 화면에는 숨기고 화면 읽기 프로그램에만 알린다 */}
      <p role="status" className={count ? "mt-2 text-sm text-muted" : "sr-only"}>
        {count === null ? "" : count ? `모든 해에서 ${count}건 찾았어요` : "맞는 기록이 없어요"}
      </p>
    </div>
  );
}

// 시즌 도전: 이번 계절·올해의 정해진 목표를 도장판처럼 (채우면 금빛 도장이 비스듬히 찍힌다, 회전문 도장판과 같은 단계).
// 기록에서 바로 세고 따로 저장하지 않는다 (diary-stats.ts challenges)
export function SeasonChallenges({ entries, today }: { entries: DiaryEntry[]; today: string }) {
  const c = useMemo(() => challenges(entries, today), [entries, today]);
  const done = [...c.seasonal, ...c.yearly].filter((x) => x.done).length;
  const [, em, ed] = c.seasonEnd.split("-").map(Number);
  return (
    <section aria-labelledby="challenge-h" className="mt-6 rounded-2xl border border-foreground/10 p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 id="challenge-h" className="font-bold">
          시즌 도전
        </h2>
        <p className="text-sm tabular-nums text-muted">6개 중 {done}개 달성</p>
      </div>
      <ChallengeRow label={`${c.season} 시즌 · ${em}월 ${ed}일까지`} list={c.seasonal} />
      <ChallengeRow label={`${c.year}년 · 12월 31일까지`} list={c.yearly} />
    </section>
  );
}

function ChallengeRow({ label, list }: { label: string; list: Challenge[] }) {
  return (
    <>
      <h3 className="mt-4 text-xs font-semibold text-muted">{label}</h3>
      <ul className="mt-2 grid grid-cols-3 gap-2">
        {list.map((x) => (
          <li key={x.id} className="flex flex-col items-center text-center">
            <span
              aria-hidden
              className={`flex h-14 w-14 items-center justify-center rounded-full text-sm font-bold tabular-nums ${
                x.done
                  ? "-rotate-6 bg-[#e0b75a] text-[#17130d]"
                  : x.progress > 0
                    ? "border-2 border-[#e0b75a]/70 text-[#e0b75a]"
                    : "border-2 border-dashed border-foreground/20 text-muted"
              }`}
            >
              {x.done ? <Check className="h-6 w-6" strokeWidth={3} /> : `${x.progress}/${x.goal}`}
            </span>
            <span className="mt-1.5 text-[13px] font-semibold leading-tight">{x.title}</span>
            <span className="sr-only">{x.done ? "달성" : `${x.goal} 중 ${x.progress}`}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

// 기록 옮기기: 다른 곳에 적어 둔 기록 가져오기(ImportSheet) · 내 기록 전체를 CSV 파일로 (엑셀·구글 시트에서 열린다).
// 내보내기는 브라우저 안에서 만들어 바로 내려받고, 서버로 보내지 않는다
export function MoveRow({ entries, today, onImport }: { entries: DiaryEntry[]; today: string; onImport: () => void }) {
  const download = () => {
    const url = URL.createObjectURL(new Blob([diaryCsv(entries)], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = csvFileName(today);
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <section aria-label="기록 옮기기" className="mt-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-foreground/[0.03] p-4">
      <p className="text-sm text-muted">
        다른 곳에 적어 둔 기록을 가져오거나, 모든 해의 기록 {entries.length}건을 엑셀에서 여는 CSV 파일로 내려받아요.
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onImport}
          className="flex h-10 items-center gap-1.5 rounded-xl border border-foreground/15 px-4 text-sm font-semibold hover:bg-foreground/[0.06] pointer-coarse:h-11"
        >
          <FileUp className="h-4 w-4" aria-hidden />
          기록 가져오기
        </button>
        <button
          type="button"
          onClick={download}
          className="flex h-10 items-center gap-1.5 rounded-xl border border-foreground/15 px-4 text-sm font-semibold hover:bg-foreground/[0.06] pointer-coarse:h-11"
        >
          <Download className="h-4 w-4" aria-hidden />
          기록 내보내기
        </button>
      </div>
    </section>
  );
}
