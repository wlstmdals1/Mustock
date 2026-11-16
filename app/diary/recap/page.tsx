import type { Metadata } from "next";
import { DiaryRecap } from "./DiaryRecap";

export const metadata: Metadata = {
  title: "연말 결산 | 뮤즈다이어리",
  description: "한 해 동안 본 영화·뮤지컬·연극을 돌아보고, 결산 그림으로 저장·공유해요.",
  alternates: { canonical: "/diary/recap" },
  robots: { index: false }, // 내 기록 화면 (로그인 전에는 다이어리 소개만 보인다)
};

export default function DiaryRecapPage() {
  return <DiaryRecap />;
}
