import { NextResponse } from "next/server";
import { getFundamentals } from "@/app/lib/fundamentals";

// 실제 흥행 데이터는 하루 1회 갱신되므로 1시간 캐시로 충분하다.
export const revalidate = 3600;

export async function GET() {
  const data = await getFundamentals();
  return NextResponse.json({
    updatedAt: new Date().toISOString(),
    matched: Object.keys(data).length,
    fundamentals: data,
  });
}
