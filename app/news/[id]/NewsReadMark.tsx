"use client";

import { useEffect } from "react";
import { useMarket } from "@/app/lib/market";

// 기사를 열면 오늘 작품 소식을 읽은 것으로 (예측 문제가 없는 날의 오늘의 미션, game.ts). 화면에는 아무것도 그리지 않는다
export function NewsReadMark() {
  const { ready, markNewsRead } = useMarket();
  useEffect(() => {
    if (ready) markNewsRead();
  }, [ready, markNewsRead]);
  return null;
}
