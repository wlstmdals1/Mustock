import type { MetadataRoute } from "next";
import { SITE_DESCRIPTION } from "./lib/site";

// 설치 없이 브라우저로 쓰다가, 원하면 '홈 화면에 추가'로 앱처럼 실행
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "뮤즈증권 · 작품 모의투자",
    short_name: "뮤즈증권",
    description: SITE_DESCRIPTION,
    lang: "ko",
    start_url: "/",
    display: "standalone",
    background_color: "#0a0a0a",
    theme_color: "#0a0a0a",
    icons: [{ src: "/favicon.ico", sizes: "any", type: "image/x-icon" }],
  };
}
