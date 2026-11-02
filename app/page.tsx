import MovieDashboard from "./components/MovieDashboard";
import { HomeIntro } from "./components/HomeIntro";
import { HomeStage } from "./components/HomeStage";
import { SITE_ALT_NAMES, SITE_DESCRIPTION, SITE_HOME, SITE_NAME } from "./lib/site";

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
      <HomeStage>
        <HomeIntro />
        <MovieDashboard />
      </HomeStage>
    </main>
  );
}
