"use client";

import Link from "next/link";
import { useMarket, usePortfolioTotals } from "@/app/lib/market";
import { won, pct, signed } from "@/app/lib/format";
import { ChangeBadge } from "@/app/components/ChangeBadge";
import { AuthGate } from "@/app/components/AuthGate";
import { Term } from "@/app/components/Term";
import { TERMS } from "@/app/lib/terms";

export default function PortfolioPage() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      <AuthGate>
        <Portfolio />
      </AuthGate>
    </main>
  );
}

function Portfolio() {
  const { listings, lives, holdings, reset } = useMarket();
  const { cash, stockValue, total, totalReturn, evalPL } = usePortfolioTotals();

  const byId = new Map(listings.map((l) => [l.id, l]));

  const rows = Object.entries(holdings)
    .map(([id, h]) => {
      const listing = byId.get(id);
      const live = lives[id];
      if (!listing || !live) return null;
      const value = live.price * h.qty;
      const cost = h.avg * h.qty;
      return { id, listing, live, h, value, pl: value - cost };
    })
    .filter((r): r is NonNullable<typeof r> => r !== null)
    .sort((a, b) => b.value - a.value);

  return (
    <>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">{TERMS.portfolio.label}</h1>
        <button
          type="button"
          onClick={() => {
            if (confirm("투자 가능 금액과 투자한 작품을 처음으로 되돌릴까요?")) reset();
          }}
          className="rounded-lg border border-foreground/10 px-3 py-1.5 text-sm text-muted hover:text-foreground"
        >
          연습 초기화
        </button>
      </div>

      {/* 자산 요약 */}
      <div className="grid gap-3 rounded-xl border border-foreground/10 p-5 sm:grid-cols-4">
        <div className="sm:col-span-2">
          <div className="text-sm text-muted">총자산</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-3xl font-bold tabular-nums">{won(total)}</span>
            <span
              className={`font-semibold tabular-nums ${
                totalReturn >= 0 ? "text-red-600" : "text-blue-600"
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
              evalPL >= 0 ? "text-red-600" : "text-blue-600"
            }`}
          >
            {TERMS.pl.label} {signed(evalPL)}원
          </div>
        </div>
      </div>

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
                <th className="px-4 py-2.5 text-left font-medium">
                  <Term k="listing" align="left" />
                </th>
                <th className="px-4 py-2.5 text-right font-medium">지분</th>
                <th className="px-4 py-2.5 text-right font-medium">
                  <Term k="avg" align="right" />
                </th>
                <th className="px-4 py-2.5 text-right font-medium">
                  <Term k="price" align="right" />
                </th>
                <th className="px-4 py-2.5 text-right font-medium">
                  <Term k="pl" align="right" />
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ id, listing, live, h, pl }) => (
                <tr
                  key={id}
                  className="border-b border-foreground/5 last:border-0 hover:bg-accent/[0.06]"
                >
                  <td className="px-4 py-3">
                    <Link href={`/listing/${id}`} className="font-medium hover:underline">
                      {listing.title}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{h.qty}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{won(h.avg)}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{won(live.price)}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="tabular-nums">
                      <span className={pl >= 0 ? "text-red-600" : "text-blue-600"}>
                        {signed(pl)}원
                      </span>
                    </div>
                    <div className="text-xs">
                      <ChangeBadge current={live.price} base={h.avg} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
