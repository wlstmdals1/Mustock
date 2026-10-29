import { NextResponse } from "next/server";
import { currentListings, liveConfigured } from "@/app/lib/live";

// 목록 자체는 live.ts 가 1시간 저장해 둔다. 이 경로는 배포(빌드) 때 미리 만들지 않고 요청 때마다 저장된 목록을 꺼내 준다
export const dynamic = "force-dynamic";

export async function GET() {
  const { live, listings } = await currentListings();
  // 실데이터 키가 있는데 못 받았으면 시드 작품을 보내지 않는다 → 화면은 지금 보고 있는 목록을 그대로 둔다
  if (liveConfigured && !live) {
    return NextResponse.json({ error: "작품 목록을 잠시 불러오지 못했어요" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
  return NextResponse.json(
    { live, updatedAt: new Date().toISOString(), listings },
    // 같은 목록을 여러 사람이 받으니 1분은 CDN 에서 바로 (관리자가 직접 상장을 바꾸면 1분 안에 반영)
    { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } }
  );
}
