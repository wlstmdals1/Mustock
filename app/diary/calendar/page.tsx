import type { Metadata } from "next";
import { DiaryCalendar } from "./DiaryCalendar";

export const metadata: Metadata = {
  title: "달력 | 뮤즈다이어리",
  description: "본 영화·뮤지컬·연극을 달력에 포스터로 모아 봐요.",
  alternates: { canonical: "/diary/calendar" },
  robots: { index: false }, // 내 기록 화면 (로그인 전에는 다이어리 소개만 보인다)
};

export default function DiaryCalendarPage() {
  return <DiaryCalendar />;
}
