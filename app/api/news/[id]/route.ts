import { NextResponse, type NextRequest } from "next/server";
import { currentListings } from "@/app/lib/live";
import { newsFor } from "@/app/lib/naver-news";

// 작품별 실제 뉴스 (네이버). 키는 서버에만 있고, 결과는 CDN 에서도 30분 재사용한다
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/news/[id]">) {
  const { id } = await ctx.params;
  const { listings } = await currentListings();
  const listing = listings.find((l) => l.id === id);
  if (!listing) return NextResponse.json({ items: [] }, { status: 404 });
  const items = await newsFor(listing);
  return NextResponse.json(
    { available: items !== null, items: items ?? [] },
    { headers: { "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=3600" } }
  );
}
