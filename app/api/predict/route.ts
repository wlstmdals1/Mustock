import { NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { loadQuestions } from "@/app/lib/predict-server";

// 배포(빌드) 때 미리 만들지 않는다 — 그때 KOBIS·KOPIS 가 실패하면 빈 문제가 30분 동안 저장됐다
export const dynamic = "force-dynamic";

// 순위 집계는 하루 한 번 아침에 나온다 → 30분 저장 (마감·결과 대기는 화면이 지금 시각으로 판단한다).
// 문제를 하나도 못 만들면 저장하지 않는다 → 저장된 문제가 있으면 Next 가 그것을 계속 주고 다음 요청 때 다시 만든다
const cachedQuestions = unstable_cache(
  async () => {
    const questions = await loadQuestions();
    if (questions.length === 0) throw new Error("흥행 예측 문제를 만들지 못했어요");
    return questions;
  },
  ["predict-questions"],
  { revalidate: 1800 }
);

export async function GET() {
  try {
    return NextResponse.json(
      { questions: await cachedQuestions() },
      { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } }
    );
  } catch {
    // 화면은 실패하면 열린 문제가 없다고 보여 주고, 채점은 다음에 다시 시도한다 (predict.ts · RewardsSync)
    return NextResponse.json({ questions: [] }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
