"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, ChevronDown, SlidersHorizontal } from "lucide-react";
import { RANGES, type Range } from "@/app/lib/series";
import {
  CALENDAR_INTERVALS,
  CHART_KINDS,
  MA_COLORS,
  MINUTE_INTERVALS,
  minutesOf,
  SUPERTREND,
  UNIT_LABEL,
  unitsFor,
  type ChartKind,
  type Indicators,
  type Interval,
  type Unit,
} from "@/app/lib/chart";

// 토스증권 차트처럼: 기간 · 봉 단위 · 차트 모양 · 보조지표를 한 줄에서 고른다
// interval 을 주면 기간 대신 봉 간격(N분 · 일 · 주 · 월 · 년)을 고른다
export function ChartToolbar({
  range,
  onRange,
  unit,
  onUnit,
  interval,
  onInterval,
  kind,
  onKind,
  indicators,
  onIndicators,
  simple = false,
  basic = false,
}: {
  range?: Range;
  onRange?: (r: Range) => void;
  unit?: Unit;
  onUnit?: (u: Unit) => void;
  interval?: Interval;
  onInterval?: (i: Interval) => void;
  kind?: ChartKind;
  onKind?: (k: ChartKind) => void; // 없으면 차트 모양 메뉴를 숨긴다 (예: 겹쳐 보기)
  indicators?: Indicators;
  onIndicators?: (patch: Partial<Indicators>) => void;
  simple?: boolean; // 좁은 본문(폰)에서는 기간만 — 차트 모양·지표는 크게 보기에서
  basic?: boolean; // 처음 온 사람: 어느 폭에서든 기간만 (차트 모양·지표는 첫 주문 뒤에)
}) {
  const units = range ? unitsFor(range) : [];
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-1">
        {interval && onInterval && <IntervalPicker interval={interval} onInterval={onInterval} />}
        {onRange && RANGES.map((r) => (
          <button
            key={r.key}
            type="button"
            onClick={() => onRange(r.key)}
            aria-pressed={range === r.key}
            className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors ${
              range === r.key ? "bg-foreground/[0.08] text-foreground" : "text-muted hover:text-foreground"
            }`}
          >
            {r.label}
          </button>
        ))}
        {unit && onUnit && units.length > 1 && (
          <div className="ml-1 flex rounded-lg border border-foreground/10 p-0.5 text-xs">
            {units.map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => onUnit(u)}
                aria-pressed={unit === u}
                className={`rounded-md px-2 py-1 ${unit === u ? "bg-foreground text-background" : "text-muted hover:text-foreground"}`}
              >
                {UNIT_LABEL[u]}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className={`items-center gap-1.5 ${basic ? "hidden" : simple ? "hidden @min-[34rem]:flex" : "flex"}`}>
        {kind && onKind && (
          <Menu
            label={
              <>
                <KindIcon kind={kind} />
                {CHART_KINDS.find((c) => c.key === kind)?.label}
              </>
            }
            ariaLabel="차트 모양"
          >
            {(close) => (
              <ul className="w-64">
                {CHART_KINDS.map((c) => (
                  <li key={c.key}>
                    <button
                      type="button"
                      onClick={() => {
                        onKind(c.key);
                        close();
                      }}
                      aria-pressed={kind === c.key}
                      className={`flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left hover:bg-accent/[0.06] ${
                        kind === c.key ? "bg-accent/[0.06]" : ""
                      }`}
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-foreground/[0.05]">
                        <KindIcon kind={c.key} size={20} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold">{c.label}</span>
                        <span className="block truncate text-xs text-muted">{c.desc}</span>
                      </span>
                      {kind === c.key && <Check className="h-4 w-4 shrink-0" />}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Menu>
        )}

        {indicators && onIndicators && (
          <Menu
            label={
              <>
                <SlidersHorizontal className="h-3.5 w-3.5" />
                지표
              </>
            }
            ariaLabel="보조지표"
          >
            {() => (
              <ul className="w-60">
                <Toggle on={indicators.ma} onClick={() => onIndicators({ ma: !indicators.ma })} title="이동평균선">
                  <span className="flex gap-2 text-xs text-muted">
                    {(Object.entries(MA_COLORS) as [string, string][]).map(([n, c]) => (
                      <span key={n} className="flex items-center gap-1">
                        <span className="h-0.5 w-3 rounded-full" style={{ backgroundColor: c }} />
                        {n}
                      </span>
                    ))}
                  </span>
                </Toggle>
                <Toggle on={indicators.bb} onClick={() => onIndicators({ bb: !indicators.bb })} title="볼린저 밴드">
                  <span className="text-xs text-muted">20일 평균 ± 표준편차 2배</span>
                </Toggle>
                <Toggle on={indicators.st} onClick={() => onIndicators({ st: !indicators.st })} title="슈퍼트렌드">
                  <span className="text-xs text-muted">
                    ATR {SUPERTREND.period} · 배수 {SUPERTREND.multiplier} · 추세 전환 신호
                  </span>
                </Toggle>
                <Toggle on={indicators.volume} onClick={() => onIndicators({ volume: !indicators.volume })} title="거래 규모">
                  <span className="text-xs text-muted">오른 칸 빨강 · 내린 칸 파랑</span>
                </Toggle>
                <Toggle on={indicators.hilo} onClick={() => onIndicators({ hilo: !indicators.hilo })} title="최고·최저 표시">
                  <span className="text-xs text-muted">기간 안 가장 높고 낮았던 가격</span>
                </Toggle>
              </ul>
            )}
          </Menu>
        )}
      </div>
    </div>
  );
}

const tabClass = (on: boolean) =>
  `hit-44 rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors ${
    on ? "bg-foreground/[0.08] text-foreground" : "text-muted hover:text-foreground"
  }`;

// 분봉 간격은 세로로 펼치는 메뉴(1·3·5·10·15·30·60분), 일·주·월·년은 바로 누르는 탭
function IntervalPicker({ interval, onInterval }: { interval: Interval; onInterval: (i: Interval) => void }) {
  const minute = minutesOf(interval);
  return (
    <>
      <Menu
        ariaLabel="분 단위 간격"
        buttonClass={`flex items-center gap-1 ${tabClass(minute !== undefined)}`}
        label={minute ? `${minute}분` : "분"}
      >
        {(close) => (
          <ul className="w-28">
            {MINUTE_INTERVALS.map((m) => (
              <li key={m.key}>
                <button
                  type="button"
                  onClick={() => {
                    onInterval(m.key);
                    close();
                  }}
                  aria-pressed={interval === m.key}
                  className={`w-full rounded-lg px-3 py-2.5 text-left text-[15px] font-semibold ${
                    interval === m.key ? "bg-foreground/[0.08]" : "hover:bg-foreground/[0.05]"
                  }`}
                >
                  {m.minutes}분
                </button>
              </li>
            ))}
          </ul>
        )}
      </Menu>
      {CALENDAR_INTERVALS.map((c) => (
        <button
          key={c.key}
          type="button"
          onClick={() => onInterval(c.key)}
          aria-pressed={interval === c.key}
          className={tabClass(interval === c.key)}
        >
          {c.label}
        </button>
      ))}
    </>
  );
}

function Toggle({ on, onClick, title, children }: { on: boolean; onClick: () => void; title: string; children: ReactNode }) {
  return (
    <li>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        onClick={onClick}
        className="flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left hover:bg-accent/[0.06]"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">{title}</span>
          {children}
        </span>
        <span className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${on ? "bg-red-600" : "bg-foreground/20"}`}>
          <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-[left] ${on ? "left-[18px]" : "left-0.5"}`} />
        </span>
      </button>
    </li>
  );
}

function Menu({
  label,
  ariaLabel,
  buttonClass = "flex h-8 items-center gap-1.5 rounded-lg border border-foreground/10 px-2.5 text-xs font-medium hover:bg-accent/[0.06]",
  children,
}: {
  label: ReactNode;
  ariaLabel: string;
  buttonClass?: string;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  // 열 때 버튼 위치를 보고 화면 밖으로 잘리지 않는 쪽으로 펼친다:
  // 버튼이 화면 왼쪽 절반에 있으면 왼쪽 맞춤(오른쪽으로 펼침), 높이는 아래 남은 공간까지만 (넘치면 메뉴 안에서 스크롤)
  const [place, setPlace] = useState<{ side: "left" | "right"; maxH: number }>({ side: "right", maxH: 480 });
  const ref = useRef<HTMLDivElement>(null);

  function toggle() {
    if (!open && ref.current) {
      const r = ref.current.getBoundingClientRect();
      setPlace({
        side: r.left + r.width / 2 < window.innerWidth / 2 ? "left" : "right",
        maxH: Math.max(160, window.innerHeight - r.bottom - 16),
      });
    }
    setOpen((o) => !o);
  }

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-label={ariaLabel}
        className={buttonClass}
      >
        {label}
        <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div
          style={{ maxHeight: place.maxH }}
          className={`absolute top-10 z-30 max-w-[calc(100vw-1rem)] overflow-y-auto rounded-2xl border border-foreground/10 bg-background p-1.5 shadow-xl [scrollbar-width:thin] ${
            place.side === "left" ? "left-0" : "right-0"
          }`}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

// 차트 모양 아이콘 (메뉴에서 한눈에 구분되도록)
export function KindIcon({ kind, size = 16 }: { kind: ChartKind; size?: number }) {
  const up = "#ef4444";
  const down = "#3b82f6";
  const line = "currentColor";
  const common = { width: size, height: size, viewBox: "0 0 20 20", "aria-hidden": true } as const;
  switch (kind) {
    case "candle":
    case "heikin": {
      const soft = kind === "heikin";
      return (
        <svg {...common}>
          <line x1="5" x2="5" y1="3" y2="16" stroke={up} />
          <rect x="3" y={soft ? 6 : 5} width="4" height={soft ? 7 : 8} rx={soft ? 2 : 0.5} fill={up} />
          <line x1="14" x2="14" y1="5" y2="18" stroke={down} />
          <rect x="12" y={soft ? 8 : 7} width="4" height={soft ? 6 : 8} rx={soft ? 2 : 0.5} fill={down} />
        </svg>
      );
    }
    case "hollow":
      return (
        <svg {...common}>
          <line x1="5" x2="5" y1="3" y2="16" stroke={up} />
          <rect x="3" y="5" width="4" height="8" rx="0.5" fill="var(--background)" stroke={up} />
          <line x1="14" x2="14" y1="5" y2="18" stroke={down} />
          <rect x="12" y="7" width="4" height="8" rx="0.5" fill={down} />
        </svg>
      );
    case "ohlc":
      return (
        <svg {...common} strokeWidth={1.5}>
          <g stroke={up}>
            <line x1="6" x2="6" y1="3" y2="16" />
            <line x1="3" x2="6" y1="12" y2="12" />
            <line x1="6" x2="9" y1="6" y2="6" />
          </g>
          <g stroke={down}>
            <line x1="14" x2="14" y1="5" y2="18" />
            <line x1="11" x2="14" y1="8" y2="8" />
            <line x1="14" x2="17" y1="14" y2="14" />
          </g>
        </svg>
      );
    case "line":
      return (
        <svg {...common}>
          <polyline points="2,14 7,9 11,12 18,4" fill="none" stroke={line} strokeWidth={1.75} strokeLinejoin="round" />
        </svg>
      );
    case "area":
      return (
        <svg {...common}>
          <polygon points="2,14 7,9 11,12 18,4 18,18 2,18" fill={line} opacity={0.2} />
          <polyline points="2,14 7,9 11,12 18,4" fill="none" stroke={line} strokeWidth={1.75} strokeLinejoin="round" />
        </svg>
      );
    case "baseline":
      return (
        <svg {...common}>
          <line x1="1" x2="19" y1="10" y2="10" stroke={line} strokeDasharray="2 2" opacity={0.5} />
          <polyline points="2,13 6,15 9,10" fill="none" stroke={down} strokeWidth={1.75} />
          <polyline points="9,10 13,5 18,6" fill="none" stroke={up} strokeWidth={1.75} />
        </svg>
      );
    case "step":
      return (
        <svg {...common}>
          <polyline points="2,15 6,15 6,10 11,10 11,12 14,12 14,5 18,5" fill="none" stroke={line} strokeWidth={1.75} />
        </svg>
      );
  }
}
