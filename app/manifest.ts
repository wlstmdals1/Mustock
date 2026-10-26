import type { MetadataRoute } from "next";

// 설치 없이 브라우저로 쓰다가, 원하면 '홈 화면에 추가'로 앱처럼 실행
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MUSTOCK · 작품 모의투자",
    short_name: "MUSTOCK",
    description: "뮤지컬·연극·영화를 주식처럼 거래하는 가상 모의투자 플랫폼",
    lang: "ko",
    start_url: "/",
    display: "standalone",
    background_color: "#0a0a0a",
    theme_color: "#0a0a0a",
    icons: [{ src: "/favicon.ico", sizes: "any", type: "image/x-icon" }],
  };
}
