"use client";

import { useState } from "react";
import Link from "next/link";
import { TriangleAlert } from "lucide-react";
import { useMarket, usePortfolioTotals } from "@/app/lib/market";
import { DELIST_GRACE_MS, type Order } from "@/app/lib/orders";
import { CurtainCall } from "@/app/components/CurtainCall";
import { FillTicket } from "@/app/components/FillTicket";
import { Rail } from "@/app/components/HomeStories";
import { Sheet } from "@/app/components/Sheet";
import { won, pct, signed, KST } from "@/app/lib/format";
import { ChangeBadge, signClass } from "@/app/components/ChangeBadge";
import { AuthGate } from "@/app/components/AuthGate";
import { Term } from "@/app/components/Term";
import { RangeBar } from "@/app/components/RangeBar";
import { TERMS } from "@/app/lib/terms";
import { SEED_CASH } from "@/app/lib/data";
import { daySummary } from "@/app/lib/day-summary";
import { LevelCard } from "@/app/components/LevelBadge";
import { CardAlbum } from "@/app/components/CardAlbum";

const TICKET_MAX = 30; // 내 티켓 줄에 그리는 최대 장수

export default function PortfolioPage() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      <AuthGate preview={<PortfolioPreview />}>
        <Portfolio />
      </AuthGate>
    </main>
  );
}

