import { NextResponse } from "next/server";
import { currentListings } from "@/app/lib/live";

// 박스오피스는 하루 1회 갱신 → 1시간 캐시
export const revalidate = 3600;

export async function GET() {
  // 키 없음/데이터 없음이면 시드 종목으로 폴백
  const { live, listings } = await currentListings();
  return NextResponse.json({
    live,
    updatedAt: new Date().toISOString(),
    listings,
  });
}
