import type { Metadata } from "next";
import { RankingView } from "./RankingView";

export const metadata: Metadata = {
  title: "수익률 랭킹 | 뮤즈증권",
  description: "뮤즈증권 모의투자 회원들의 주간·월간·전체 수익률 순위",
  alternates: { canonical: "/ranking" },
};

export default function RankingPage() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
      <RankingView />
    </main>
  );
}