// 로그인 전: 이렇게 생긴 계좌를 받는다는 예시 (지금 거래 중인 인기 작품 3편을 각 10주씩 산 가정, 숫자는 실시간 가치로).
// 진짜 계좌로 오해하지 않게 '예시'를 제목과 표에 함께 단다
function PortfolioPreview() {
  const { listings, lives } = useMarket();
  const picks = listings
    .filter((l) => lives[l.id] && l.poster)
    .sort((a, b) => lives[b.id].volume - lives[a.id].volume)
    .slice(0, 3)
    .map((l) => {
      const price = lives[l.id].price;
      const avg = Math.round(lives[l.id].prevClose * 0.97); // 며칠 전 조금 싸게 산 가정
      return { l, price, avg, qty: 10 };
    });
  const invested = picks.reduce((s, p) => s + p.avg * p.qty, 0);
  const value = picks.reduce((s, p) => s + p.price * p.qty, 0);
  const total = SEED_CASH - invested + value;
  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight">{TERMS.portfolio.label}</h1>
      <p className="mt-1 text-sm text-muted">로그인하면 가상 투자금 1,000만 원이 든 내 계좌가 생겨요. 아래는 예시예요.</p>
      <div className="max-w-xl">
      <div className="mt-5 rounded-2xl border border-dashed border-foreground/20 p-5">
        <span className="rounded bg-foreground/[0.08] px-1.5 py-0.5 text-xs font-semibold text-muted">예시 계좌</span>
        <div className="mt-3 text-sm text-muted">총자산</div>
        <div className="mt-1 flex items-baseline gap-2">
          <span className="text-3xl font-bold tabular-nums">{won(total)}</span>
          <span className={`font-semibold tabular-nums ${signClass(total - SEED_CASH)}`}>{pct(((total - SEED_CASH) / SEED_CASH) * 100)}</span>
        </div>
        {picks.length > 0 && (
          <ul className="mt-4 divide-y divide-foreground/5 text-sm">
            {picks.map(({ l, price, avg, qty }) => (
              <li key={l.id} className="flex items-center justify-between gap-3 py-2.5">
                <span className="min-w-0 truncate font-medium">{l.title}</span>
                <span className="shrink-0 text-right tabular-nums">
                  <span className="text-muted">{qty}주 · </span>
                  <span className={signClass((price - avg) * qty)}>{signed((price - avg) * qty)}원</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="mt-5 flex flex-col gap-2 sm:flex-row">
        <Link href="/login?next=/portfolio" className="rounded-full bg-accent px-6 py-3 text-center font-semibold text-background hover:opacity-90">
          1,000만 원으로 시작하기
        </Link>
        <Link href="/explore" className="rounded-full border border-foreground/15 px-6 py-3 text-center font-medium hover:bg-foreground/[0.06]">
          작품 둘러보기
        </Link>
      </div>
      </div>
    </>
  );
}

const SETTLED_SHOWN_DAYS = 30; // 상장 폐지 정산 내역은 최근 30일만

function Portfolio() {
  const { listings, lives, holdings, orders, subs, dividends, cancelIpo, reset } = useMarket();
  // 내 티켓: 체결된 투자(매수)만, 최신순 (orders 는 이미 최신순).
  // 지금 작품 목록에서 빠진 작품(최종 막으로 정산·상장 폐지)의 티켓은 보여 주지 않는다 — 주문 기록은 그대로 남는다
  const listed = new Set(listings.map((l) => l.id));
  const tickets = orders.filter((o) => o.side === "buy" && o.status === "filled" && o.fillPrice !== undefined && listed.has(o.listingId));
  // 투자한 작품 줄의 '표 N장' → 그 작품 표만 (투자한 작품과 내 티켓이 같은 작품을 따로 보여 주던 것을 잇는다)
  const ticketCount = new Map<string, number>();
  for (const o of tickets) ticketCount.set(o.listingId, (ticketCount.get(o.listingId) ?? 0) + 1);
  const [ticketFor, setTicketFor] = useState<string | null>(null);
  const shownTickets = ticketFor ? tickets.filter((o) => o.listingId === ticketFor) : tickets;
  function showTickets(id: string) {
    setTicketFor(id);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById("my-tickets")?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }
  const openSubs = subs.filter((s) => s.status === "open");
  const { cash, stockValue, total, totalReturn, evalPL } = usePortfolioTotals();

  const byId = new Map(listings.map((l) => [l.id, l]));

  // 목록에 없는 작품은 마지막으로 본 가치로 보여 준다. 실제 목록에서 사라진 것을 확인한 작품(missingSince)만 정산 대기이고,
  // 그 밖에는 작품 목록을 아직 받는 중이다 (처음 몇 초는 화면이 샘플 목록을 들고 있어서 보유 작품이 모두 목록에 없다)
  const rows = Object.entries(holdings)
    .map(([id, h]) => {
      const listing = byId.get(id);
      const missing = !listing && h.missingSince !== undefined;
      const price = lives[id]?.price ?? h.last ?? h.avg;
      const value = price * h.qty;
      const cost = h.avg * h.qty;
      const title = listing?.title ?? h.title ?? (missing ? "최종 막을 내린 작품" : "작품");
      const live = listing && lives[id];
      const day = live ? daySummary(live.minutes ?? [], live.price, live.prevClose) : undefined;
      return { id, title, missing, loading: !listing && !missing, price, h, value, pl: value - cost, day };
    })
    .sort((a, b) => b.value - a.value);

  const [openedAt] = useState(() => Date.now());
  const [curtain, setCurtain] = useState<Order | null>(null);
  const [resetting, setResetting] = useState(false);
  const recentSettled = orders.filter(
    (o) => o.delisted && o.status === "filled" && (o.filledAt ?? 0) > openedAt - SETTLED_SHOWN_DAYS * 86400000
  );

  return (
    <>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">{TERMS.portfolio.label}</h1>
        <button
          type="button"
          onClick={() => setResetting(true)}
          className="rounded-lg border border-foreground/10 px-3 py-1.5 text-sm text-muted hover:text-foreground"
        >
          연습 초기화
        </button>
      </div>
      <LevelCard />
      {resetting && (
        <Sheet label="연습 초기화 확인" onClose={() => setResetting(false)} center="sm">
          <div className="rounded-t-2xl border border-foreground/10 bg-background p-5 shadow-2xl sm:rounded-2xl">
            <h2 className="text-xl font-bold">처음부터 다시 할까요?</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              투자 가능 금액이 {won(SEED_CASH)}으로 돌아가고, 투자한 작품·주문 내역·업적·출석 기록이 모두 지워져요. 되돌릴 수 없어요.
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setResetting(false)} className="rounded-xl bg-foreground/[0.06] py-3 font-semibold">
                취소
              </button>
              <button
                type="button"
                onClick={() => {
                  reset();
                  setResetting(false);
                }}
                className="rounded-xl bg-red-600 py-3 font-bold text-white"
              >
                처음부터 다시 하기
              </button>
            </div>
          </div>
        </Sheet>
      )}

      {/* 상장 폐지 정산 알림 */}
      {recentSettled.length > 0 && (
        <div className="mb-6 rounded-xl border border-amber-500/30 bg-amber-500/[0.06] p-4">
          <p className="flex items-center gap-1.5 font-semibold">
            <TriangleAlert className="h-4 w-4 text-amber-600" />
            최종 막을 내린 작품을 정산했어요
          </p>
          <ul className="mt-2 flex flex-col gap-1 text-sm">
            {recentSettled.map((o) => (
              <li key={o.id} className="flex flex-wrap justify-between gap-x-3 tabular-nums">
                <span className="font-medium">{o.title ?? "최종 막을 내린 작품"}</span>
                <span className="text-muted">
                  {o.qty}주 × {won(o.fillPrice!)} = <span className="font-semibold text-foreground">{won(o.fillPrice! * o.qty)}</span> 회수 ·{" "}
                  {new Date(o.filledAt!).toLocaleDateString("ko-KR", KST)}
                  {" · "}
                  <button type="button" onClick={() => setCurtain(o)} className="font-medium text-foreground underline-offset-2 hover:underline">
                    커튼콜 다시 보기
                  </button>
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted">마지막으로 거래된 가치로 전량 회수해서 투자 가능 금액에 넣었어요.</p>
        </div>
      )}
      {curtain && <CurtainCall orders={[curtain]} onClose={() => setCurtain(null)} />}

      {/* 자산 요약 */}
      <div className="grid gap-3 rounded-xl border border-foreground/10 p-5 sm:grid-cols-4">
        <div className="sm:col-span-2">
          <div className="text-sm text-muted">총자산</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-3xl font-bold tabular-nums">{won(total)}</span>
            <span
              className={`font-semibold tabular-nums ${
                signClass(totalReturn)
              }`}
            >
              {pct(totalReturn)}
            </span>
          </div>
        </div>
        <div>
          <div className="text-sm text-muted">
            <Term k="cash" />
          </div>
          <div className="mt-1 tabular-nums">{won(cash)}</div>
        </div>
        <div>
          <div className="text-sm text-muted">
            <Term k="evalValue" />
          </div>
          <div className="mt-1 tabular-nums">{won(stockValue)}</div>
          <div
            className={`text-xs tabular-nums ${
              signClass(evalPL)
            }`}
          >
            {TERMS.pl.label} {signed(evalPL)}원
          </div>
        </div>
      </div>

      {/* 사전 예매한 작품 */}
      {openSubs.length > 0 && (
        <>
          <h2 className="mb-3 mt-8 font-semibold">사전 예매한 작품</h2>
          <ul className="divide-y divide-foreground/5 rounded-xl border border-foreground/10">
            {openSubs.map((s) => {
              const l = byId.get(s.listingId);
              const dday = l?.info.openDay;
              return (
                <li key={s.listingId} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-sm">
                  <Link href={`/listing/${s.listingId}`} className="font-medium hover:underline">
                    {s.title}
                  </Link>
                  {dday !== undefined && dday > 0 && (
                    <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-xs font-semibold text-amber-600">{l?.category === "영화" ? "개봉" : "개막"} D-{dday}</span>
                  )}
                  <span className="ml-auto tabular-nums text-muted">
                    {s.qty}주 × 예매가 {won(s.price)} = <span className="font-semibold text-foreground">{won(s.qty * s.price)}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => cancelIpo(s.listingId)}
                    className="text-xs text-muted underline-offset-2 hover:text-foreground hover:underline"
                  >
                    예매 취소
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="mt-1.5 text-xs text-muted">예매금은 개봉·개막일까지 묶여 있고, 배정받지 못한 만큼 돌려받아요.</p>
        </>
      )}

      {/* 보유 종목 */}
      <h2 className="mb-3 mt-8 font-semibold">{TERMS.holdings.label}</h2>
      {rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-foreground/15 p-10 text-center text-sm text-muted">
          아직 투자한 작품이 없어요.
          <div className="mt-3">
            <Link
              href="/explore"
              className="rounded-lg bg-accent px-4 py-2 text-background hover:opacity-90"
            >
              {TERMS.market.label} 둘러보기
            </Link>
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-foreground/10">
          <table className="w-full text-sm">
            <thead className="border-b border-foreground/10 bg-foreground/[0.02] text-muted">
              <tr>
                <th className="px-3 py-2.5 text-left font-medium @2xl:px-4">
                  <Term k="listing" align="left" />
                </th>
                <th className="px-3 py-2.5 text-right font-medium @2xl:px-4">지분</th>
                {/* 폰: 평균 투자가·현재 가치는 작품명 아래 한 줄로 (예상 수익이 화면 밖으로 밀리지 않게) */}
                <th className="hidden px-4 py-2.5 text-right font-medium @2xl:table-cell">
                  <Term k="avg" align="right" />
                </th>
                <th className="hidden px-4 py-2.5 text-right font-medium @2xl:table-cell">
                  <Term k="price" align="right" />
                </th>
                <th className="px-3 py-2.5 text-right font-medium @2xl:px-4">
                  <Term k="pl" align="right" />
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ id, title, missing, loading, price, h, pl, day }) => (
                <tr
                  key={id}
                  className="border-b border-foreground/5 last:border-0 hover:bg-accent/[0.06]"
                >
                  <td className="px-3 py-3 @2xl:px-4">
                    {missing ? (
                      <>
                        <span className="font-medium text-muted">{title}</span>
                        <span
                          title={`목록에서 사라진 작품이에요. ${DELIST_GRACE_MS / 3600000}시간 넘게 돌아오지 않으면 마지막 가치로 전량 회수돼요.`}
                          className="ml-1.5 whitespace-nowrap rounded bg-amber-500/15 px-1.5 py-0.5 text-xs font-semibold text-amber-600"
                        >
                          최종 막 · 정산 대기
                        </span>
                      </>
                    ) : loading ? (
                      <>
                        <span className="font-medium text-muted">{title}</span>
                        <span className="ml-1.5 whitespace-nowrap text-xs text-muted">불러오는 중…</span>
                      </>
                    ) : (
                      <Link href={`/listing/${id}`} className="font-medium hover:underline">
                        {title}
                      </Link>
                    )}
                    {ticketCount.has(id) && (
                      <button
                        type="button"
                        onClick={() => showTickets(id)}
                        aria-label={`${title} 표 ${ticketCount.get(id)}장 보기`}
                        className="hit-44 ml-1.5 whitespace-nowrap rounded-full bg-foreground/[0.06] px-2 py-0.5 align-[1px] text-xs text-muted hover:bg-foreground/[0.1] hover:text-foreground"
                      >
                        표 {ticketCount.get(id)}장
                      </button>
                    )}
                    <div className="mt-0.5 text-xs text-muted tabular-nums @2xl:hidden">
                      평균 {won(h.avg)} · 현재 {won(price)}
                    </div>
                    {/* 오늘 최저~최고 사이 지금 위치 (작품이 여러 개라 문장 없이 막대만 — 문장은 마우스를 올리면·화면 읽기 프로그램에) */}
                    {day && (
                      <div className="mt-1.5 flex items-center gap-2 text-xs text-muted" title={day.text}>
                        오늘
                        <RangeBar lo={day.low} hi={day.high} value={price} className="w-20" />
                        <span className="sr-only">{day.text}</span>
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums @2xl:px-4">{h.qty}</td>
                  <td className="hidden px-4 py-3 text-right tabular-nums @2xl:table-cell">{won(h.avg)}</td>
                  <td className="hidden px-4 py-3 text-right tabular-nums @2xl:table-cell">{won(price)}</td>
                  <td className="whitespace-nowrap px-3 py-3 text-right @2xl:px-4">
                    <div className="tabular-nums">
                      <span className={signClass(pl)}>
                        {signed(pl)}원
                      </span>
                    </div>
                    <div className="text-xs">
                      <ChangeBadge current={price} base={h.avg} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 내 티켓: 지금 목록에 있는 작품에 투자한 표를 모아 본다. 다 회수한 작품의 표는 꼬리표를 뗀 모습 */}
      {tickets.length > 0 && (
        <>
          <h2 id="my-tickets" className="mb-1 mt-8 flex scroll-mt-24 flex-wrap items-baseline gap-x-2 font-semibold">
            내 티켓
            <span className="text-sm font-normal tabular-nums text-muted">{shownTickets.length}장</span>
            {ticketFor && (
              <span className="text-sm font-normal text-muted">
                · {rows.find((r) => r.id === ticketFor)?.title ?? "이 작품"} 표만{" "}
                <button type="button" onClick={() => setTicketFor(null)} className="hit-44 font-medium text-foreground underline-offset-4 hover:underline">
                  전체 보기
                </button>
              </span>
            )}
          </h2>
          {/* 표마다 아래 여백(pb-4): 다 회수한 표의 내려앉은 꼬리표가 가로 스크롤 칸에 잘리지 않게 */}
          <Rail key={ticketFor ?? "all"} label="내 티켓" arrowTop="top-[60px]">
            {shownTickets.slice(0, TICKET_MAX).map((o) => (
              <li key={o.id} className="w-80 shrink-0 snap-start pb-4 pt-1">
                <FillTicket
                  order={o}
                  listing={listings.find((l) => l.id === o.listingId)}
                  link
                  kept={holdings[o.listingId] ? "held" : "used"}
                />
              </li>
            ))}
          </Rail>
          {shownTickets.length > TICKET_MAX && <p className="mt-1 text-xs text-muted">최근 {TICKET_MAX}장만 보여요.</p>}
        </>
      )}

      {/* 포스터 카드 앨범 · 내 수집 (마니아 배지 · 대표 칭호) */}
      <CardAlbum />

      {/* 흥행 보너스 내역 */}
      {dividends.length > 0 && (
        <>
          <h2 className="mb-3 mt-8 flex items-baseline gap-2 font-semibold">
            흥행 보너스
            <span className="text-sm font-normal text-muted">
              모두 {won(dividends.reduce((s, d) => s + d.perShare * d.qty, 0))}
            </span>
          </h2>
          <ul className="divide-y divide-foreground/5 rounded-xl border border-foreground/10">
            {dividends.slice(0, 20).map((d) => (
              <li key={d.key} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 px-4 py-3 text-sm">
                <Link href={`/listing/${d.listingId}`} className="font-medium hover:underline">
                  {d.title}
                </Link>
                <span className="text-muted">{d.reason}</span>
                <span className="ml-auto tabular-nums text-muted">
                  1주당 {won(d.perShare)} × {d.qty}주 = <span className="font-semibold text-up">+{won(d.perShare * d.qty)}</span> ·{" "}
                  {new Date(d.at).toLocaleDateString("ko-KR", KST)}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-1.5 text-xs text-muted">
            누적 관객 돌파·흥행 순위 1위 등극 소식이 나올 때 갖고 있던 작품은 1주당 흥행 보너스를 받아요.
          </p>
        </>
      )}
    </>
  );
}
