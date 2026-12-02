"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, ImageIcon, Library, NotebookPen } from "lucide-react";
import { DIARY_CATEGORY_COLOR, recapYear, yearRecap, type DiaryEntry, type YearRecap } from "@/app/lib/diary-stats";
import { monthsLabel, toCard } from "@/app/lib/diary-recap";
import { won } from "@/app/lib/format";
import { PageHead, useDiaryPage } from "../DiaryShell";
import { dayLabel, Poster, Stars } from "../parts";
import { ShareImageSheet } from "../ShareImage";

const BAR = "#e0b75a"; // 다이어리 금빛 (한 가지 값만 그리는 막대라 한 색)

// 연말 결산: 한 해 동안 본 작품을 돌아보고, 스토리 비율 그림으로 저장·공유
export function DiaryRecap() {
  const { entries, today } = useDiaryPage();
  const thisYear = Number(today.slice(0, 4));
  const [year, setYear] = useState(() => recapYear(entries, today));
  const firstYear = Math.min(thisYear, ...entries.map((e) => Number(e.date.slice(0, 4))).filter(Boolean));
  const r = useMemo(() => yearRecap(entries, year), [entries, year]);

  return (
    <>
      <PageHead title="연말 결산" desc="한 해 동안 객석에서 보낸 시간을 돌아봐요." />
      {/* 다이어리로 돌아가기: 이번 달 다이어리를 바로 펼치거나, 책장으로 */}
      <nav aria-label="다이어리로 가기" className="mt-3 flex flex-wrap gap-2">
        <Link href="/diary?open=now" className="flex h-11 items-center gap-1.5 rounded-xl border border-foreground/15 px-4 text-sm font-semibold hover:bg-foreground/[0.06]">
          <NotebookPen className="h-4 w-4 text-[#e0b75a]" aria-hidden />
          이번 달 다이어리
        </Link>
        <Link href="/diary" className="flex h-11 items-center gap-1.5 rounded-xl border border-foreground/15 px-4 text-sm font-semibold hover:bg-foreground/[0.06]">
          <Library className="h-4 w-4 text-[#e0b75a]" aria-hidden />
          책장
        </Link>
      </nav>

      <div className="mt-6 flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => setYear(year - 1)}
          disabled={year <= firstYear}
          aria-label="지난해"
          className="hit-44 rounded-lg p-1.5 text-muted hover:text-foreground disabled:opacity-30"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <h2 className="text-lg font-bold tabular-nums">{year}년</h2>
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

      {r.count === 0 ? (
        <p className="mt-6 rounded-2xl bg-foreground/[0.04] py-12 text-center text-sm text-muted">{year}년에 남긴 기록이 없어요.</p>
      ) : (
        <Recap r={r} today={today} />
      )}
    </>
  );
}

