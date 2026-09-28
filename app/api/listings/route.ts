import { NextResponse } from "next/server";
import { getLiveListings } from "@/app/lib/live";
import { LISTINGS } from "@/app/lib/data";

// 박스오피스는 하루 1회 갱신 → 1시간 캐시
export const revalidate = 3600;

export async function GET() {
  const live = await getLiveListings();
  if (live.length > 0) {
    return NextResponse.json({
      live: true,
      updatedAt: new Date().toISOString(),
      listings: live,
    });
  }
  // 폴백: 키 없음/데이터 없음 → 시드 종목
  return NextResponse.json({
    live: false,
    updatedAt: new Date().toISOString(),
    listings: LISTINGS,
  });
}
