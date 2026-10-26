import type { MetadataRoute } from "next";
import { currentListings } from "./lib/live";
import { THEMES } from "./lib/explore";
import { siteUrl } from "./lib/site";

// 검색 엔진용 사이트맵: 공개 화면 + 테마 + 모든 작품 상세
// (로그인·내 계정·내 계좌는 개인 화면이라 넣지 않는다)
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = await siteUrl();
  const { listings } = await currentListings();
  const now = new Date();

  return [
    { url: `${base}/`, lastModified: now, changeFrequency: "hourly", priority: 1 },
    { url: `${base}/explore`, lastModified: now, changeFrequency: "hourly", priority: 0.9 },
    ...THEMES.filter((t) => t.key !== "all").map((t) => ({
      url: `${base}/explore?theme=${t.key}`,
      lastModified: now,
      changeFrequency: "daily" as const,
      priority: 0.7,
    })),
    ...listings.map((l) => ({
      url: `${base}/listing/${l.id}`,
      lastModified: now,
      changeFrequency: "hourly" as const,
      priority: 0.8,
    })),
    { url: `${base}/compare`, changeFrequency: "weekly", priority: 0.5 },
    { url: `${base}/guide`, changeFrequency: "monthly", priority: 0.5 },
  ];
}
