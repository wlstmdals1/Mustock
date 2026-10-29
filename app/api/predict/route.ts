import { NextResponse } from "next/server";
import { loadQuestions } from "@/app/lib/predict-server";

// 순위 집계는 하루 한 번 아침에 나온다 → 30분 캐시 (마감·결과 대기는 화면이 지금 시각으로 판단한다)
export const revalidate = 1800;

export async function GET() {
  return NextResponse.json({ questions: await loadQuestions() });
}
