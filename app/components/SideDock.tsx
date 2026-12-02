"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, ChevronsLeft, ChevronsRight, Clock, Heart, Wallet } from "lucide-react";
import { useMarket, usePortfolioTotals } from "@/app/lib/market";
import { useAuth } from "@/app/lib/auth-context";
import { CATEGORY_COLOR, type Listing } from "@/app/lib/data";
import { groupDigits, pct } from "@/app/lib/format";
import { changeRate } from "@/app/lib/explore";
import { useMoney } from "@/app/lib/currency";
import { useRecent, useWatchlist } from "@/app/lib/lists";
import { sectionOf } from "@/app/lib/section";
import { BotTape } from "./BotFlow";

type DockTab = "invest" | "watch" | "recent" | "live";

const TABS: { key: DockTab; label: string; icon: typeof Wallet }[] = [
  { key: "invest", label: "내 투자", icon: Wallet },
  { key: "watch", label: "관심", icon: Heart },
  { key: "recent", label: "최근 본", icon: Clock },
  { key: "live", label: "실시간", icon: Activity },
];

const toneOf = (v: number) => (v > 0 ? "text-up" : v < 0 ? "text-down" : "text-muted");

// ── 펼침 상태 (브라우저에 기억: 페이지를 옮기거나 새로 열어도 그대로) ──

interface DockState {
  open: boolean;
  tab: DockTab;
}

const DOCK_KEY = "mustock.dock";
const DOCK_EVENT = "mustock:dock";
const CLOSED: DockState = { open: false, tab: "invest" };

let cachedRaw: string | null = null;
let cached: DockState = CLOSED;

function readDock(): DockState {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(DOCK_KEY);
  } catch {}
  if (raw === cachedRaw) return cached;
  cachedRaw = raw;
  try {
    const v = raw ? (JSON.parse(raw) as Partial<DockState>) : {};
    cached = {
      open: v.open === true,
      tab: TABS.some((t) => t.key === v.tab) ? (v.tab as DockTab) : CLOSED.tab,
    };
  } catch {
    cached = CLOSED;
  }
  return cached;
}

