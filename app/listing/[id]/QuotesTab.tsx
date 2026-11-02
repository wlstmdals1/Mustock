"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import type { Listing } from "@/app/lib/data";
import { useMarket, type Live } from "@/app/lib/market";
import { groupDigits } from "@/app/lib/format";
import { useMoney } from "@/app/lib/currency";
import { dateText, dayRows, tickRows, timeText } from "@/app/lib/quotes";
import { Term } from "@/app/components/Term";

type Mode = "tick" | "day";

const tone = (v: number) => (v > 0 ? "text-up" : v < 0 ? "text-down" : "");
const signedNum = (v: number, num: (n: number) => string) => `${v > 0 ? "▲" : v < 0 ? "▼" : ""}${num(Math.abs(v))}`;
const pctText = (v: number) => `${v > 0 ? "+" : ""}${v.toFixed(2)}%`;

const noSubscribe = () => () => {};

// 시세 창: 차트 아래 늘 보이는 패널.
// 체결 시각이 '지금' 기준이라 서버 렌더와 어긋나지 않게 브라우저에서만 표를 그린다.
// controls: 제목 옆 버튼 (차트·호가 화면에서 창 닫기·추가)
export function QuotesPanel({ listing, controls }: { listing: Listing; controls?: ReactNode }) {
  const { lives } = useMarket();
  const live = lives[listing.id];
  const mounted = useSyncExternalStore(noSubscribe, () => true, () => false);

  return (
    <section className="group/panel flex flex-col rounded-2xl border border-foreground/10 @page-xl:min-h-0 @page-xl:flex-1">
      <div className="flex h-12 shrink-0 items-center gap-1 border-b border-foreground/10 px-5">
        <h2 className="text-sm font-semibold">거래 기록</h2>
        {controls}
      </div>
      <div className="flex flex-col p-5 [scrollbar-width:thin] @page-xl:min-h-0 @page-xl:flex-1 @page-xl:overflow-y-auto">
        {mounted && live ? (
          <QuotesTab listing={listing} live={live} />
        ) : (
          <p className="py-10 text-center text-sm text-muted">불러오는 중…</p>
        )}
      </div>
    </section>
  );
}

// 시세: 실시간(체결별)·일별 — 체결가·체결량·등락률·거래량·시간
export function QuotesTab({ listing, live }: { listing: Listing; live: Live }) {
  const [mode, setMode] = useState<Mode>("tick");
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-between gap-2">
        <div className="flex rounded-lg bg-foreground/[0.05] p-0.5 text-sm">
          {(["tick", "day"] as Mode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              aria-pressed={mode === m}
              className={`rounded-md px-3 py-1 font-medium ${mode === m ? "bg-background shadow-sm" : "text-muted hover:text-foreground"}`}
            >
              {m === "tick" ? "실시간" : "일별"}
            </button>
          ))}
        </div>
        <span className="text-xs text-muted">
          오늘 거래 수량 <span className="font-semibold tabular-nums text-foreground">{groupDigits(live.volumeQty)}주</span>
        </span>
      </div>
      {/* 작품이 바뀌면 key 로 새로 그려 처음 20일부터 보여준다 */}
      {mode === "tick" ? <TickTable live={live} /> : <DayTable key={listing.id} listing={listing} live={live} />}
    </div>
  );
}

