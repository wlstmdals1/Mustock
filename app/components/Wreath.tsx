"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { Listing } from "@/app/lib/data";
import { useMarket, usePortfolioTotals, type Live } from "@/app/lib/market";
import { useAuth } from "@/app/lib/auth-context";
import { hasBannedWord } from "@/app/lib/feed-filter";
import { timeAgo } from "@/app/lib/feed";
import { compactWon, won } from "@/app/lib/format";
import { createWreath, loadRecentWreaths, loadWreathRanking, loadWreaths, type Wreath } from "@/app/lib/wreaths";
import { countWatched } from "@/app/lib/diary";
import { RIBBON_MAX, RIBBON_PRESETS, WREATH, WREATH_DAYS, WREATH_TIERS, type WreathRank, type WreathTier } from "@/app/lib/wreath-core";
import { PosterThumb } from "./PosterThumb";
import { Sheet } from "./Sheet";

// 화환 그림: 꽃 원 + 가운데 + 리본 + 받침대 (직접 그린 SVG)
export function WreathIcon({ tier, size = 48 }: { tier: WreathTier; size?: number }) {
  const { petal, center } = WREATH[tier];
  const r = size / 2;
  const pr = size * 0.13;
  return (
    <svg aria-hidden width={size} height={size * 1.7} viewBox={`0 0 ${size} ${size * 1.7}`} className="shrink-0">
      <line x1={r - size * 0.18} y1={size * 0.9} x2={r - size * 0.3} y2={size * 1.68} stroke="#7c6a55" strokeWidth={2} />
      <line x1={r + size * 0.18} y1={size * 0.9} x2={r + size * 0.3} y2={size * 1.68} stroke="#7c6a55" strokeWidth={2} />
      {Array.from({ length: 14 }, (_, i) => {
        const a = (i / 14) * Math.PI * 2;
        return <circle key={i} cx={r + Math.cos(a) * (r - pr - 2)} cy={r + Math.sin(a) * (r - pr - 2)} r={pr} fill={petal} />;
      })}
      <circle cx={r} cy={r} r={r * 0.38} fill={center} />
      <rect x={r - 5} y={r * 1.5} width={10} height={size * 0.55} fill="#fafafa" opacity={0.9} />
    </svg>
  );
}

const SIZE: Record<WreathTier, number> = { small: 44, flower: 56, gold: 70 };
const SHOWN_ON_STAGE = 6;

