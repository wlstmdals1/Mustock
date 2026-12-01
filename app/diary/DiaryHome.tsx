"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Check, ChevronLeft, ChevronRight, Download, FileUp, Search, X } from "lucide-react";
import { challenges, DIARY_CATEGORY_COLOR, onThisDay, searchEntries, sortPlans, sortRecent, summarize, type Challenge, type DiaryEntry, type DiaryPlan } from "@/app/lib/diary-stats";
import { won } from "@/app/lib/format";
import { csvFileName, diaryCsv } from "@/app/lib/diary-export";
import { PageHead, useDiaryPage } from "./DiaryShell";
import { dayLabel, EntryRow, monthLabel, PlanRow } from "./parts";
import { DiarySample } from "@/app/components/DiarySample";
import { ImportSheet } from "./ImportSheet";

// 내 일지: 한 해 요약 + 그해 기록 (월별). 검색하면 모든 해에서 찾은 기록 (연·월별)
export function DiaryHome() {
  const { entries, rounds, badges, fresh, plans, today, open } = useDiaryPage();
  const thisYear = Number(today.slice(0, 4));
  const [year, setYear] = useState(thisYear);
  const [query, setQuery] = useState("");
  const found = useMemo(() => searchEntries(entries, query), [entries, query]);
  const searching = query.trim().length > 0;
  const [importing, setImporting] = useState(false);
  const started = entries.length > 0 || plans.length > 0;
  return (
    <>
      <PageHead title="내 일지" desc="본 영화·뮤지컬·연극을 기록하고 몇 번째 관람인지 세어 드려요." />
      {/* 넓은 화면(lg)은 두 칸: 오른쪽에 예매·1년 전 오늘·올해 요약·시즌 도전(목록을 내려도 따라온다), 왼쪽에 검색·기록 목록.
          폰은 한 줄로 그 순서 그대로 (오른쪽 칸을 먼저 둔다). 기록도 예매도 없는 처음 화면은 한 줄 그대로 */}
      <div {...(started && { "data-wide": "" })} className={started ? "lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-x-8" : ""}>
      <aside aria-label="한눈에 보기" className={started ? "lg:sticky lg:top-24 lg:col-start-2 lg:row-start-1 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto lg:pb-2 lg:[scrollbar-width:thin]" : ""}>
      {/* 기록도 예매도 없는 처음: 예매 안내·0 으로 가득한 요약을 건너뛰고 '첫 관람 기록하기'가 첫 화면에 보이게 */}
      {started && <Upcoming plans={plans} today={today} onOpen={(plan) => open({ plan })} onAdd={() => open({})} />}
      <OnThisDay entries={entries} today={today} rounds={rounds} badges={badges} onOpen={(entry) => open({ entry })} />
      {entries.length > 0 && (
        <div className="mt-6">
          <Summary entries={entries} year={year} setYear={setYear} thisYear={thisYear} />
        </div>
      )}
      {entries.length > 0 && <SeasonChallenges entries={entries} today={today} />}
      </aside>
      <div className={started ? "min-w-0 lg:col-start-1 lg:row-start-1" : ""}>
      {entries.length > 0 && <SearchBox query={query} setQuery={setQuery} count={searching ? found.length : null} />}
      {searching ? (
        found.length ? (
          <EntryList entries={found} rounds={rounds} badges={badges} fresh={fresh} year={year} first={false} allYears onOpen={(entry) => open({ entry })} onAdd={() => open({})} />
        ) : (
          <div className="mt-6 rounded-2xl bg-foreground/[0.04] px-4 py-8 text-center">
            <p className="text-sm text-muted">‘{query.trim()}’에 맞는 기록이 없어요. 띄어쓰기나 다른 이름으로 찾아보세요.</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <button type="button" onClick={() => setQuery("")} className="flex h-11 items-center rounded-xl border border-foreground/15 px-4 text-sm font-semibold hover:bg-foreground/[0.06]">
                검색어 지우기
              </button>
              <button type="button" onClick={() => open({})} className="flex h-11 items-center rounded-xl border border-foreground/15 px-4 text-sm font-semibold hover:bg-foreground/[0.06]">
                새로 기록하기
              </button>
            </div>
          </div>
        )
      ) : (
        <EntryList
          entries={entries.filter((e) => e.date.startsWith(String(year)))}
          rounds={rounds}
          badges={badges}
          fresh={fresh}
          year={year}
          first={entries.length === 0}
          onOpen={(entry) => open({ entry })}
          onAdd={() => open({})}
          onImport={() => setImporting(true)}
        />
      )}
      {entries.length > 0 && <MoveRow entries={entries} today={today} onImport={() => setImporting(true)} />}
      </div>
      </div>
      {importing && <ImportSheet entries={entries} today={today} onClose={() => setImporting(false)} />}
    </>
  );
}