function TickTable({ live }: { live: Live }) {
  const m = useMoney();
  // 시각 계산용 '지금' — 새 체결이 들어올 때마다 다시 그려지므로 렌더 시점 값으로 충분
  const [now] = useState(() => Date.now());
  const rows = tickRows(live, now);
  const newest = live.trades[live.trades.length - 1];

  return (
    <>
      <div className="mt-3 max-h-[480px] overflow-y-auto rounded-xl border border-foreground/10 [scrollbar-width:thin] @page-xl:max-h-none @page-xl:min-h-0 @page-xl:flex-1">
        <table className="w-full whitespace-nowrap text-xs tabular-nums">
          <thead className="sticky top-0 bg-background text-muted">
            <tr className="border-b border-foreground/10">
              <th className="px-2 py-2 text-left font-medium">시간</th>
              <th className="px-2 py-2 text-right font-medium">
                <Term k="tradePrice" align="right" />
              </th>
              <th className="px-2 py-2 text-right font-medium">
                <Term k="prevDiff" align="right" />
              </th>
              <th className="px-2 py-2 text-right font-medium">흥행 등락</th>
              <th className="px-2 py-2 text-right font-medium">
                <Term k="tradeQty" align="right" />
              </th>
              <th className="px-2 py-2 text-right font-medium">누적 수량</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr
                // 새 체결 행은 키가 바뀌어 잠깐 강조 애니메이션이 다시 돈다
                key={i === 0 ? `new-${newest?.at ?? "seed"}-${live.volumeQty}` : `${r.at}-${i}`}
                className={`border-b border-foreground/5 last:border-0 ${i === 0 ? "animate-flash" : ""} ${r.mine ? "bg-amber-500/[0.08]" : ""}`}
              >
                <td className="px-2 py-1.5 text-muted">
                  {timeText(r.at)}
                  {r.mine && <span className="ml-1 rounded bg-amber-500/20 px-1 text-xs font-semibold text-warn">내 거래</span>}
                </td>
                <td className={`px-2 py-1.5 text-right font-semibold ${tone(r.diff)}`}>{m.num(r.price)}</td>
                <td className={`px-2 py-1.5 text-right ${tone(r.diff)}`}>{signedNum(r.diff, m.num)}</td>
                <td className={`px-2 py-1.5 text-right ${tone(r.rate)}`}>{pctText(r.rate)}</td>
                <td className={`px-2 py-1.5 text-right ${r.dir > 0 ? "text-up" : r.dir < 0 ? "text-down" : ""}`}>
                  {groupDigits(r.qty)}
                </td>
                <td className="px-2 py-1.5 text-right text-muted">{groupDigits(r.volume)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-muted @page-xl:hidden">
        4초마다 거래가 생기는 모의 거래예요. 어제보다·흥행 등락은 어제 마감 가치 기준이고, 거래 수량 색은 직전 거래보다 오르면 빨강·내리면 파랑이에요.
        누적 수량은 그 시각까지의 오늘 누적이에요.
      </p>
    </>
  );
}

const PAGE = 20;

function DayTable({ listing, live }: { listing: Listing; live: Live }) {
  const m = useMoney();
  const [shown, setShown] = useState(PAGE);
  const [wide, setWide] = useState(false);
  const rows = dayRows(listing, live);

  return (
    <>
      <div className="mt-3 flex justify-end">
        <label className="flex cursor-pointer items-center gap-1.5 text-xs text-muted">
          <input type="checkbox" checked={wide} onChange={(e) => setWide(e.target.checked)} className="accent-current" />
          시가·고가·저가 함께 보기
        </label>
      </div>
      <div className="mt-2 max-h-[480px] overflow-auto rounded-xl border border-foreground/10 [scrollbar-width:thin] @page-xl:max-h-none @page-xl:min-h-0 @page-xl:flex-1">
        <table className="w-full whitespace-nowrap text-xs tabular-nums">
          <thead className="sticky top-0 bg-background text-muted">
            <tr className="border-b border-foreground/10">
              <th className="whitespace-nowrap px-2 py-2 text-left font-medium">날짜</th>
              <th className="px-2 py-2 text-right font-medium">마감</th>
              <th className="px-2 py-2 text-right font-medium">
                <Term k="prevDiff" align="right" />
              </th>
              <th className="px-2 py-2 text-right font-medium">흥행 등락</th>
              {wide && (
                <>
                  <th className="px-2 py-2 text-right font-medium">시가</th>
                  <th className="px-2 py-2 text-right font-medium">고가</th>
                  <th className="px-2 py-2 text-right font-medium">저가</th>
                </>
              )}
              <th className="px-2 py-2 text-right font-medium">누적 수량</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, shown).map((r) => (
              <tr key={r.t} className={`border-b border-foreground/5 last:border-0 ${r.today ? "bg-accent/[0.04]" : ""}`}>
                <td className="whitespace-nowrap px-2 py-1.5 text-muted">
                  {dateText(r.t)}
                  {r.today && <span className="ml-1 rounded bg-foreground/10 px-1 text-xs font-semibold text-foreground">오늘</span>}
                </td>
                <td className={`px-2 py-1.5 text-right font-semibold ${tone(r.diff)}`}>{m.num(r.close)}</td>
                <td className={`px-2 py-1.5 text-right ${tone(r.diff)}`}>{signedNum(r.diff, m.num)}</td>
                <td className={`px-2 py-1.5 text-right ${tone(r.rate)}`}>{pctText(r.rate)}</td>
                {wide && (
                  <>
                    <td className="px-2 py-1.5 text-right">{m.num(r.open)}</td>
                    <td className="px-2 py-1.5 text-right text-up">{m.num(r.high)}</td>
                    <td className="px-2 py-1.5 text-right text-down">{m.num(r.low)}</td>
                  </>
                )}
                <td className="px-2 py-1.5 text-right">{groupDigits(r.volume)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {/* 표 끝까지 내려야 보이도록 스크롤 영역 안에 둔다 */}
        {shown < rows.length && (
          <button
            type="button"
            onClick={() => setShown((n) => n + PAGE)}
            className="w-full border-t border-foreground/10 bg-foreground/[0.03] py-2 text-sm text-muted hover:text-foreground"
          >
            {PAGE}일 더 보기 ({shown}/{rows.length})
          </button>
        )}
      </div>
      <p className="mt-2 text-xs text-muted @page-xl:hidden">
        오늘 행은 실시간 값이에요. 지난 기록은 거래를 시작한 날부터의 모의 데이터예요.
      </p>
    </>
  );
}