function Recap({ r, today }: { r: YearRecap; today: string }) {
  // 올해 결산을 연중에 보면 아직 끝나지 않은 해라고 알려 준다 (숫자가 다 찬 결산처럼 읽히지 않게)
  const ongoing = today.startsWith(`${r.year}-`) && today.slice(5) !== "12-31";
  const [sharing, setSharing] = useState(false);
  // 넓은 화면(lg)은 두 칸: 왼쪽 한 해 요약 + 월별 막대, 오른쪽 하이라이트 — 스크롤 없이 한눈에. 폰은 요약 → 하이라이트 → 월별 순서 그대로.
  // 높이가 낮은 넓은 화면(820px 이하)은 큰 숫자·여백·막대 높이를 줄여 한 화면에
  return (
    <div data-wide className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-start lg:gap-x-4">
      <section
        aria-label="한 해 요약"
        className="mt-4 rounded-3xl lg:col-start-1 lg:row-start-1 border border-foreground/10 bg-[linear-gradient(160deg,rgb(224_183_90/0.16),rgb(224_183_90/0.04)_45%,transparent_70%)] p-6 lg:[@media(max-height:820px)]:p-5"
      >
        <p className="text-sm font-semibold text-[#e0b75a]">{r.year}년, 나는</p>
        {ongoing && (
          <p className="mt-0.5 text-xs text-muted">
            {Number(today.slice(5, 7))}월 {Number(today.slice(8, 10))}일까지의 기록이에요 · 12월 31일까지 이어져요
          </p>
        )}
        <p className="mt-1">
          <span className="text-6xl font-extrabold tabular-nums tracking-tight lg:[@media(max-height:820px)]:text-5xl">{r.count}</span>
          <span className="ml-1.5 text-2xl font-bold">번</span>
          <span className="ml-2 text-lg text-muted">객석에 앉았어요</span>
        </p>
        <p className="mt-2 text-[15px] text-muted">
          작품 {r.works}편 · 배우 {r.actors}명{r.repeatWorks > 0 && ` · 두 번 이상 본 작품 ${r.repeatWorks}편`}
        </p>
        <ul className="mt-4 flex flex-wrap gap-2 text-sm">
          {(["뮤지컬", "연극", "영화"] as const)
            .filter((c) => r.byCategory[c] > 0)
            .map((c) => (
              <li key={c} className="flex items-center gap-1.5 rounded-full bg-foreground/[0.07] px-3 py-1">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: DIARY_CATEGORY_COLOR[c] }} aria-hidden />
                {c} <span className="font-semibold tabular-nums">{r.byCategory[c]}</span>
              </li>
            ))}
        </ul>
        <button
          type="button"
          onClick={() => setSharing(true)}
          className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-accent font-semibold text-background hover:opacity-90 lg:[@media(max-height:820px)]:mt-4 lg:[@media(max-height:820px)]:h-11"
        >
          <ImageIcon className="h-4 w-4" aria-hidden />
          결산 그림으로 저장·공유
        </button>
      </section>

      <div className="mt-4 grid gap-3 @page-md:grid-cols-2 lg:col-start-2 lg:row-span-2 lg:row-start-1">
        {r.topWork && (
          <Highlight label={r.topWork.count >= 2 ? "가장 많이 본 작품" : "올해의 작품"}>
            <div className="flex items-center gap-3">
              <Poster e={r.topWork} />
              <div className="min-w-0">
                <p className="truncate text-lg font-bold">{r.topWork.title}</p>
                <p className="text-sm text-muted">
                  {r.topWork.category} · <span className="font-semibold text-foreground">{r.topWork.count}번</span>
                </p>
              </div>
            </div>
          </Highlight>
        )}
        {r.topActor && (
          <Highlight label="가장 많이 만난 배우">
            <p className="text-lg font-bold">
              {r.topActor.name} <span className="text-base font-semibold text-[#e0b75a]">{r.topActor.count}번</span>
            </p>
            <p className="mt-0.5 line-clamp-2 text-sm text-muted">{r.topActor.works.join(", ")}</p>
          </Highlight>
        )}
        {r.topVenue && (
          <Highlight label="가장 자주 간 곳">
            <p className="text-lg font-bold">
              {r.topVenue.name} <span className="text-base font-semibold text-[#e0b75a]">{r.topVenue.count}번</span>
            </p>
          </Highlight>
        )}
        {r.bestRated && (
          <Highlight label="가장 높은 별점">
            <div className="flex items-center gap-3">
              <Poster e={r.bestRated} />
              <div className="min-w-0">
                <p className="truncate text-lg font-bold">{r.bestRated.title}</p>
                <Stars rating={r.bestRated.rating} />
              </div>
            </div>
          </Highlight>
        )}
        {r.first && r.last && (
          <Highlight label="처음과 마지막">
            <FirstLast label="처음" e={r.first} />
            {r.first.id !== r.last.id && <FirstLast label="마지막" e={r.last} />}
          </Highlight>
        )}
        {r.priced > 0 && (
          <Highlight label="티켓에 쓴 돈">
            <p className="text-lg font-bold tabular-nums">{won(r.spent)}</p>
            <p className="text-sm text-muted">
              티켓값을 적은 {r.priced}번 · 한 번에 평균 {won(r.spent / r.priced)}
            </p>
          </Highlight>
        )}
      </div>

      <div className="lg:col-start-1 lg:row-start-2">
        <MonthBars r={r} />
      </div>

      {sharing && <ShareSheet r={r} onClose={() => setSharing(false)} />}
    </div>
  );
}

