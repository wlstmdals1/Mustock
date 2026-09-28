"use client";

import Link from "next/link";
import { useMarket, usePortfolioTotals } from "@/app/lib/market";
import { won, pct, signed } from "@/app/lib/format";
import { ChangeBadge } from "@/app/components/ChangeBadge";

export default function PortfolioPage() {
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
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">내 포트폴리오</h1>
        <button
          type="button"
          onClick={() => {
            if (confirm("잔고와 보유 종목을 초기화할까요?")) reset();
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
          <div className="text-sm text-muted">현금</div>
          <div className="mt-1 tabular-nums">{won(cash)}</div>
        </div>
        <div>
          <div className="text-sm text-muted">주식 평가액</div>
          <div className="mt-1 tabular-nums">{won(stockValue)}</div>
          <div
            className={`text-xs tabular-nums ${
              evalPL >= 0 ? "text-red-600" : "text-blue-600"
            }`}
          >
            평가손익 {signed(evalPL)}원
          </div>
        </div>
      </div>

      {/* 보유 종목 */}
      <h2 className="mb-3 mt-8 font-semibold">보유 종목</h2>
      {rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-foreground/15 p-10 text-center text-sm text-muted">
          아직 보유한 종목이 없어요.
          <div className="mt-3">
            <Link
              href="/"
              className="rounded-lg bg-accent px-4 py-2 text-background hover:opacity-90"
            >
              시세판 보러가기
            </Link>
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-foreground/10">
          <table className="w-full text-sm">
            <thead className="border-b border-foreground/10 bg-foreground/[0.02] text-muted">
              <tr>
                <th className="px-4 py-2.5 text-left font-medium">종목</th>
                <th className="px-4 py-2.5 text-right font-medium">수량</th>
                <th className="px-4 py-2.5 text-right font-medium">평단</th>
                <th className="px-4 py-2.5 text-right font-medium">현재가</th>
                <th className="px-4 py-2.5 text-right font-medium">평가손익</th>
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
    </main>
  );
}
