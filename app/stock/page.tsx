import type { Metadata } from "next";
import MovieDashboard from "@/app/components/MovieDashboard";
import { HomeIntro } from "@/app/components/HomeIntro";
import { HomeStage } from "@/app/components/HomeStage";
import { SITE_DESCRIPTION, SITE_TITLE } from "@/app/lib/site";

// 뮤즈증권 첫 화면 (사이트 첫 화면 '/' 은 뮤즈닷컴 — 뮤즈증권·뮤즈다이어리로 들어가는 곳)
export const metadata: Metadata = {
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  alternates: { canonical: "/stock" },
};

export default function StockHome() {
  return (
    <main className="flex-1">
      {/* 처음 온 사람: 화면 전체 소개 → 고르면 메인(막이 열림). 회원·이미 고른 사람: 바로 메인 (globals.css 의 data-member·data-intro-seen) */}
      <HomeIntro />
      <div className="home-main">
        {/* 소개(h1)를 지난 메인에도 문서 제목을 (화면에는 안 보이고 화면 읽기 프로그램용) */}
        <h1 className="sr-only">뮤즈증권 · 영화·뮤지컬·연극 모의투자</h1>
        <HomeStage>
          <MovieDashboard />
        </HomeStage>
      </div>
    </main>
  );
}
