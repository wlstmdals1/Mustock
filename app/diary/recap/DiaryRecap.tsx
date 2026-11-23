"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Download, ImageIcon, Share2, X } from "lucide-react";
import { Sheet } from "@/app/components/Sheet";
import { useAuth } from "@/app/lib/auth-context";
import { makeRecapImage } from "@/app/lib/diary";
import { recapYear, yearRecap, type DiaryEntry, type YearRecap } from "@/app/lib/diary-stats";
import { toCard } from "@/app/lib/diary-recap";
import { CATEGORY_COLOR } from "@/app/lib/data";
import { won } from "@/app/lib/format";
import { PageHead, useDiaryPage } from "../DiaryShell";
import { dayLabel, Poster, Stars } from "../parts";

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
        <Recap r={r} />
      )}
    </>
  );
}

function Recap({ r }: { r: YearRecap }) {
  const [sharing, setSharing] = useState(false);
  return (
    <>
      <section
        aria-label="한 해 요약"
        className="mt-4 rounded-3xl border border-foreground/10 bg-[linear-gradient(160deg,rgb(224_183_90/0.16),rgb(224_183_90/0.04)_45%,transparent_70%)] p-6"
      >
        <p className="text-sm font-semibold text-[#e0b75a]">{r.year}년, 나는</p>
        <p className="mt-1">
          <span className="text-6xl font-extrabold tabular-nums tracking-tight">{r.count}</span>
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
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: CATEGORY_COLOR[c] }} aria-hidden />
                {c} <span className="font-semibold tabular-nums">{r.byCategory[c]}</span>
              </li>
            ))}
        </ul>
        <button
          type="button"
          onClick={() => setSharing(true)}
          className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-accent font-semibold text-background hover:opacity-90"
        >
          <ImageIcon className="h-4 w-4" aria-hidden />
          결산 그림으로 저장·공유
        </button>
      </section>

      <div className="mt-4 grid gap-3 @page-md:grid-cols-2">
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

      <MonthBars r={r} />

      {sharing && <ShareSheet r={r} onClose={() => setSharing(false)} />}
    </>
  );
}

function Highlight({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-foreground/10 p-4">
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
        {r.busiestMonth && <span className="ml-1.5 text-foreground">· 가장 바빴던 달 {r.busiestMonth.month}월</span>}
      </h3>
      <div className="mt-6 flex h-36 items-end gap-0.5" aria-hidden onPointerLeave={() => setOn(null)}>
        {r.months.map((n, i) => {
          const peak = r.busiestMonth?.month === i + 1;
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

// 결산 그림: 서버가 그린 PNG 를 미리 보여 주고 저장·공유 (폰은 공유 창으로 인스타그램 스토리 등에 바로)
function ShareSheet({ r, onClose }: { r: YearRecap; onClose: () => void }) {
  const { user } = useAuth();
  const [showName, setShowName] = useState(true);
  const name = user && user.provider !== "guest" && showName ? user.name : undefined;
  const [state, setState] = useState<{ key: string; url?: string; file?: File; error?: string } | null>(null);
  // 그림에 들어가는 값 그대로를 열쇠로: 다른 기기에서 일지가 바뀌어 결산 객체가 새로 만들어져도
  // 그림 값이 같으면 다시 그리지 않고(서버 요청·깨진 미리보기 없음), 달라지면 그때 새로 그린다
  const card = useMemo(() => toCard(r, name), [r, name]);
  const key = JSON.stringify(card);

  useEffect(() => {
    let alive = true;
    let url: string | undefined;
    makeRecapImage(JSON.parse(key))
      .then((blob) => {
        if (!alive) return;
        url = URL.createObjectURL(blob);
        setState({ key, url, file: new File([blob], `뮤즈다이어리-${r.year}-결산.png`, { type: "image/png" }) });
      })
      .catch(() => alive && setState({ key, error: "그림을 만들지 못했어요. 잠시 후 다시 시도해 주세요." }));
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
    // r.year 는 key 에 들어 있다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const ready = state?.key === key ? state : null;
  const canShare = Boolean(ready?.file && typeof navigator !== "undefined" && navigator.canShare?.({ files: [ready.file] }));

  const share = async () => {
    if (!ready?.file) return;
    try {
      await navigator.share({ files: [ready.file], title: `${r.year}년 나의 객석` });
    } catch {
      // 공유 창을 닫은 경우 — 그대로 둔다
    }
  };

  return (
    <Sheet label="결산 그림" onClose={onClose} center="sm">
      <div className="rounded-t-2xl bg-background px-4 pb-5 pt-3 sm:rounded-2xl">
        <div className="flex items-center justify-between">
          <h2 className="font-bold">{r.year}년 결산 그림</h2>
          <button type="button" onClick={onClose} aria-label="닫기" className="hit-44 -mr-2 rounded-lg p-2 text-muted hover:text-foreground">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="mx-auto mt-3 flex aspect-[9/16] max-h-[55dvh] items-center justify-center overflow-hidden rounded-2xl bg-foreground/[0.04]">
          {ready?.url ? (
            // eslint-disable-next-line @next/next/no-img-element -- 방금 만든 그림(blob 주소)
            <img src={ready.url} alt={`${r.year}년 관람 결산 그림: ${r.count}번 관람`} className="h-full w-full object-contain" />
          ) : ready?.error ? (
            <p role="alert" className="px-6 text-center text-sm text-danger">
              {ready.error}
            </p>
          ) : (
            <p role="status" className="text-sm text-muted">그림을 만드는 중…</p>
          )}
        </div>
        {user && user.provider !== "guest" && (
          <label className="mt-3 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={showName} onChange={(e) => setShowName(e.target.checked)} className="h-4 w-4" />
            그림에 내 이름({user.name}) 넣기
          </label>
        )}
        <p className="mt-2 text-xs text-muted">그림은 저장되지 않아요. 좌석·메모·날짜는 들어가지 않아요.</p>
        <div className="mt-4 flex gap-2">
          <a
            href={ready?.url}
            download={ready?.file?.name}
            aria-disabled={!ready?.url}
            className={`flex h-12 flex-1 items-center justify-center gap-1.5 rounded-xl border border-foreground/15 font-semibold ${
              ready?.url ? "hover:bg-foreground/[0.06]" : "pointer-events-none opacity-40"
            }`}
          >
            <Download className="h-4 w-4" aria-hidden />
            저장
          </a>
          {canShare && (
            <button type="button" onClick={share} className="flex h-12 flex-1 items-center justify-center gap-1.5 rounded-xl bg-accent font-semibold text-background hover:opacity-90">
              <Share2 className="h-4 w-4" aria-hidden />
              공유
            </button>
          )}
        </div>
      </div>
    </Sheet>
  );
}
