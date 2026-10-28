import type { MetadataRoute } from "next";
import { siteUrl } from "./lib/site";

// 크롤러 안내: 공개 화면은 허용, 개인 화면·API 는 수집하지 않음, 사이트맵·RSS 위치 알림
export default async function robots(): Promise<MetadataRoute.Robots> {
  const base = await siteUrl();
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/account", "/admin", "/login", "/portfolio"],
    },
    sitemap: [`${base}/sitemap.xml`, `${base}/rss.xml`],
  };
}
