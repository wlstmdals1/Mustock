import type { MetadataRoute } from "next";
import { ARTICLES } from "./diary-guide/articles";
import { currentListings } from "./lib/live";
import { loadNotices } from "./lib/notices-server";
import { THEMES } from "./lib/explore";
import { siteUrl } from "./lib/site";

// 검색 엔진용 사이트맵: 공개 화면 + 테마 + 모든 작품 상세 + 공지사항
// (로그인·내 계정·내 계좌는 개인 화면이라 넣지 않는다.
//  작품 소식 기사(/news/{id})는 작품 목록에서 그때그때 만들어져 주소가 생겼다 없어져서 넣지 않는다 — 네이버가 404 를 받았다)
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = await siteUrl();
  const [{ listings }, notices] = await Promise.all([currentListings(), loadNotices()]);
  const now = new Date();

  return [
    { url: `${base}/`, lastModified: now, changeFrequency: "hourly", priority: 1 },
    { url: `${base}/stock`, lastModified: now, changeFrequency: "hourly", priority: 1 },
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
    { url: `${base}/news`, lastModified: now, changeFrequency: "daily", priority: 0.7 },
    { url: `${base}/notices`, lastModified: notices[0] ? new Date(notices[0].at) : now, changeFrequency: "daily", priority: 0.6 },
    { url: `${base}/ranking`, lastModified: now, changeFrequency: "hourly", priority: 0.5 },
    { url: `${base}/events`, lastModified: now, changeFrequency: "daily", priority: 0.5 },
    { url: `${base}/diary`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${base}/diary-guide`, changeFrequency: "monthly", priority: 0.6 },
    ...ARTICLES.map((a) => ({ url: `${base}/diary-guide/${a.slug}`, changeFrequency: "monthly" as const, priority: 0.6 })),
    { url: `${base}/support`, changeFrequency: "monthly", priority: 0.3 },
    { url: `${base}/terms`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${base}/privacy`, changeFrequency: "yearly", priority: 0.2 },
    ...notices.map((n) => ({
      url: `${base}/notices/${n.id}`,
      lastModified: new Date(n.at),
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
    { url: `${base}/compare`, changeFrequency: "weekly", priority: 0.5 },
    { url: `${base}/guide`, changeFrequency: "monthly", priority: 0.5 },
  ];
}
