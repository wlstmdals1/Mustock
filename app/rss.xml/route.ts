import { currentListings } from "@/app/lib/live";
import { newsFor } from "@/app/lib/feed";
import { SITE_DESCRIPTION, SITE_NAME, siteUrl } from "@/app/lib/site";
import type { Live } from "@/app/lib/market";

// RSS 2.0 피드: 작품별 소식(캐스팅·일정·흥행)과 개봉 예정 공시. 관람평 요약은 각 소식 설명에 붙인다.
// (제작비·변동성 공시는 반복되거나 매 시각 바뀌는 내용이라 뺀다)
// 요청 주소로 절대 URL 을 만들기 때문에 매 요청 생성되고, CDN 캐시는 응답 헤더로 1시간

const MAX_ITEMS = 50;

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function GET() {
  const base = await siteUrl();
  const { listings } = await currentListings();

  // 같은 날 안에서는 발행 시각이 바뀌지 않도록 오늘 0시를 기준으로 '몇 시간 전'을 계산
  const day = new Date();
  day.setHours(0, 0, 0, 0);

  const items = listings
    .flatMap((l) => {
      const live: Live = {
        price: l.basePrice,
        prevClose: l.prevClose,
        history: l.history,
        volume: 0,
        heat: 0,
      };
      return newsFor(l, live)
        .filter((n) => (n.kind !== "공시" && n.kind !== "관람평") || n.id === "d-open")
        .map((n) => ({
          guid: `${l.id}-${n.id}`,
          title: `[${l.title}] ${n.title}`,
          link: `${base}/listing/${l.id}`,
          description: [`${n.kind} · ${n.impact}`, n.body ?? l.info.insight ?? l.synopsis].join(" — "),
          category: l.category,
          date: new Date(day.getTime() - n.hoursAgo * 3600_000),
        }));
    })
    .sort((a, b) => b.date.getTime() - a.date.getTime())
    .slice(0, MAX_ITEMS);

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${esc(`${SITE_NAME} 작품 소식`)}</title>
    <link>${esc(`${base}/`)}</link>
    <description>${esc(`${SITE_DESCRIPTION} · 캐스팅·일정·흥행 소식과 관람평 요약 (모의 데이터)`)}</description>
    <language>ko</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
    <atom:link href="${esc(`${base}/rss.xml`)}" rel="self" type="application/rss+xml" />
${items
  .map(
    (it) => `    <item>
      <title>${esc(it.title)}</title>
      <link>${esc(it.link)}</link>
      <guid isPermaLink="false">${esc(it.guid)}</guid>
      <description>${esc(it.description)}</description>
      <category>${esc(it.category)}</category>
      <pubDate>${it.date.toUTCString()}</pubDate>
    </item>`
  )
  .join("\n")}
  </channel>
</rss>
`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=3600",
    },
  });
}
