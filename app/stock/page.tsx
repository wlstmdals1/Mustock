import type { Metadata } from "next";
import MovieDashboard from "@/app/components/MovieDashboard";
import { HomeIntro } from "@/app/components/HomeIntro";
import { HomeStage } from "@/app/components/HomeStage";
import { PORTAL_NAME, SITE_DESCRIPTION, SITE_NAME, SITE_TITLE } from "@/app/lib/site";

// 뮤즈증권 첫 화면 (사이트 첫 화면 '/' 은 뮤즈닷컴 — 뮤즈증권·뮤즈다이어리로 들어가는 곳)
// 탭 제목은 이름만 '뮤즈증권'. 링크 미리보기 제목은 설명이 붙은 긴 제목 그대로 (openGraph 를 정하면 통째로 덮어써져 사이트 이름 등도 같이 적는다)
export const metadata: Metadata = {
  title: SITE_NAME,
  description: SITE_DESCRIPTION,
  alternates: { canonical: "/stock" },
  openGraph: { title: SITE_TITLE, description: SITE_DESCRIPTION, siteName: PORTAL_NAME, locale: "ko_KR", type: "website" },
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
