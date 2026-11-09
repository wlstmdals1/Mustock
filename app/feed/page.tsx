import type { Metadata } from "next";
import { FeedView } from "./FeedView";

export const metadata: Metadata = {
  title: "피드 | 뮤즈증권",
  description: "내 작품 투자 이야기와 사진, 투자한 작품을 나누는 투자자 피드 (모의투자)",
  alternates: { canonical: "/feed" },
};

export default function FeedPage() {
  return <FeedView />;
}
