import type { Metadata } from "next";
import { PORTAL_DESCRIPTION, PORTAL_NAME, PORTAL_TITLE, SITE_ALT_NAMES, SITE_HOME, SITE_NAME } from "./lib/site";
import { PortalHome } from "./components/PortalHome";

// 사이트 첫 화면: 뮤즈닷컴 — 뮤즈증권(/stock)과 뮤즈다이어리(/diary)로 들어가는 곳
// 대표 주소 (같은 화면이 my-dmu.vercel.app 같은 다른 주소로도 열려서, 검색엔진이 www.mustock.kr 을 고르게)
// 탭 제목은 이름만 '뮤즈닷컴' (긴 제목은 탭에서 잘려 보였다). 링크 미리보기 제목은 설명이 붙은 긴 제목 그대로
export const metadata: Metadata = {
  title: PORTAL_NAME,
  description: PORTAL_DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: { title: PORTAL_TITLE, description: PORTAL_DESCRIPTION, siteName: PORTAL_NAME, locale: "ko_KR", type: "website" },
};

// 검색엔진용 사이트 정보 (구글 검색 결과의 사이트 이름 · 뮤즈증권·예전 이름 MUSTOCK 과 같은 사이트임을 알린다)
const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: PORTAL_NAME,
  alternateName: [SITE_NAME, ...SITE_ALT_NAMES],
  url: SITE_HOME,
  description: PORTAL_DESCRIPTION,
  inLanguage: "ko-KR",
};

export default function Home() {
  return (
    <main className="flex-1">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd).replace(/</g, "\\u003c") }}
      />
      <PortalHome />
    </main>
  );
}
