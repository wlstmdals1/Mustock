import type { Metadata } from "next";
import MovieDashboard from "./components/MovieDashboard";
import { HomeIntro } from "./components/HomeIntro";
import { HomeStage } from "./components/HomeStage";
import { SITE_ALT_NAMES, SITE_DESCRIPTION, SITE_HOME, SITE_NAME } from "./lib/site";

// 대표 주소 (같은 화면이 my-dmu.vercel.app 같은 다른 주소로도 열려서, 검색엔진이 www.mustock.kr 을 고르게)
export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

// 검색엔진용 사이트 정보 (구글 검색 결과의 사이트 이름 · 예전 이름 MUSTOCK 과 같은 사이트임을 알린다)
const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: SITE_NAME,
  alternateName: SITE_ALT_NAMES,
  url: SITE_HOME,
  description: SITE_DESCRIPTION,
  inLanguage: "ko-KR",
};

export default function Home() {
  return (
    <main className="flex-1">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd).replace(/</g, "\\u003c") }}
      />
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
