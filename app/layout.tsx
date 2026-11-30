import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { MarketProvider } from "./lib/market";
import { AuthProvider } from "./lib/auth-context";
import { memberHintScript } from "./lib/member-hint";
import { Header } from "./components/Header";
import { FillToast } from "./components/FillToast";
import { RankingSync } from "./components/RankingSync";
import { RewardsSync } from "./components/RewardsSync";
import { Footer } from "./components/Footer";
import { SideDock } from "./components/SideDock";
import { BottomNav } from "./components/BottomNav";
import { SectionBar } from "./components/SectionBar";
import { PORTAL_NAME, SITE_DESCRIPTION, SITE_HOME, SITE_TITLE } from "./lib/site";
import { ticketFont } from "./lib/fonts";
import "./globals.css";

export const metadata: Metadata = {
  // 미리보기 그림(opengraph-image)·canonical 같은 상대 주소를 실제 사이트 주소로 (없으면 빌드한 컴퓨터의 localhost 가 들어간다)
  metadataBase: new URL(SITE_HOME),
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  // 카카오톡·SNS 에 링크를 붙였을 때 미리보기: 여기서는 사이트 이름(뮤즈닷컴)만 정한다.
  // 제목·설명을 여기 두면 자기 openGraph 가 없는 모든 화면이 그 값을 그대로 물려받아 미리보기가 다 '뮤즈증권' 첫 화면 제목이 됐다 —
  // 비워 두면 화면마다 자기 title·description 이 미리보기 제목·설명이 된다. 화면에서 openGraph 를 직접 정하면 siteName 도 같이 적는다 (통째로 덮어써진다)
  openGraph: {
    siteName: PORTAL_NAME,
    locale: "ko_KR",
    type: "website",
  },
  // 검색 엔진 사이트 소유 확인 (네이버 서치어드바이저). 네이버는 mustock.kr 과 www.mustock.kr 을 다른 사이트로 봐서 둘 다
  verification: {
    other: {
      "naver-site-verification": [
        "5e881ff2a158671e193361a471aae65e3e55b63e", // https://mustock.kr
        "a903df5e68335d0c8d662f8432330fdd5d99bcb8", // https://www.mustock.kr (대표 주소)
      ],
    },
  },
};

// 다크 모드 고정: 폰 브라우저 주소창 색 = 페이지 배경색 (globals.css --background)
export const viewport: Viewport = { themeColor: "#0a0a0a" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ko"
      data-theme="dark"
      suppressHydrationWarning
      className="h-full antialiased"
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: memberHintScript }} />
        {/* 본문 글꼴: 화면에 나온 글자만 나눠 받는 판 (globals.css body) */}
        <link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css" />
        {/* RSS 리더·브라우저가 피드를 자동으로 찾도록 */}
        <link rel="alternate" type="application/rss+xml" title="뮤즈증권 공지사항" href="/rss.xml" />
      </head>
      {/* 넓은 화면: 오른쪽 사이드 탭만큼 비워 둔다 (아이콘 줄 3.5rem, 펼치면 + 창 20rem — SideDock 이 data-dock 을 바꾼다.
          다이어리 구역은 사이드 탭이 없어 비우지 않는다: data-dock="none") */}
      <body className={`${ticketFont.variable} min-h-full flex flex-col lg:pr-14 lg:data-[dock=open]:pr-[23.5rem] lg:data-[dock=none]:pr-0`}>
        {/* Google 태그 관리자(GTM) noscript */}
        <noscript>
          <iframe
            src="https://www.googletagmanager.com/ns.html?id=GTM-TQCCJ9Z5"
            height="0"
            width="0"
            style={{ display: "none", visibility: "hidden" }}
          />
        </noscript>
        {/* Google 애널리틱스(GA4)·태그 관리자(GTM)·애드센스: 화면이 연결(hydration)된 뒤에 받는다 (next/script afterInteractive).
            <head> 에 바로 두면 애드센스·GTM 이 React 보다 먼저 <head> 에 스크립트를 끼워 넣어 모든 화면에서 'hydration 불일치' 경고가 났다 */}
        <Script src="https://www.googletagmanager.com/gtag/js?id=G-FX4VWTBTY4" strategy="afterInteractive" />
        <Script id="ga4" strategy="afterInteractive">
          {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', 'G-FX4VWTBTY4');`}
        </Script>
        <Script id="gtm" strategy="afterInteractive">
          {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','GTM-TQCCJ9Z5');`}
        </Script>
        {/* 애드센스는 next/script 가 붙이는 data-nscript 속성을 싫어해('AdSense head tag doesn't support data-nscript attribute')
            화면이 연결된 뒤 작은 스크립트가 애드센스가 안내하는 그대로의 태그를 <head> 에 붙인다 */}
        <Script id="adsense" strategy="afterInteractive">
          {`(function(){var s=document.createElement('script');s.async=true;s.crossOrigin='anonymous';
s.src='https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-7504445554276073';
document.head.appendChild(s);})();`}
        </Script>
        <AuthProvider>
          <MarketProvider>
            {/* 키보드로 들어오면 첫 Tab 에 보이는 링크: 머리글 메뉴를 건너뛰고 본문으로 */}
            <a
              href="#main"
              className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-accent focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-background"
            >
              본문 바로가기
            </a>
            {/* 증권 · 다이어리 구역 탭 (스크롤하면 올라가고 머리글만 붙어 다닌다) */}
            <SectionBar />
            <Header />
            {/* 페이지 배치는 이 상자 폭(@container)을 기준으로 — 사이드 탭을 펼쳐 좁아지면 같이 다시 정렬된다.
                scroll-mt: 본문 바로가기로 왔을 때 붙어 있는 머리글 밑에 가리지 않게 */}
            <div id="main" className="@container flex min-w-0 flex-1 flex-col scroll-mt-32">{children}</div>
            <Footer />
            <FillToast />
            <RankingSync />
            <RewardsSync />
            <SideDock />
            <BottomNav />
          </MarketProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
