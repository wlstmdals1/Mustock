"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Line, LineChart, ReferenceLine, Tooltip, XAxis, YAxis } from "recharts";
import { Columns2, Layers, Plus, Search, X } from "lucide-react";
import type { Listing } from "@/app/lib/data";
import { useMarket, type Live } from "@/app/lib/market";
import { changeRate, matchQuery, THEMES } from "@/app/lib/explore";
import { compactWon, pct, won } from "@/app/lib/format";
import { RANGES, seriesFor, type Range } from "@/app/lib/series";
import { compareHref, loadCompare, MAX_COMPARE, saveCompare, withAdded } from "@/app/lib/compare";
import { ValueChart, type ChartKind } from "@/app/components/ValueChart";

// 슬롯 색: 빨강·파랑은 등락 색이라 피한다
const SLOT_COLORS = ["#8b5cf6", "#f59e0b", "#14b8a6", "#ec4899"];

const PRESETS = ["now", "ten-million", "hot-musical", "upcoming"] as const;

type View = "split" | "overlay";

export function CompareView() {
  const router = useRouter();
  const params = useSearchParams();
  const { listings, lives } = useMarket();
  const [range, setRange] = useState<Range>("1m");
  const [view, setView] = useState<View>("split");
  const [kind, setKind] = useState<ChartKind>("line");

  const tradable = useMemo(() => listings.filter((l) => lives[l.id]), [listings, lives]);
  const raw = params.get("ids");
  const ids = (raw ?? "")
    .split(",")
    .filter((id, i, a) => id && a.indexOf(id) === i && tradable.some((l) => l.id === id))
    .slice(0, MAX_COMPARE);
  const picked = ids.map((id) => tradable.find((l) => l.id === id)!);

  function setIds(next: string[]) {
    saveCompare(next);
    router.replace(compareHref(next), { scroll: false });
  }

  // 주소에 작품이 없으면 마지막으로 비교하던 작품들을 불러온다
  useEffect(() => {
    if (raw !== null) return;
    const saved = loadCompare();
    if (saved.length) router.replace(compareHref(saved), { scroll: false });
  }, [raw, router]);

  function applyPreset(key: (typeof PRESETS)[number]) {
    const theme = THEMES.find((t) => t.key === key)!;
    const top = tradable
      .filter(theme.match)
      .sort((a, b) => lives[b.id].volume - lives[a.id].volume)
      .slice(0, MAX_COMPARE)
      .map((l) => l.id);
    setIds(top);
  }

  return (
    <div className="mx-auto w-full max-w-[1600px] px-8 py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">멀티 차트</h1>
          <p className="mt-1 text-sm text-muted">
            최대 {MAX_COMPARE}개 작품의 가치 흐름을 한 화면에서 비교해 보세요.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5 text-sm">
          <span className="self-center text-muted">빠른 비교</span>
          {PRESETS.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => applyPreset(k)}
              className="rounded-full bg-foreground/[0.06] px-3 py-1.5 hover:bg-foreground/10"
            >
              {THEMES.find((t) => t.key === k)!.label} {MAX_COMPARE}편
            </button>
          ))}
        </div>
      </div>

      {/* 담은 작품 + 추가 */}
      <div className="mt-6 flex flex-wrap items-center gap-2">
        {picked.map((l, i) => (
          <span
            key={l.id}
            className="flex items-center gap-2 rounded-full border border-foreground/15 py-1.5 pl-3 pr-2 text-sm"
          >
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: SLOT_COLORS[i] }} />
            <span className="font-medium">{l.title}</span>
            <button
              type="button"
              onClick={() => setIds(ids.filter((x) => x !== l.id))}
              aria-label={`${l.title} 빼기`}
              className="rounded-full p-0.5 text-muted hover:bg-foreground/10 hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </span>
        ))}
        {ids.length < MAX_COMPARE && (
          <AddWork
            candidates={tradable.filter((l) => !ids.includes(l.id))}
            onAdd={(id) => setIds(withAdded(ids, id))}
          />
        )}
        {ids.length > 0 && (
          <button type="button" onClick={() => setIds([])} className="px-2 text-sm text-muted hover:text-foreground">
            모두 빼기
          </button>
        )}
      </div>

      {/* 보기 옵션 */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1">
          {RANGES.map((r) => (
            <button
              key={r.key}
              type="button"
              onClick={() => setRange(r.key)}
              className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors ${
                range === r.key ? "bg-foreground/[0.08] text-foreground" : "text-muted hover:text-foreground"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          {view === "split" && range !== "live" && (
            <div className="flex rounded-lg border border-foreground/10 p-0.5 text-xs">
              {(["line", "candle"] as ChartKind[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKind(k)}
                  className={`rounded-md px-2.5 py-1 ${kind === k ? "bg-foreground text-background" : "text-muted"}`}
                >
                  {k === "line" ? "라인" : "캔들"}
                </button>
              ))}
            </div>
          )}
          <div className="flex rounded-lg border border-foreground/10 p-0.5 text-sm">
            <ViewButton on={view === "split"} onClick={() => setView("split")} icon={<Columns2 className="h-4 w-4" />}>
              분할 보기
            </ViewButton>
            <ViewButton on={view === "overlay"} onClick={() => setView("overlay")} icon={<Layers className="h-4 w-4" />}>
              겹쳐 보기
            </ViewButton>
          </div>
        </div>
      </div>

      {picked.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-foreground/15 py-20 text-center text-sm text-muted">
          비교할 작품을 추가하거나 위의 ‘빠른 비교’를 눌러 보세요.
          <div className="mt-2">
            작품 상세 화면의 <span className="font-medium text-foreground">비교 차트에 담기</span> 버튼으로도 담을 수 있어요.
          </div>
        </div>
      ) : view === "split" ? (
        <div className={`mt-4 grid gap-4 ${picked.length > 1 ? "md:grid-cols-2" : ""}`}>
          {picked.map((l, i) => (
            <SplitPanel key={l.id} l={l} live={lives[l.id]} range={range} kind={kind} color={SLOT_COLORS[i]} />
          ))}
        </div>
      ) : (
        <Overlay picked={picked} lives={lives} range={range} />
      )}

      {picked.length > 0 && <Summary picked={picked} lives={lives} range={range} />}
    </div>
  );
}

function ViewButton({
  on,
  onClick,
  icon,
  children,
}: {
  on: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 ${
        on ? "bg-foreground text-background" : "text-muted hover:text-foreground"
      }`}
    >
      {icon}
      {children}
    </button>
  );
}

function AddWork({ candidates, onAdd }: { candidates: Listing[]; onAdd: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const results = candidates.filter((l) => matchQuery(l, q)).slice(0, 8);
  return (
    <div className="relative">
      {open ? (
        <label className="flex h-9 w-64 items-center gap-2 rounded-full bg-foreground/[0.06] px-3.5 text-sm">
          <Search className="h-4 w-4 text-muted" />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onBlur={() => setOpen(false)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setOpen(false);
              if (e.key === "Enter" && results[0]) {
                onAdd(results[0].id);
                setQ("");
                setOpen(false);
              }
            }}
            placeholder="작품·배우·감독으로 찾기"
            aria-label="비교할 작품 검색"
            className="w-full bg-transparent outline-none placeholder:text-muted"
          />
        </label>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex h-9 items-center gap-1 rounded-full border border-dashed border-foreground/25 px-3.5 text-sm text-muted hover:text-foreground"
        >
          <Plus className="h-4 w-4" />
          작품 추가
        </button>
      )}
      {open && (
        <ul className="absolute left-0 top-11 z-30 w-72 overflow-hidden rounded-2xl border border-foreground/10 bg-background py-1 shadow-xl">
          {results.length === 0 && <li className="px-4 py-3 text-sm text-muted">검색 결과가 없어요</li>}
          {results.map((l) => (
            <li key={l.id}>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onAdd(l.id);
                  setQ("");
                  setOpen(false);
                }}
                className="flex w-full items-center justify-between px-4 py-2 text-left text-sm hover:bg-accent/[0.06]"
              >
                <span className="truncate font-medium">{l.title}</span>
                <span className="text-xs text-muted">{l.category}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// 기간 수익률: 기간 첫 값 대비 현재 (실시간은 어제 마감 대비)
function periodReturn(l: Listing, live: Live, range: Range): number {
  if (range === "live") return changeRate(live);
  const s = seriesFor(l, live, range);
  const first = s[0]?.open ?? live.price;
  return (live.price / first - 1) * 100;
}

function SplitPanel({
  l,
  live,
  range,
  kind,
  color,
}: {
  l: Listing;
  live: Live;
  range: Range;
  kind: ChartKind;
  color: string;
}) {
  const ret = periodReturn(l, live, range);
  return (
    <section className="rounded-2xl border border-foreground/10 p-4" style={{ borderTop: `3px solid ${color}` }}>
      <div className="flex items-baseline justify-between gap-2">
        <Link href={`/listing/${l.id}`} className="truncate font-bold hover:underline">
          {l.title}
        </Link>
        <span className="text-xs text-muted">{l.category}</span>
      </div>
      <div className="mt-1 flex items-baseline gap-2">
        <span className="text-xl font-bold tabular-nums">{won(live.price)}</span>
        <span className={`text-sm font-semibold tabular-nums ${ret >= 0 ? "text-red-600" : "text-blue-600"}`}>
          {pct(ret)}
        </span>
        <span className="text-xs text-muted">{range === "live" ? "어제 대비" : "기간 수익률"}</span>
      </div>
      <div className="mt-3">
        <ValueChart listing={l} live={live} range={range} kind={kind} height={240} />
      </div>
    </section>
  );
}

function Overlay({
  picked,
  lives,
  range,
}: {
  picked: Listing[];
  lives: Record<string, Live>;
  range: Range;
}) {
  // 각 작품을 기간 첫 값 = 0% 로 맞추고, 길이가 다르면 뒤(오늘)를 기준으로 정렬
  const series = picked.map((l) => {
    const s = seriesFor(l, lives[l.id], range);
    const base = range === "live" ? lives[l.id].prevClose : s[0]?.open ?? 1;
    return s.map((p) => ({ label: p.label, v: Math.round((p.close / base - 1) * 1000) / 10 }));
  });
  const len = Math.max(...series.map((s) => s.length));
  const longest = series.find((s) => s.length === len)!;
  const data = Array.from({ length: len }, (_, i) => {
    const row: Record<string, number | string | undefined> = { label: longest[i].label };
    series.forEach((s, k) => {
      const j = i - (len - s.length);
      row[`s${k}`] = j >= 0 ? s[j].v : undefined;
    });
    return row;
  });

  return (
    <section className="mt-4 rounded-2xl border border-foreground/10 p-5">
      <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
        {picked.map((l, k) => (
          <span key={l.id} className="flex items-center gap-1.5">
            <span className="h-0.5 w-4 rounded-full" style={{ backgroundColor: SLOT_COLORS[k] }} />
            {l.title}
          </span>
        ))}
      </div>
      <LineChart
        responsive
        style={{ width: "100%", height: 460 }}
        data={data}
        margin={{ top: 16, right: 0, bottom: 0, left: 0 }}
      >
        <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--muted)" }} tickLine={false} axisLine={false} minTickGap={48} />
        <YAxis
          orientation="right"
          tick={{ fontSize: 11, fill: "var(--muted)" }}
          tickFormatter={(v: number) => `${v > 0 ? "+" : ""}${v}%`}
          tickLine={false}
          axisLine={false}
          width={56}
        />
        <ReferenceLine y={0} stroke="var(--muted)" strokeDasharray="4 4" strokeOpacity={0.6} />
        <Tooltip
          formatter={(v, name) => {
            const k = Number(String(name).slice(1));
            return [`${Number(v) > 0 ? "+" : ""}${v}%`, picked[k]?.title ?? name];
          }}
          contentStyle={{
            background: "var(--background)",
            border: "1px solid color-mix(in srgb, var(--foreground) 10%, transparent)",
            borderRadius: 8,
            fontSize: 12,
          }}
        />
        {picked.map((l, k) => (
          <Line
            key={l.id}
            type="monotone"
            dataKey={`s${k}`}
            stroke={SLOT_COLORS[k]}
            strokeWidth={2}
            dot={false}
            connectNulls={false}
            isAnimationActive={false}
          />
        ))}
      </LineChart>
      <p className="mt-2 text-xs text-muted">
        {range === "live" ? "어제 마감 가치" : "기간 첫날 가치"}를 0%로 맞춘 수익률이에요. 거래 시작이 늦은 작품은 중간부터 그려져요.
      </p>
    </section>
  );
}

function Summary({
  picked,
  lives,
  range,
}: {
  picked: Listing[];
  lives: Record<string, Live>;
  range: Range;
}) {
  return (
    <section className="mt-6 overflow-x-auto rounded-2xl border border-foreground/10">
      <table className="w-full min-w-[720px] text-sm">
        <thead className="border-b border-foreground/10 bg-foreground/[0.02] text-muted">
          <tr>
            <th className="px-4 py-2.5 text-left font-medium">작품</th>
            <th className="px-4 py-2.5 text-right font-medium">현재 가치</th>
            <th className="px-4 py-2.5 text-right font-medium">{range === "live" ? "어제 대비" : "기간 수익률"}</th>
            <th className="px-4 py-2.5 text-right font-medium">기간 최고</th>
            <th className="px-4 py-2.5 text-right font-medium">기간 최저</th>
            <th className="px-4 py-2.5 text-right font-medium">오늘 거래 규모</th>
            <th className="px-4 py-2.5 text-right font-medium">예매율</th>
          </tr>
        </thead>
        <tbody>
          {picked.map((l, k) => {
            const live = lives[l.id];
            const s = seriesFor(l, live, range);
            const ret = periodReturn(l, live, range);
            return (
              <tr key={l.id} className="border-b border-foreground/5 last:border-0">
                <td className="px-4 py-3">
                  <Link href={`/listing/${l.id}`} className="flex items-center gap-2 font-medium hover:underline">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: SLOT_COLORS[k] }} />
                    {l.title}
                  </Link>
                </td>
                <td className="px-4 py-3 text-right tabular-nums">{won(live.price)}</td>
                <td className={`px-4 py-3 text-right font-semibold tabular-nums ${ret >= 0 ? "text-red-600" : "text-blue-600"}`}>
                  {pct(ret)}
                </td>
                <td className="px-4 py-3 text-right tabular-nums">{won(Math.max(...s.map((p) => p.high)))}</td>
                <td className="px-4 py-3 text-right tabular-nums">{won(Math.min(...s.map((p) => p.low)))}</td>
                <td className="px-4 py-3 text-right tabular-nums text-muted">{compactWon(live.volume)}</td>
                <td className="px-4 py-3 text-right tabular-nums">
                  {l.info.booking !== undefined ? `${l.info.booking.toFixed(1)}%` : "-"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
