import type { Metadata } from "next";
import { DiaryWorks } from "./DiaryWorks";

export const metadata: Metadata = {
  title: "작품별 | 뮤즈다이어리",
  description: "작품마다 몇 번 봤는지, 어떤 배우를 봤는지 모아 봐요.",
  alternates: { canonical: "/diary/works" },
  robots: { index: false }, // 내 기록 화면 (로그인 전에는 다이어리 소개만 보인다)
};

export default function DiaryWorksPage() {
  return <DiaryWorks />;
}