// 예매한 공연: 맨 위에 (지난 예매는 '기록 남기기'로 먼저, 그다음 가까운 날부터). 하나도 없으면 한 줄 안내
function Upcoming({ plans, today, onOpen, onAdd }: { plans: DiaryPlan[]; today: string; onOpen: (p: DiaryPlan) => void; onAdd: () => void }) {
  const list = sortPlans(plans, today);
  if (!list.length) {
    return (
      <p className="mt-4 text-sm text-muted">
        예매해 둔 공연이 있나요?{" "}
        <button type="button" onClick={onAdd} className="hit-44 font-semibold text-[#e0b75a] hover:underline">
          관람일을 오늘 이후로 골라 남기면
        </button>{" "}
        D-day로 기다리다 그날 바로 기록할 수 있어요.
      </p>
    );
  }
  const shown = list.slice(0, 5);
  return (
    <section aria-labelledby="upcoming-title" className="mt-6">
      <h2 id="upcoming-title" className="text-sm font-semibold text-muted">
        예매한 공연 · {list.length}편
      </h2>
      <ul className="mt-2 flex flex-col gap-2">
        {shown.map((p) => (
          <li key={p.id}>
            <PlanRow p={p} today={today} onOpen={onOpen} />
          </li>
        ))}
      </ul>
      {list.length > shown.length && <p className="mt-2 text-xs text-muted">나머지 {list.length - shown.length}편은 달력에서 볼 수 있어요.</p>}
    </section>
  );
}