// 작품 화면(관객 토론 탭 위): 이 작품에 놓인 화환 · 이번 주 화환 순위 · 화환 보내기.
// 토론 카드 안에서 한 칸으로 (카드 안에 또 카드를 두지 않는다). 화환이 없으면 한 줄만
export function WreathBox({ listing }: { listing: Listing }) {
  const { user, ready } = useAuth();
  const { spendable } = usePortfolioTotals();
  const [list, setList] = useState<Wreath[] | null>(null);
  const [rank, setRank] = useState<number>();
  const [open, setOpen] = useState(false);
  const [tick, setTick] = useState(0); // 보낸 뒤 다시 불러오기
  const [sent, setSent] = useState<WreathTier>(); // 방금 보낸 화환 (무대에 올라오는 순간)
  const [now] = useState(() => Date.now()); // 몇 분 전 표시 기준 (그리는 중에 시계를 읽지 않게)

  useEffect(() => {
    let alive = true;
    Promise.all([loadWreaths(listing.id).catch(() => []), loadWreathRanking().catch(() => [] as WreathRank[])]).then(([w, ranking]) => {
      if (!alive) return;
      setList(w);
      const i = ranking.findIndex((r) => r.listingId === listing.id);
      setRank(i >= 0 ? i + 1 : undefined);
    });
    return () => {
      alive = false;
    };
  }, [listing.id, tick]);

  // 보낼 수 없을 때는 꺼진 버튼 대신 이유를 (번 돈이 가장 작은 화환 값보다 적으면).
  // 게스트(익명 계정)는 보낼 수 없다 — 버튼 한 번으로 계정을 여러 개 만들어 순위를 채울 수 있어서 (firestore.rules wreaths: member()).
  // Google 로 로그인하면 지금 게스트 기록이 그대로 이어진다 (로그인 화면이 게스트 계정에 Google 을 붙인다)
  const guest = user?.provider === "guest";
  const login = `/login?next=${encodeURIComponent(`/listing/${listing.id}/talk`)}`;
  const action =
    ready && !user ? (
      list?.length === 0 ? null : (
      <Link href={login} className="hit-44 shrink-0 rounded-lg bg-foreground/[0.06] px-3 py-1.5 text-sm font-semibold hover:bg-foreground/[0.1]">
        로그인하고 보내기
      </Link>
      )
    ) : !user ? null : guest ? (
      <Link href={login} className="hit-44 shrink-0 rounded-lg bg-foreground/[0.06] px-3 py-1.5 text-sm font-semibold hover:bg-foreground/[0.1]">
        Google로 로그인
      </Link>
    ) : spendable >= WREATH.small.price ? (
      <button type="button" onClick={() => setOpen(true)} className="hit-44 shrink-0 rounded-lg bg-accent px-3 py-1.5 text-sm font-bold text-background hover:opacity-90">
        화환 보내기
      </button>
    ) : (
      <span className="shrink-0 text-right text-xs text-muted">수익 {compactWon(WREATH.small.price)} 원부터 보낼 수 있어요</span>
    );

  return (
    <section aria-labelledby="wreath-title" className="border-b border-foreground/10 pb-4">
      <div className="flex items-center justify-between gap-3">
        <h2 id="wreath-title" className="font-semibold">
          응원 화환{" "}
          <span className="ml-1 text-xs font-normal tabular-nums text-muted">
            {list ? (list.length ? `${list.length}개` : "아직 없어요") : ""}
            {rank && ` · 이번 주 ${rank}위`}
          </span>
        </h2>
        {action}
      </div>
      {guest && (
        <p className="mt-1.5 text-sm text-muted">
          응원 화환은 Google 계정으로 로그인한 회원만 보낼 수 있어요. 화환을 보내고 싶다면 Google로 로그인해 주세요. 지금까지의 게스트 투자 기록은 그대로 이어져요.
        </p>
      )}
      {sent && (
        <p role="status" className="mt-2 text-sm font-semibold">
          {WREATH[sent].name}을 무대에 올렸어요. {WREATH_DAYS}일 동안 이 작품 화면에 놓여요.
        </p>
      )}
      {list && list.length > 0 && (
        <>
          {/* 무대 바닥에 늘어선 화환 (큰 화환일수록 크게). 폭이 모자라면 옆으로 넘긴다 (잘리지 않게) */}
          <ul aria-hidden className="mt-3 flex snap-x items-end gap-2 overflow-x-auto rounded-xl bg-[linear-gradient(transparent_60%,rgb(120_80_50/0.25)_60%)] px-2 pt-2 [scrollbar-width:none]">
            {list.slice(0, SHOWN_ON_STAGE).map((w, i) => (
              <li key={w.id} className={`flex w-[72px] shrink-0 snap-start flex-col items-center ${sent && i === 0 ? "animate-ticket-in" : ""}`}>
                <WreathIcon tier={w.tier} size={SIZE[w.tier]} />
                <span className="mt-0.5 line-clamp-2 text-center text-[11px] leading-tight">{w.text}</span>
              </li>
            ))}
          </ul>
          <ul className="mt-2 text-sm">
            {list.slice(0, 5).map((w) => (
              <li key={w.id} className="flex items-center gap-2 border-t border-foreground/5 py-1.5">
                <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: WREATH[w.tier].petal }} />
                <span className="shrink-0 font-semibold">{WREATH[w.tier].name}</span>
                <span className="min-w-0 truncate text-muted">
                  · {w.author} “{w.text}”
                </span>
                <span className="ml-auto shrink-0 text-xs text-muted">{timeAgo(w.at, now)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {open && (
        <SendWreath
          listing={listing}
          onClose={() => setOpen(false)}
          onSent={(t) => {
            setOpen(false);
            setSent(t);
            setTick((x) => x + 1);
            window.dispatchEvent(new Event(WREATH_SENT));
          }}
        />
      )}
    </section>
  );
}

// 화환 보내기 창: 화환 고르기 · 리본 문구(직접 쓰기) · 투자로 번 돈 안에서만
function SendWreath({ listing, onClose, onSent }: { listing: Listing; onClose: () => void; onSent: (tier: WreathTier) => void }) {
  const { user } = useAuth();
  const { spendOnWreath } = useMarket();
  const { spendable } = usePortfolioTotals();
  const [tier, setTier] = useState<WreathTier>("small"); // 되돌릴 수 없는 돈이라 기본은 가장 작은 화환
  const [text, setText] = useState(RIBBON_PRESETS[0]);
  const [round, setRound] = useState(0); // 내 일지에 남긴 이 작품 관람 횟수
  const ribbonRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!user) return;
    let alive = true;
    countWatched(user.id, listing.title, listing.category)
      .then((n) => alive && setRound(n))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [user, listing.title, listing.category]);
  const presets = RIBBON_PRESETS.map((p) => (round ? p.replace("N", String(round)) : p));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const price = WREATH[tier].price;
  const ribbon = text.trim();

  async function send() {
    if (!user || busy) return;
    if (!ribbon) return setError("리본 문구를 써 주세요.");
    if (hasBannedWord(ribbon)) return setError("리본에 쓸 수 없는 말이 있어요.");
    if (ribbon.includes("N회차")) return setError("‘N’ 자리에 몇 번째 관람인지 숫자를 써 주세요.");
    if (price > spendable) return setError("투자로 번 돈이 모자라요. 수익이 나면 보낼 수 있어요.");
    setBusy(true);
    setError("");
    try {
      // 화환을 먼저 놓고(실패하면 돈을 쓰지 않는다), 그다음 내 원장에서 뺀다
      await createWreath(user, { listingId: listing.id, tier, text: ribbon });
      const r = spendOnWreath({ listingId: listing.id, tier }, spendable);
      if (!r.ok) setError(r.error);
      else onSent(tier);
    } catch {
      setError("화환을 보내지 못했어요. 잠시 뒤 다시 해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet label={`${listing.title}에 화환 보내기`} onClose={onClose} center="sm">
      <div className="rounded-t-2xl bg-background p-5 sm:rounded-2xl">
        <h2 className="text-lg font-bold">{listing.title}에 화환 보내기</h2>
        <p className="mt-1 text-sm text-muted">
          투자로 번 돈으로만 보낼 수 있어요. 지금 쓸 수 있는 돈 <b className="tabular-nums text-foreground">{won(spendable)}</b>
        </p>
        <div role="radiogroup" aria-label="화환" className="mt-4 grid grid-cols-3 gap-2">
          {WREATH_TIERS.map((t) => {
            const on = t === tier;
            const can = WREATH[t].price <= spendable;
            return (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={on}
                disabled={!can}
                tabIndex={on ? 0 : -1}
                onClick={() => setTier(t)}
                onKeyDown={(e) => {
                  const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
                  if (!step) return;
                  e.preventDefault();
                  const ok = WREATH_TIERS.filter((x) => WREATH[x].price <= spendable);
                  const next = ok[(ok.indexOf(t) + step + ok.length) % ok.length];
                  if (!next) return;
                  setTier(next);
                  const group = e.currentTarget.parentElement;
                  requestAnimationFrame(() => group?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus());
                }}
                className={`flex flex-col items-center rounded-xl border-[1.5px] px-1 pb-2 pt-1 text-xs disabled:opacity-40 ${on ? "border-warn bg-warn/10" : "border-foreground/15"}`}
              >
                <WreathIcon tier={t} size={40} />
                <b className="mt-1 text-sm">{WREATH[t].name}</b>
                <span className="tabular-nums text-muted">{won(WREATH[t].price)}</span>
                {!can && <span className="text-[11px] text-muted">번 돈이 모자라요</span>}
              </button>
            );
          })}
        </div>
        <label htmlFor="ribbon" className="mt-4 block text-sm font-semibold">
          리본 문구
        </label>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {presets.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => {
                setText(p);
                const at = p.indexOf("N회차");
                if (at >= 0)
                  requestAnimationFrame(() => {
                    ribbonRef.current?.focus();
                    ribbonRef.current?.setSelectionRange(at, at + 1);
                  });
              }}
              aria-pressed={text === p}
              className={`hit-44 rounded-full border px-3 py-1.5 text-xs ${text === p ? "border-foreground text-foreground" : "border-foreground/15 text-muted"}`}
            >
              {p}
            </button>
          ))}
        </div>
        <input
          ref={ribbonRef}
          id="ribbon"
          value={text}
          onChange={(e) => setText(e.target.value.slice(0, RIBBON_MAX))}
          maxLength={RIBBON_MAX}
          placeholder="직접 쓰기"
          className="mt-2 w-full rounded-xl border border-foreground/15 bg-transparent px-3 py-2.5 text-base outline-none focus:border-foreground/40"
        />
        <p className="mt-1 text-right text-xs tabular-nums text-muted">
          {text.length} / {RIBBON_MAX}
        </p>
        {error && (
          <p role="alert" className="mt-2 text-sm text-danger">
            {error}
          </p>
        )}
        <p className="mt-3 text-xs leading-relaxed text-muted">
          <b className="font-semibold text-foreground">보내면 되돌릴 수 없어요.</b> 화환은 이 작품 화면에 {WREATH_DAYS}일 동안 놓이고, 쓴 돈은 ‘응원에 쓴 돈’으로 따로 적혀서 수익률 랭킹은 깎이지 않아요.
        </p>
        <div className="mt-3 grid grid-cols-[1fr_2fr] gap-2">
          <button type="button" onClick={onClose} className="rounded-xl bg-foreground/[0.06] py-3 font-semibold">
            닫기
          </button>
          <button type="button" onClick={send} disabled={busy || price > spendable} className="rounded-xl bg-accent py-3 font-bold text-background disabled:opacity-50">
            {busy ? "보내는 중…" : `${WREATH[tier].name} · ${compactWon(price)} 원 쓰기`}
          </button>
        </div>
      </div>
    </Sheet>
  );
}

// 작품 머리글 배지: 놓인 화환이 있으면 '화환 n개' → 관객 토론 탭 (없거나 불러오는 중이면 숨긴다)
// shortcut: 토론 탭에서는 WreathBox 와 한 번씩 따로 읽는다 — 읽기가 많아지면 둘이 같은 값을 쓰게
const WREATH_SENT = "mustock:wreath-sent"; // 이 화면에서 화환을 보냈다 → 배지 다시 읽기
export function WreathChip({ listingId }: { listingId: string }) {
  const [list, setList] = useState<Wreath[]>([]);
  useEffect(() => {
    let alive = true;
    const load = () =>
      loadWreaths(listingId)
        .then((w) => alive && setList(w))
        .catch(() => {});
    load();
    window.addEventListener(WREATH_SENT, load);
    return () => {
      alive = false;
      window.removeEventListener(WREATH_SENT, load);
    };
  }, [listingId]);
  if (!list.length) return null;
  const top = WREATH_TIERS.findLast((t) => list.some((w) => w.tier === t))!;
  return (
    <Link
      href={`/listing/${listingId}/talk`}
      className="hit-44 flex items-center gap-1 rounded-full border border-foreground/15 py-0.5 pl-1.5 pr-2 text-xs font-medium hover:bg-foreground/[0.06]"
    >
      <WreathIcon tier={top} size={14} />
      응원 화환 {list.length}개
    </Link>
  );
}

// 홈: 이번 주 화환 순위를 한 번 읽어 포스터 줄(WreathStand)과 순위(WreathRanking)가 같이 쓴다
export function useWreathRanking(): WreathRank[] {
  const [ranking, setRanking] = useState<WreathRank[]>([]);
  useEffect(() => {
    let alive = true;
    loadWreathRanking()
      .then((r) => alive && setRanking(r))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  return ranking;
}

// 포스터 오른쪽 아래에 서 있는 화환 (공연장 로비처럼, 큰 화환이 앞). 개수는 옆 글자가 말하므로 그림은 숨긴다
const STAND: Record<WreathTier, number> = { small: 22, flower: 26, gold: 30 };
export function WreathStand({ rank }: { rank: WreathRank }) {
  return (
    <span aria-hidden className="pointer-events-none absolute -bottom-2 -right-1.5 flex flex-row-reverse items-end">
      {rank.tiers.slice(0, 3).map((t, i) => (
        <span key={i} className="-ml-2 drop-shadow-[0_2px_3px_rgb(0_0_0/0.6)]" style={{ zIndex: 3 - i }}>
          <WreathIcon tier={t} size={STAND[t]} />
        </span>
      ))}
    </span>
  );
}

// 홈: 이번 주 응원 화환 순위 — 1위는 포스터 양옆으로 화환이 늘어선 로비, 2위부터는 한 줄씩 (화환이 하나도 없으면 숨긴다)
const LOBBY: Record<WreathTier, number> = { small: 32, flower: 40, gold: 48 };
export function WreathRanking({ ranking, listings, lives }: { ranking: WreathRank[]; listings: Listing[]; lives: Record<string, Live> }) {
  const byId = new Map(listings.map((l) => [l.id, l]));
  const rows = ranking.filter((r) => byId.has(r.listingId) && lives[r.listingId]).slice(0, 5);
  if (!rows.length) return null;
  const [top, ...rest] = rows;
  const topL = byId.get(top.listingId)!;
  // 큰 로비는 화환이 모였을 때만 (1위 3개 이상이거나 모두 합쳐 5개 이상). 그 전에는 받은 작품을 3편까지 한 줄씩 —
  // 화환 한두 개로 넓은 무대를 펼치면 빈 공연장처럼 보인다
  const total = rows.reduce((n, r) => n + r.count, 0);
  const lobby = top.count >= 3 || total >= 5;
  // 큰 화환이 포스터 가까이: 오른쪽·왼쪽 번갈아 (폰 폭에 맞게 4개까지)
  const shown = top.tiers.slice(0, 4);
  const right = shown.filter((_, i) => i % 2 === 0);
  const left = shown.filter((_, i) => i % 2 === 1).reverse();
  return (
    <section aria-labelledby="wreath-ranking" className="mb-8 mt-7">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 id="wreath-ranking" className="text-lg font-bold">
          응원 화환 순위
        </h2>
        <p className="text-xs text-muted">이번 주 · 투자로 번 돈으로 보낸 화환</p>
      </div>
      <div className={`grid gap-3 md:items-start ${lobby && rest.length ? "md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]" : ""}`}>
        {!lobby ? (
          <ul className="flex flex-col divide-y divide-foreground/5 rounded-2xl border border-foreground/10 px-3 md:max-w-xl">
            {rows.slice(0, 3).map((r) => {
              const l = byId.get(r.listingId)!;
              return (
                <li key={r.listingId}>
                  <Link href={`/listing/${l.id}/talk`} className="flex items-center gap-3 py-2.5 hover:underline">
                    <PosterThumb l={l} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs text-muted">{total === 1 ? "이번 주 첫 화환" : `화환 ${r.count}개`}</span>
                      <span className="block truncate text-sm font-semibold">{l.title}</span>
                      {r.ribbon && <span className="block truncate text-xs text-muted">“{r.ribbon}”</span>}
                    </span>
                    <span aria-hidden className="flex shrink-0 items-end">
                      {r.tiers.slice(0, 3).map((t, k) => (
                        <WreathIcon key={k} tier={t} size={26} />
                      ))}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
        <Link href={`/listing/${topL.id}/talk`} className="group block rounded-2xl border border-foreground/10 p-4 hover:bg-foreground/[0.03]">
          <div aria-hidden className="flex items-end justify-center gap-1 rounded-xl bg-[linear-gradient(transparent_62%,rgb(120_80_50/0.28)_62%)] px-2 pb-3 pt-2">
            {left.map((t, i) => (
              <WreathIcon key={`l${i}`} tier={t} size={LOBBY[t]} />
            ))}
            <span className="mx-1 shrink-0">
              <PosterThumb l={topL} size="hero" />
            </span>
            {right.map((t, i) => (
              <WreathIcon key={`r${i}`} tier={t} size={LOBBY[t]} />
            ))}
          </div>
          <p className="mt-3 truncate text-center font-bold group-hover:underline">
            <span className="mr-1.5 text-warn">1</span>
            {topL.title}
          </p>
          <p className="truncate text-center text-xs tabular-nums text-muted">
            화환 {top.count}개 · {won(top.amount)}어치{top.ribbon && ` · “${top.ribbon}”`}
          </p>
        </Link>
        )}
        {lobby && rest.length > 0 && (
          <ol start={2} className="flex flex-col divide-y divide-foreground/5 rounded-2xl border border-foreground/10 px-3">
            {rest.map((r, i) => {
              const l = byId.get(r.listingId)!;
              return (
                <li key={r.listingId}>
                  <Link href={`/listing/${l.id}/talk`} className="flex items-center gap-3 py-2.5 hover:underline">
                    <span aria-hidden className="w-4 text-center font-bold tabular-nums text-muted">{i + 2}</span>
                    <PosterThumb l={l} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{l.title}</span>
                      <span className="text-xs tabular-nums text-muted">
                        화환 {r.count}개 · {won(r.amount)}어치
                      </span>
                    </span>
                    <span aria-hidden className="flex shrink-0 items-end">
                      {r.tiers.slice(0, 3).map((t, k) => (
                        <WreathIcon key={k} tier={t} size={20} />
                      ))}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </section>
  );
}

// 피드가 비었을 때: 이번 주 작품에 실제로 놓인 화환 리본 (모의 글 없이 진짜 활동만)
export function RecentRibbons() {
  const { listings } = useMarket();
  const [list, setList] = useState<Wreath[]>([]);
  const [now] = useState(() => Date.now());
  useEffect(() => {
    let alive = true;
    loadRecentWreaths(20)
      .then((w) => alive && setList(w.filter((x) => x.at >= now - WREATH_DAYS * 86_400_000)))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [now]);
  const byId = new Map(listings.map((l) => [l.id, l]));
  const rows = list.filter((w) => byId.has(w.listingId)).slice(0, 5);
  if (!rows.length) return null;
  return (
    <section aria-labelledby="recent-ribbons" className="w-full max-w-md text-left">
      <h3 id="recent-ribbons" className="text-sm font-semibold">
        이번 주 작품에 놓인 응원 화환
      </h3>
      <ul className="mt-2 divide-y divide-foreground/5 rounded-2xl border border-foreground/10 px-3">
        {rows.map((w) => (
          <li key={w.id}>
            <Link href={`/listing/${w.listingId}/talk`} className="flex items-center gap-2.5 py-2.5 text-sm hover:underline">
              <WreathIcon tier={w.tier} size={26} />
              <span className="min-w-0 flex-1 truncate">
                <b className="font-semibold">{byId.get(w.listingId)!.title}</b>
                <span className="text-muted">
                  {" "}
                  · {w.author} “{w.text}”
                </span>
              </span>
              <span className="shrink-0 text-xs text-muted">{timeAgo(w.at, now)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

// 내 계좌 · 수집 탭: 보낸 화환
export function SentWreaths() {
  const { sentWreaths, spent, listings } = useMarket();
  const byId = new Map(listings.map((l) => [l.id, l]));
  const counts = new Map<string, number>();
  for (const w of sentWreaths) counts.set(w.listingId, (counts.get(w.listingId) ?? 0) + WREATH[w.tier].price);
  const fav = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const favTitle = fav && (byId.get(fav)?.title ?? sentWreaths.find((w) => w.listingId === fav)?.title);
  return (
    <section aria-labelledby="sent-wreaths" className="mt-8">
      <h2 id="sent-wreaths" className="mb-3 flex items-baseline gap-2 font-semibold">
        보낸 화환
        <span className="text-sm font-normal tabular-nums text-muted">{sentWreaths.length}개</span>
      </h2>
      {sentWreaths.length === 0 ? (
        <p className="text-sm text-muted">투자로 번 돈으로 좋아하는 작품에 화환을 보내 보세요. 작품 화면의 관객 토론 탭에서 보낼 수 있어요.</p>
      ) : (
        <div className="rounded-2xl border border-foreground/10 p-4">
          <div className="grid grid-cols-2 gap-2 text-xs text-muted">
            <div className="rounded-xl bg-foreground/[0.04] p-3">
              응원에 쓴 돈<b className="mt-0.5 block text-base tabular-nums text-foreground">{won(spent)}</b>
            </div>
            <div className="rounded-xl bg-foreground/[0.04] p-3">
              가장 많이 응원한 작품<b className="mt-0.5 block truncate text-base text-foreground">{favTitle ?? "-"}</b>
            </div>
          </div>
          <ul className="mt-2">
            {sentWreaths.slice(0, 10).map((w) => {
              const l = byId.get(w.listingId);
              const title = l?.title ?? w.title ?? "작품";
              const d = new Date(w.at + 9 * 3600000);
              return (
                <li key={`${w.listingId}:${w.at}`} className="flex items-center gap-3 border-t border-foreground/5 py-2 text-sm">
                  <WreathIcon tier={w.tier} size={22} />
                  {l ? (
                    <Link href={`/listing/${l.id}/talk`} className="min-w-0 truncate font-semibold hover:underline">
                      {title}
                    </Link>
                  ) : (
                    <span className="min-w-0 truncate font-semibold">{title}</span>
                  )}
                  <span className="ml-auto shrink-0 text-xs tabular-nums text-muted">
                    {WREATH[w.tier].name} · {d.getUTCMonth() + 1}/{d.getUTCDate()}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
