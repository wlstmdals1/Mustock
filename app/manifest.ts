import type { MetadataRoute } from "next";
import { PORTAL_DESCRIPTION, PORTAL_NAME } from "./lib/site";

// 설치 없이 브라우저로 쓰다가, 원하면 '홈 화면에 추가'로 앱처럼 실행 (첫 화면 '/' = 뮤즈닷컴)
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${PORTAL_NAME} · 모의투자·관람 일지`,
    short_name: PORTAL_NAME,
    description: PORTAL_DESCRIPTION,
    lang: "ko",
    start_url: "/",
    display: "standalone",
    background_color: "#0a0a0a",
    theme_color: "#0a0a0a",
    icons: [
      { src: "/icon.png", sizes: "512x512", type: "image/png" },
      { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
      { src: "/favicon.ico", sizes: "48x48", type: "image/x-icon" },
    ],
  };
}
