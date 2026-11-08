"use client";

import { useEffect } from "react";
import { useMarket } from "@/app/lib/market";
import { useQuestions } from "@/app/lib/predict";

// 기사를 열면 오늘 작품 소식을 읽은 것으로 (예측 문제가 없는 동안의 오늘의 미션, game.ts).
// 열린 예측 문제가 있으면 세 번째 미션은 예측이라 기록하지 않는다. 화면에는 아무것도 그리지 않는다
export function NewsReadMark() {
  const { ready, markNewsRead } = useMarket();
  const questions = useQuestions();
  useEffect(() => {
    if (ready && questions && !questions.some((q) => q.deadline > Date.now())) markNewsRead();
  }, [ready, questions, markNewsRead]);
  return null;
}