function Highlight({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-foreground/10 p-4 lg:[@media(max-height:820px)]:p-3">
      <h3 className="text-sm font-medium text-muted">{label}</h3>
      <div className="mt-2">{children}</div>
    </section>
  );
}

function FirstLast({ label, e }: { label: string; e: DiaryEntry }) {
  return (
    <p className="flex gap-2 text-[15px]">
      <span className="w-12 shrink-0 text-muted">{label}</span>
      <span className="min-w-0 truncate">
        <span className="font-semibold">{e.title}</span> <span className="text-sm text-muted">{dayLabel(e.date)}</span>
      </span>
    </p>
  );
}

// 달마다 관람 횟수: 한 가지 값이라 한 색, 가장 많은 달에만 숫자, 막대에 올리거나 누르면 그 달 숫자 (화면 읽기용 표는 따로)
function MonthBars({ r }: { r: YearRecap }) {
  const max = Math.max(1, ...r.months);
  const [on, setOn] = useState<number | null>(null);
  return (
    <section aria-labelledby="month-bars" className="mt-4 rounded-2xl border border-foreground/10 p-4">
      <h3 id="month-bars" className="text-sm font-medium text-muted">
        달마다 관람 횟수
        {r.busiestMonth && <span className="ml-1.5 text-foreground">· 가장 바빴던 달 {monthsLabel(r.busiestMonth.months)}</span>}
      </h3>
      <div className="mt-6 flex h-36 items-end gap-0.5 lg:[@media(max-height:820px)]:mt-4 lg:[@media(max-height:820px)]:h-20" aria-hidden onPointerLeave={() => setOn(null)}>
        {r.months.map((n, i) => {
          const peak = r.busiestMonth?.months.includes(i + 1) ?? false;
          const show = on === i || (on === null && peak);
          return (
            <div
              key={i}
              className="relative flex h-full flex-1 cursor-default items-end justify-center"
              onPointerEnter={() => setOn(i)}
              onClick={() => setOn(i)}
            >
              {show && n > 0 && (
                <span className="absolute text-xs font-semibold tabular-nums" style={{ bottom: `calc(${Math.max(4, (n / max) * 100)}% + 4px)` }}>
                  {n}
                </span>
              )}
              <div
                className="w-full max-w-7 rounded-t transition-opacity"
                style={{ height: n ? `${Math.max(4, (n / max) * 100)}%` : 2, backgroundColor: n ? BAR : "rgb(255 255 255 / 0.1)", opacity: on === null || on === i ? 1 : 0.5 }}
              />
            </div>
          );
        })}
      </div>
      <div className="mt-1.5 flex gap-0.5 text-center text-[11px] text-muted" aria-hidden>
        {r.months.map((_, i) => (
          <span key={i} className="flex-1">
            {i + 1}
          </span>
        ))}
      </div>
      <table className="sr-only">
        <caption>{r.year}년 달마다 관람 횟수</caption>
        <tbody>
          {r.months.map((n, i) => (
            <tr key={i}>
              <th scope="row">{i + 1}월</th>
              <td>{n}번</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

// 결산 그림: 서버가 그린 PNG 를 미리 보여 주고 저장·공유 (ShareImage.tsx)
function ShareSheet({ r, onClose }: { r: YearRecap; onClose: () => void }) {
  return (
    <ShareImageSheet
      kind="recap"
      heading={`${r.year}년 결산 그림`}
      alt={`${r.year}년 관람 결산 그림: ${r.count}번 관람`}
      fileName={`뮤즈다이어리-${r.year}-결산.png`}
      shareTitle={`${r.year}년 나의 객석`}
      card={(name) => toCard(r, name)}
      note="그림은 저장되지 않아요. 좌석·메모·날짜는 들어가지 않아요."
      onClose={onClose}
    />
  );
}
