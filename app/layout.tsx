import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { MarketProvider } from "./lib/market";
import { AuthProvider } from "./lib/auth-context";
import { Header } from "./components/Header";
import { FillToast } from "./components/FillToast";
import { Footer } from "./components/Footer";
import { themeInitScript } from "./theme-toggle";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "MUSTOCK",
  description: "뮤지컬·연극·영화를 주식처럼 거래하는 가상 모의투자 플랫폼",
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
        <link rel="alternate" type="application/rss+xml" title="MUSTOCK 작품 소식" href="/rss.xml" />
      </head>
      <body className="min-h-full flex flex-col">
        <AuthProvider>
          <MarketProvider>
            <Header />
            {children}
            <Footer />
            <FillToast />
          </MarketProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
