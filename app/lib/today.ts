"use client";

import { useEffect, useState } from "react";
import { kstDate } from "./orders";

// 오늘 날짜 (한국 시간 "2026-10-31"). 화면을 열어 둔 채 자정이 지나면 1분 안에 바뀐다
// (처음 연 날짜에 멈춰 있으면 다음 날 출석 버튼이 '완료'로 잠겨 있었다)
export function useKstToday(): string {
  const [today, setToday] = useState(() => kstDate());
  useEffect(() => {
    const t = setInterval(() => setToday(kstDate()), 60000);
    return () => clearInterval(t);
  }, []);
  return today;
}
