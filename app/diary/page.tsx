import type { Metadata } from "next";
import { DiaryHome } from "./DiaryHome";

export const metadata: Metadata = {
  title: "뮤지컬·연극 관극 일지, 영화 관람 기록 | 뮤즈다이어리",
  description:
    "회전문 관객을 위한 무료 관극 일지. 본 뮤지컬·연극·영화를 날짜·캐스트·좌석·티켓값과 함께 남기면 n회차, 캐스트 조합, 아직 못 본 캐스트, 연말 결산까지 정리해 드려요.",
  alternates: { canonical: "/diary" },
};

export default function DiaryPage() {
  return <DiaryHome />;
}