// '1년 전 오늘': 지난해들의 오늘 본 기록 (없으면 아무것도 그리지 않는다). 같은 해끼리 묶고 최근 해부터 3장까지
function OnThisDay({
  entries,
  today,
  rounds,
  badges,
  onOpen,
}: {
  entries: DiaryEntry[];
  today: string;
  rounds: Map<string, number>;
  badges: Map<string, string>;
  onOpen: (e: DiaryEntry) => void;
}) {
  const list = useMemo(() => onThisDay(entries, today).slice(0, 3), [entries, today]);
  if (!list.length) return null;
  const groups = [...new Set(list.map((x) => x.years))].map((years) => ({ years, items: list.filter((x) => x.years === years) }));
  return (
    <section aria-label="지난해 오늘 본 작품" className="mt-6 flex flex-col gap-4">
      {groups.map((g) => (
        <div key={g.years}>
          <h2 className="text-sm font-semibold text-[#e0b75a]">
            {g.years}년 전 오늘 <span className="font-normal text-muted">· {g.items[0].entry.date.slice(0, 4)}년 {dayLabel(g.items[0].entry.date)}</span>
          </h2>
          <ul className="mt-2 flex flex-col gap-2">
            {g.items.map(({ entry: e }) => (
              <li key={e.id}>
                <EntryRow e={e} round={rounds.get(e.id) ?? 1} badge={badges.get(e.id)} onOpen={onOpen} />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

// 내 기록 찾기: 작품 이름·배우·공연장·좌석·메모 (모든 해). 찾은 개수는 화면 읽기 프로그램에도 알린다
function SearchBox({ query, setQuery, count }: { query: string; setQuery: (q: string) => void; count: number | null }) {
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
function SeasonChallenges({ entries, today }: { entries: DiaryEntry[]; today: string }) {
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
function MoveRow({ entries, today, onImport }: { entries: DiaryEntry[]; today: string; onImport: () => void }) {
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

// 한 해 요약: 몇 편, 분야별, 티켓값, 가장 많이 본 작품
function Summary({
  entries,
  year,
  setYear,
  thisYear,
}: {
  entries: DiaryEntry[];
  year: number;
  setYear: (y: number) => void;
  thisYear: number;
}) {
  const s = summarize(entries, String(year));
  const firstYear = Math.min(thisYear, ...entries.map((e) => Number(e.date.slice(0, 4))).filter(Boolean));
  return (
    <section aria-label={`${year}년 요약`} className="rounded-2xl border border-foreground/10 p-5">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => setYear(year - 1)}
          disabled={year <= firstYear}
          aria-label="지난해"
          className="hit-44 rounded-lg p-1.5 text-muted hover:text-foreground disabled:opacity-30"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <h2 className="font-bold">{year}년의 객석</h2>
        <button
          type="button"
          onClick={() => setYear(year + 1)}
          disabled={year >= thisYear}
          aria-label="다음 해"
          className="hit-44 rounded-lg p-1.5 text-muted hover:text-foreground disabled:opacity-30"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>
      <p className="mt-3 text-center">
        <span className="text-4xl font-extrabold tabular-nums">{s.count}</span>
        <span className="ml-1 text-muted">번 관람</span>
      </p>
      <ul className="mt-3 flex justify-center gap-2 text-sm">
        {(["뮤지컬", "연극", "영화"] as const).map((c) => (
          <li key={c} className="flex items-center gap-1.5 rounded-full bg-foreground/[0.05] px-3 py-1">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: DIARY_CATEGORY_COLOR[c] }} aria-hidden />
            {c} <span className="font-semibold tabular-nums">{s.byCategory[c]}</span>
          </li>
        ))}
      </ul>
      <dl className="mt-4 grid grid-cols-3 gap-2 text-center text-sm">
        <div>
          <dt className="text-muted">작품 수</dt>
          <dd className="mt-0.5 font-semibold tabular-nums">{s.works}편</dd>
        </div>
        <div>
          <dt className="text-muted">티켓값</dt>
          <dd className="mt-0.5 font-semibold tabular-nums">{s.spent ? won(s.spent) : "–"}</dd>
        </div>
        <div>
          <dt className="text-muted">최다 관람</dt>
          <dd className="mt-0.5 truncate font-semibold">{s.topWork ? `${s.topWork.title} ${s.topWork.count}회` : "–"}</dd>
        </div>
      </dl>
      {s.count > 0 && (
        <Link
          href="/diary/recap"
          className="mt-4 flex h-11 items-center justify-center rounded-xl bg-foreground/[0.06] text-sm font-semibold hover:bg-foreground/[0.1]"
        >
          {year}년 결산 보기 · 그림으로 공유
        </Link>
      )}
      <Link href="/diary/book" className="mt-1 flex h-11 items-center justify-center text-sm font-semibold text-[#e0b75a] hover:underline">
        모은 티켓 {entries.length}장 티켓북으로 넘겨 보기
      </Link>
    </section>
  );
}

function EntryList({
  entries,
  rounds,
  badges,
  fresh,
  year,
  first,
  allYears = false,
  onOpen,
  onAdd,
  onImport,
}: {
  entries: DiaryEntry[];
  rounds: Map<string, number>;
  badges: Map<string, string>;
  fresh: string | null;
  year: number;
  first: boolean; // 기록이 하나도 없는 사람 (가입하고 처음)
  allYears?: boolean; // 검색 결과: 여러 해가 섞여 달 이름에 해를 붙인다
  onOpen: (e: DiaryEntry) => void;
  onAdd: () => void;
  onImport?: () => void; // 처음 온 사람: 다른 곳에 적어 둔 기록 가져오기
}) {
  const months = useMemo(() => {
    const map = new Map<string, DiaryEntry[]>();
    for (const e of sortRecent(entries)) {
      const k = e.date.slice(0, 7);
      map.set(k, [...(map.get(k) ?? []), e]);
    }
    return [...map];
  }, [entries]);

  // 처음 온 사람: 빈 스케치북 손그림(첫 화면 그림일기의 아이가 빼꼼 — assets/diary-doodle/extras.html)과 첫 기록 버튼
  if (first) {
    return (
      <div className="mt-6 rounded-2xl bg-foreground/[0.04] px-4 py-6 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element -- 한 장짜리 정적 손그림 (글자는 화면 글로) */}
        <img src="/diary/empty.webp" width={480} height={356} alt="" className="mx-auto h-auto w-[200px]" />
        <p className="mt-3 font-bold">아직 기록이 없어요</p>
        <p className="mt-1 text-sm text-muted">작품 이름과 날짜만 있으면 첫 티켓이 생겨요. 같은 작품을 또 보면 회차가 올라가요.</p>
        <button type="button" onClick={onAdd} className="mt-4 inline-flex h-11 items-center justify-center rounded-xl bg-accent px-6 font-semibold text-background hover:opacity-90">
          첫 관람 기록하기
        </button>
        {onImport && (
          <button type="button" onClick={onImport} className="mx-auto mt-1 flex min-h-11 items-center text-sm font-semibold text-[#e0b75a] hover:underline">
            다른 곳에 적어 둔 기록이 있다면 한꺼번에 가져오기
          </button>
        )}
        {/* 이렇게 남아요: 첫 티켓이 어떤 모양인지 */}
        <div className="mx-auto mt-5 max-w-sm text-left opacity-80">
          <DiarySample compact />
        </div>
      </div>
    );
  }
  // 빈 해: 어떤 티켓이 남는지 예시로 보여 주고 바로 기록하게 (제목만 적어도 된다)
  if (!entries.length) {
    return (
      <div className="mt-6 rounded-2xl bg-foreground/[0.03] p-5">
        <p className="text-sm text-muted">
          {year}년에 남긴 기록이 없어요. 작품 이름만 적어도 이런 티켓이 한 장 남고, 같은 작품을 또 보면 회차가 올라가요.
        </p>
        <div className="mt-4 opacity-80">
          <DiarySample compact />
        </div>
        <button type="button" onClick={onAdd} className="mt-4 flex h-11 w-full items-center justify-center rounded-xl bg-accent font-semibold text-background hover:opacity-90">
          첫 관람 기록하기
        </button>
      </div>
    );
  }
  return (
    <div className="mt-6 flex flex-col gap-6">
      {months.map(([ym, list]) => (
        <section key={ym} aria-label={`${allYears ? ym.slice(0, 4) : year}년 ${monthLabel(ym)}`}>
          <h3 className="text-sm font-semibold text-muted">
            {allYears && `${ym.slice(0, 4)}년 `}
            {monthLabel(ym)} · {list.length}번
          </h3>
          <ul className="mt-2 flex flex-col gap-2">
            {list.map((e) => (
              <li key={e.id}>
                <EntryRow e={e} round={rounds.get(e.id) ?? 1} badge={badges.get(e.id)} fresh={fresh === e.id} onOpen={onOpen} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
