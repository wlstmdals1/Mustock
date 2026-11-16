import type { Metadata } from "next";
import { DiaryHome } from "./DiaryHome";

export const metadata: Metadata = {
  title: "뮤즈다이어리 | 본 영화·뮤지컬·연극 관람 일지",
  description: "본 영화·뮤지컬·연극을 날짜·회차·캐스트·좌석과 함께 기록하고, 몇 번째 관람인지와 한 해 관람 횟수·티켓값을 한눈에 보세요.",
  alternates: { canonical: "/diary" },
};

export default function DiaryPage() {
  return <DiaryHome />;
}
