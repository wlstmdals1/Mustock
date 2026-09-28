import Link from "next/link";
import { notFound } from "next/navigation";
import { getListing, LISTINGS, CATEGORY_COLOR } from "@/app/lib/data";
import { won } from "@/app/lib/format";
import { PriceChart } from "@/app/components/PriceChart";
import { PriceHeadline } from "@/app/components/PriceHeadline";
import { TradePanel } from "@/app/components/TradePanel";

export function generateStaticParams() {
  return LISTINGS.map((l) => ({ id: l.id }));
}

export default async function ListingPage(props: PageProps<"/listing/[id]">) {
  const { id } = await props.params;
  const listing = getListing(id);
  if (!listing) notFound();

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      <Link href="/" className="text-sm text-muted hover:text-foreground">
        ← 시세판으로
      </Link>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span
          className="inline-block h-3 w-3 rounded-full"
          style={{ backgroundColor: CATEGORY_COLOR[listing.category] }}
        />
        <h1 className="text-2xl font-bold tracking-tight">{listing.title}</h1>
        <span className="rounded-full border border-foreground/10 px-2 py-0.5 text-xs text-muted">
          {listing.ticker} · {listing.category}
        </span>
      </div>

      <div className="mt-2">
        <PriceHeadline id={listing.id} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="flex flex-col gap-6">
          <div className="rounded-xl border border-foreground/10 p-4">
            <PriceChart id={listing.id} />
            <p className="mt-2 text-xs text-muted">
              점선은 전일종가 기준선입니다. 시세는 4초마다 갱신됩니다.
            </p>
          </div>

          <div className="rounded-xl border border-foreground/10 p-4">
            <h2 className="mb-2 font-semibold">작품 정보</h2>
            <p className="text-sm text-muted">{listing.synopsis}</p>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-muted">분야</dt>
                <dd>{listing.category}</dd>
              </div>
              <div>
                <dt className="text-muted">상장주식수</dt>
                <dd className="tabular-nums">{won(listing.sharesTotal).replace("원", "주")}</dd>
              </div>
              <div>
                <dt className="text-muted">전일종가</dt>
                <dd className="tabular-nums">{won(listing.prevClose)}</dd>
              </div>
              <div>
                <dt className="text-muted">티커</dt>
                <dd>{listing.ticker}</dd>
              </div>
            </dl>
          </div>
        </div>

        <div className="lg:sticky lg:top-20 lg:self-start">
          <TradePanel id={listing.id} />
        </div>
      </div>
    </main>
  );
}
