import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ThemePicker } from "./theme-picker";
import { DEFAULT_THEME, themeInitScript } from "./themes";
import { MarketProvider } from "./lib/market";
import { Header } from "./components/Header";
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
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-theme={DEFAULT_THEME}
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-full flex flex-col">
        <MarketProvider>
          <ThemePicker />
          <Header />
          {children}
        </MarketProvider>
      </body>
    </html>
  );
}