function subscribeDock(onChange: () => void) {
  window.addEventListener(DOCK_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(DOCK_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

// 노트북 폭(1600px 미만)의 작품 화면은 차트·주문 칸이 좁아져서, 기억해 둔 펼침과 상관없이 접힌 채로 시작한다
// (그 화면에서 직접 열면 열리고, 기억은 바꾸지 않는다 — 다른 화면에서는 그대로 펼쳐져 있다)
const NARROW = "(max-width: 1599px)";
function useNarrow(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(NARROW);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(NARROW).matches,
    () => false
  );
}

function useDock(): [DockState, (next: DockState) => void] {
  const state = useSyncExternalStore(subscribeDock, readDock, () => CLOSED);
  const set = useCallback((next: DockState) => {
    try {
      localStorage.setItem(DOCK_KEY, JSON.stringify(next));
    } catch {}
    window.dispatchEvent(new Event(DOCK_EVENT));
  }, []);
  return [state, set];
}

// 오른쪽 사이드 탭 (토스증권처럼): 넓은 화면에서 화면 오른쪽 끝에 아이콘 줄.
// 아이콘이나 맨 위 ≪ 를 누르면 창이 옆으로 펼쳐지고, 본문은 그만큼 왼쪽으로 밀려 다시 정렬된다
// (body 의 data-dock → 오른쪽 여백이 애니메이션으로 늘어나고, 각 페이지는 본문 폭 기준으로 배치를 바꾼다).
// 증권 구역에서만 그린다 (관심·최근 본 작품·내 계좌는 증권 기능 — 뮤즈닷컴 첫 화면·다이어리에는 없다) — body 의 data-dock="none" 이 오른쪽 여백을 없앤다
export function SideDock() {
  const [saved, setSaved] = useDock();
  const pathname = usePathname();
  const hidden = sectionOf(pathname) !== "market";
  // 좁은 작품 화면: 이 화면에서 직접 연 것만 (주소가 바뀌면 다시 접힌 채로)
  const squeeze = useNarrow() && pathname.startsWith("/listing/");
  const [here, setHere] = useState<{ path: string; open: boolean } | null>(null);
  const local = squeeze ? (here?.path === pathname ? here.open : false) : null;
  const dock: DockState = local === null ? saved : { ...saved, open: local };
  const setDock = (next: DockState) => {
    if (squeeze) {
      setHere({ path: pathname, open: next.open });
      if (next.tab !== saved.tab) setSaved({ ...saved, tab: next.tab }); // 고른 탭은 기억한다
    } else setSaved(next);
  };
  const current = TABS.find((t) => t.key === dock.tab)!;

  useEffect(() => {
    document.body.dataset.dock = hidden ? "none" : dock.open ? "open" : "closed";
  }, [dock.open, hidden]);

  if (hidden) return null;

  return (
    <>
      <nav
        aria-label="사이드 탭"
        className="intro-hide fixed bottom-0 right-0 top-16 z-30 hidden w-14 flex-col items-center gap-1 border-l border-foreground/10 bg-background py-2 lg:flex"
      >
        <button
          type="button"
          onClick={() => setDock({ ...dock, open: !dock.open })}
          aria-expanded={dock.open}
          aria-controls="side-dock-panel"
          aria-label={dock.open ? "사이드 탭 접기" : "사이드 탭 펼치기"}
          title={dock.open ? "접기" : "펼치기"}
          className="mb-1 flex h-9 w-9 items-center justify-center rounded-xl text-muted hover:bg-foreground/[0.06] hover:text-foreground"
        >
          {dock.open ? <ChevronsRight className="h-5 w-5" /> : <ChevronsLeft className="h-5 w-5" />}
        </button>
        <span aria-hidden className="mb-1 h-px w-8 bg-foreground/10" />
        {TABS.map((t) => {
          const Icon = t.icon;
          const on = dock.open && dock.tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              // 열린 탭을 다시 누르면 접고, 다른 탭을 누르면 그 탭으로 펼친다
              onClick={() => setDock(on ? { ...dock, open: false } : { open: true, tab: t.key })}
              aria-pressed={on}
              aria-controls="side-dock-panel"
              className={`flex w-12 flex-col items-center gap-1 rounded-xl py-2 text-xs font-medium transition-colors ${
                on ? "bg-foreground/[0.08] text-foreground" : "text-muted hover:bg-foreground/[0.04] hover:text-foreground"
              }`}
            >
              <Icon className={`h-5 w-5 ${on && t.key === "watch" ? "fill-current text-red-500" : ""}`} />
              {t.label}
            </button>
          );
        })}
      </nav>

      {/* 창은 늘 그려 두고 옆으로 밀어 넣었다 뺐다 한다 (본문 여백과 같은 0.3초) — 접히면 아이콘 줄 뒤로 숨는다 */}
      <aside
        id="side-dock-panel"
        aria-label={current.label}
        inert={!dock.open}
        className={`intro-hide fixed bottom-0 right-14 top-16 z-20 hidden w-80 flex-col border-l border-foreground/10 bg-background transition-[translate,visibility] duration-300 ease-out lg:flex ${
          dock.open ? "visible translate-x-0" : "invisible translate-x-full"
        }`}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-foreground/10 px-4 py-3">
          <h2 className="text-sm font-bold">{current.label}</h2>
          <button
            type="button"
            onClick={() => setDock({ ...dock, open: false })}
            aria-label="사이드 탭 접기"
            title="접기"
            className="rounded-lg p-1 text-muted hover:bg-foreground/[0.06] hover:text-foreground"
          >
            <ChevronsRight className="h-4 w-4" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-3 [scrollbar-width:thin]">
          {dock.tab === "invest" && <InvestTab />}
          {dock.tab === "watch" && <WatchTab />}
          {dock.tab === "recent" && <RecentTab />}
          {dock.tab === "live" && <LiveTab />}
        </div>
      </aside>
    </>
  );
}

// ── 내 투자 ───────────────────────────────────────────

function InvestTab() {
  const pathname = usePathname();
  const { user } = useAuth();
  const { listings, lives, holdings } = useMarket();
  const t = usePortfolioTotals();
  const m = useMoney();

  // 로그인 전: 한 줄 안내만 두면 넓은 창이 비어 보인다 → 무엇을 받는지와 시작하기, 로그인 없이 쓸 수 있는 탭 안내
  if (!user) {
    return (
      <div className="flex flex-col gap-3 px-1 py-6">
        <p className="font-semibold">가상 투자금 1,000만 원으로 시작해 보세요</p>
        <p className="text-sm leading-relaxed text-muted">
          로그인하면 여기서 총자산과 투자한 작품의 오늘 등락을 한눈에 볼 수 있어요. 진짜 돈은 들지 않아요.
        </p>
        <Link
          href={`/login?next=${encodeURIComponent(pathname)}`}
          className="mt-1 rounded-xl bg-accent py-2.5 text-center text-sm font-semibold text-background hover:opacity-90"
        >
          1,000만 원으로 시작하기
        </Link>
        <p className="text-xs leading-relaxed text-muted">관심·최근 본·실시간 탭은 로그인 없이도 쓸 수 있어요.</p>
      </div>
    );
  }

  const rows = Object.entries(holdings)
    .map(([id, h]) => {
      const l = listings.find((x) => x.id === id);
      const price = lives[id]?.price ?? h.avg;
      return l ? { l, qty: h.qty, value: price * h.qty, rate: ((price - h.avg) / h.avg) * 100 } : null;
    })
    .filter((r): r is NonNullable<typeof r> => r !== null)
    .sort((a, b) => b.value - a.value);

  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-xl bg-foreground/[0.04] p-3">
        <div className="text-xs text-muted">총 자산</div>
        <div className="mt-0.5 text-xl font-bold tabular-nums">{m.amount(t.total)}</div>
        <div className={`text-sm font-medium tabular-nums ${toneOf(t.totalReturn)}`}>{pct(t.totalReturn)}</div>
        <dl className="mt-2 flex flex-col gap-1 text-sm">
          <Line label="평가손익">
            <span className={toneOf(t.evalPL)}>{m.signed(t.evalPL)}</span>
          </Line>
          <Line label="주식 평가금액">{m.amount(t.stockValue)}</Line>
          <Line label="투자 가능 금액">{m.amount(t.cash)}</Line>
          {t.reserved > 0 && <Line label="주문 대기로 묶인 돈">{m.amount(t.reserved)}</Line>}
        </dl>
      </div>
      <div>
        <h3 className="px-1 pb-1 text-xs font-semibold text-muted">보유 작품 {rows.length}</h3>
        {rows.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted">보유한 작품이 없어요.</p>
        ) : (
          <ul>
            {rows.map((r) => (
              <li key={r.l.id}>
                <Link href={`/listing/${r.l.id}`} className="flex items-center gap-2 rounded-lg px-2 py-2 hover:bg-foreground/[0.05]">
                  <Dot l={r.l} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{r.l.title}</span>
                    <span className="text-xs text-muted tabular-nums">{groupDigits(r.qty)}주</span>
                  </span>
                  <span className="text-right text-sm tabular-nums">
                    <span className="block">{m.amount(r.value)}</span>
                    <span className={`text-xs ${toneOf(r.rate)}`}>{pct(r.rate)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      <Link href="/portfolio" className="rounded-xl bg-foreground/[0.06] py-2 text-center text-sm font-medium hover:bg-foreground/[0.1]">
        내 계좌 자세히 보기
      </Link>
    </div>
  );
}

function Line({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <dt className="text-muted">{label}</dt>
      <dd className="tabular-nums">{children}</dd>
    </div>
  );
}

// ── 관심 · 최근 본 ────────────────────────────────────

function WatchTab() {
  const { listings, lives } = useMarket();
  const [ids, setPicked] = useWatchlist();
  const tradable = useMemo(() => listings.filter((l) => lives[l.id]), [listings, lives]);
  const items = ids.map((id) => tradable.find((l) => l.id === id)).filter((l): l is Listing => Boolean(l));

  return (
    <div>
      {items.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted">작품 화면의 ♡를 눌러 관심 작품을 추가해 보세요.</p>
      ) : (
        <ul>
          {items.map((l) => (
            <StockRow
              key={l.id}
              l={l}
              action={
                <button
                  type="button"
                  onClick={() => setPicked(ids.filter((x) => x !== l.id))}
                  aria-label={`${l.title} 관심 해제`}
                  title="관심 해제"
                  className="rounded-full p-1 text-red-500 hover:bg-red-500/10"
                >
                  <Heart className="h-4 w-4 fill-current" />
                </button>
              }
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function RecentTab() {
  const { listings } = useMarket();
  const [ids, clear] = useRecent();
  const items = ids.map((id) => listings.find((l) => l.id === id)).filter((l): l is Listing => Boolean(l));
  return (
    <div>
      {items.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted">최근에 본 작품이 없어요.</p>
      ) : (
        <>
          <div className="flex justify-end px-1 pb-1">
            <button type="button" onClick={clear} className="text-xs text-muted hover:text-foreground">
              기록 지우기
            </button>
          </div>
          <ul>
            {items.map((l) => (
              <StockRow key={l.id} l={l} />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

// ── 실시간 ────────────────────────────────────────────

type LiveSort = "up" | "down" | "volume" | "bot";
const LIVE_SORTS: { key: LiveSort; label: string }[] = [
  { key: "up", label: "급상승" },
  { key: "down", label: "급하락" },
  { key: "volume", label: "거래 많은" },
  { key: "bot", label: "봇 매매" }, // 모의 시장의 봇 체결 (bots.ts)
];

// 시세가 4초마다 바뀌므로 순위도 실시간으로 바뀐다
function LiveTab() {
  const { listings, lives } = useMarket();
  const [sort, setSort] = useState<LiveSort>("up");
  const rows = listings
    .filter((l) => lives[l.id])
    .sort((a, b) => {
      const la = lives[a.id]!;
      const lb = lives[b.id]!;
      if (sort === "volume") return lb.volume - la.volume;
      return sort === "up" ? changeRate(lb) - changeRate(la) : changeRate(la) - changeRate(lb);
    })
    .slice(0, 15);

  return (
    <div>
      <div className="mb-2 flex rounded-lg bg-foreground/[0.05] p-0.5 text-xs">
        {LIVE_SORTS.map((s) => (
          <button
            key={s.key}
            type="button"
            onClick={() => setSort(s.key)}
            aria-pressed={sort === s.key}
            className={`flex-1 rounded-md py-1 font-medium ${sort === s.key ? "bg-background shadow-sm" : "text-muted hover:text-foreground"}`}
          >
            {s.label}
          </button>
        ))}
      </div>
      {sort === "bot" ? (
        <>
          <BotTape listings={listings} lives={lives} />
          <p className="mt-2 px-1 text-xs text-muted">모의 시장의 봇 거래예요. 실제 회원 거래가 아니고, 가치에는 영향이 없어요.</p>
        </>
      ) : (
        <>
          <ol>
            {rows.map((l, i) => (
              <StockRow key={l.id} l={l} rank={i + 1} showVolume={sort === "volume"} />
            ))}
          </ol>
          <p className="mt-2 px-1 text-xs text-muted">모의 가치가 4초마다 바뀌어 순위도 실시간으로 바뀌어요.</p>
        </>
      )}
    </div>
  );
}

// ── 공통 ─────────────────────────────────────────────

function StockRow({
  l,
  rank,
  showVolume = false,
  action,
}: {
  l: Listing;
  rank?: number;
  showVolume?: boolean;
  action?: React.ReactNode;
}) {
  const { lives } = useMarket();
  const m = useMoney();
  const live = lives[l.id];
  const rate = live ? changeRate(live) : 0;
  return (
    <li className="flex items-center gap-1">
      <Link href={`/listing/${l.id}`} className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-2 hover:bg-foreground/[0.05]">
        {rank !== undefined ? (
          <span className="w-5 shrink-0 text-xs font-semibold text-muted tabular-nums">{rank}</span>
        ) : (
          <Dot l={l} />
        )}
        <span className="min-w-0 flex-1 truncate text-sm font-medium">{l.title}</span>
        {live && (
          <span className="text-right text-sm tabular-nums">
            <span className="block">{showVolume ? m.compact(live.volume) : m.amount(live.price)}</span>
            <span className={`text-xs ${toneOf(rate)}`}>{pct(rate)}</span>
          </span>
        )}
      </Link>
      {action}
    </li>
  );
}

function Dot({ l }: { l: Listing }) {
  return <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: CATEGORY_COLOR[l.category] }} role="img" aria-label={l.category} title={l.category} />;
}
