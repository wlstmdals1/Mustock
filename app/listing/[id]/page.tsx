"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMarket } from "@/app/lib/market";
import { CATEGORY_COLOR } from "@/app/lib/data";
import { won } from "@/app/lib/format";
import { PriceChart } from "@/app/components/PriceChart";
import { PriceHeadline } from "@/app/components/PriceHeadline";
import { TradePanel } from "@/app/components/TradePanel";

export default function ListingPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const { listings, lives, listingsLoaded, fundamentals } = useMarket();

  const listing = listings.find((l) => l.id === id);
  const hasLive = Boolean(listing && lives[id]);

  if (!hasLive) {
    return (
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <Link href="/" className="text-sm text-muted hover:text-foreground">
          ← 시세판으로
        </Link>
        <div className="mt-10 text-center text-muted">
          {listingsLoaded ? "종목을 찾을 수 없습니다." : "불러오는 중…"}
        </div>
      </main>
    );
  }

  const fund = fundamentals[id];

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      <Link href="/" className="text-sm text-muted hover:text-foreground">
        ← 시세판으로
      </Link>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span
          className="inline-block h-3 w-3 rounded-full"
          style={{ backgroundColor: CATEGORY_COLOR[listing!.category] }}
        />
        <h1 className="text-2xl font-bold tracking-tight">{listing!.title}</h1>
        <span className="rounded-full border border-foreground/10 px-2 py-0.5 text-xs text-muted">
          {listing!.ticker} · {listing!.category}
        </span>
        {fund && (
          <span className="rounded-full border border-green-600/40 px-2 py-0.5 text-xs font-medium text-green-600">
            실데이터 {fund.source} #{fund.rank}
          </span>
        )}
      </div>

      <div className="mt-2">
        <PriceHeadline id={id} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="flex flex-col gap-6">
          <div className="rounded-xl border border-foreground/10 p-4">
            <PriceChart id={id} />
            <p className="mt-2 text-xs text-muted">
              점선은 전일종가 기준선입니다. 시세는 4초마다 갱신됩니다.
              {fund && " 실제 박스오피스 순위가 상승/하락 방향에 반영됩니다."}
            </p>
          </div>

          <div className="rounded-xl border border-foreground/10 p-4">
            <h2 className="mb-2 font-semibold">작품 정보</h2>
            <p className="text-sm text-muted">{listing!.synopsis}</p>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-muted">분야</dt>
                <dd>{listing!.category}</dd>
              </div>
              <div>
                <dt className="text-muted">상장주식수</dt>
                <dd className="tabular-nums">
                  {won(listing!.sharesTotal).replace("원", "주")}
                </dd>
              </div>
              <div>
                <dt className="text-muted">전일종가</dt>
                <dd className="tabular-nums">{won(listing!.prevClose)}</dd>
              </div>
              <div>
                <dt className="text-muted">티커</dt>
                <dd>{listing!.ticker}</dd>
              </div>
            </dl>
          </div>
        </div>

        <div className="lg:sticky lg:top-20 lg:self-start">
          <TradePanel id={id} />
        </div>
      </div>
    </main>
  );
}
