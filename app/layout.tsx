import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { MarketProvider } from "./lib/market";
import { AuthProvider } from "./lib/auth-context";
import { Header } from "./components/Header";
import { FillToast } from "./components/FillToast";
import { RankingSync } from "./components/RankingSync";
import { RewardsSync } from "./components/RewardsSync";
import { Footer } from "./components/Footer";
import { SideDock } from "./components/SideDock";
import { themeInitScript } from "./theme-toggle";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TITLE } from "./lib/site";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// 폰 브라우저 주소창 색 = 기본(다크) 배경색. shortcut: 화이트 모드로 바꿔도 주소창은 어두운 채, 바꾸려면 theme-toggle 에서 meta 를 같이 고친다
export const viewport: Viewport = { themeColor: "#0a0a0a" };

export const metadata: Metadata = {
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  // 카카오톡·SNS 에 링크를 붙였을 때 미리보기
  openGraph: {
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    siteName: SITE_NAME,
    locale: "ko_KR",
    type: "website",
  },
  // 검색 엔진 사이트 소유 확인 (네이버 서치어드바이저)
  verification: {
    other: {
      "naver-site-verification": "5e881ff2a158671e193361a471aae65e3e55b63e",
    },
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ko"
      data-theme="dark"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        {/* RSS 리더·브라우저가 피드를 자동으로 찾도록 */}
        <link rel="alternate" type="application/rss+xml" title="뮤즈증권 작품 소식" href="/rss.xml" />
      </head>
      {/* 넓은 화면: 오른쪽 사이드 탭만큼 비워 둔다 (아이콘 줄 3.5rem, 펼치면 + 창 20rem — SideDock 이 data-dock 을 바꾼다) */}
      <body className="min-h-full flex flex-col lg:pr-14 lg:data-[dock=open]:pr-[23.5rem]">
        <AuthProvider>
          <MarketProvider>
            <Header />
            {/* 페이지 배치는 이 상자 폭(@container)을 기준으로 — 사이드 탭을 펼쳐 좁아지면 같이 다시 정렬된다 */}
            <div className="@container flex min-w-0 flex-1 flex-col">{children}</div>
            <Footer />
            <FillToast />
            <RankingSync />
            <RewardsSync />
            <SideDock />
          </MarketProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
