import { articlePath, getArticles } from "@/app/lib/news";
import { SITE_DESCRIPTION, SITE_NAME, siteUrl } from "@/app/lib/site";

// RSS 2.0 피드 (네이버 서치어드바이저 RSS 제출용)
// - 항목마다 고유한 기사 주소(/news/{id}, 관리자 공지는 /notices/{id})를 링크·guid 로 쓴다 (링크 중복 없음)
// - 링크한 페이지는 서버에서 완성된 HTML 이라 수집 로봇이 본문을 그대로 읽는다
// - 발행일은 고정이라 같은 글이 날마다 새 글로 보이지 않는다
// - 모든 링크는 사이트 주소(SITE_URL 또는 요청 주소) 기준 절대 URL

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
  const articles = (await getArticles()).slice(0, MAX_ITEMS);
  const lastBuild = articles[0]?.publishedAt ?? new Date();

  const items = articles
    .map((a) => {
      const url = `${base}${articlePath(a)}`;
      return `    <item>
      <title>${esc(`[${a.listing?.title ?? "뮤즈증권 공지"}] ${a.title}`)}</title>
      <link>${esc(url)}</link>
      <guid isPermaLink="true">${esc(url)}</guid>
      <description>${esc(a.body)}</description>
      <category>${esc(a.listing?.category ?? "공지")}</category>
      <category>${esc(a.kind)}</category>
      <pubDate>${a.publishedAt.toUTCString()}</pubDate>
    </item>`;
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${esc(`${SITE_NAME} 작품 소식`)}</title>
    <link>${esc(`${base}/news`)}</link>
    <description>${esc(`${SITE_DESCRIPTION} 뮤지컬·연극·영화의 캐스팅·일정·흥행 소식과 관람평 요약 (모의 데이터)`)}</description>
    <language>ko</language>
    <lastBuildDate>${lastBuild.toUTCString()}</lastBuildDate>
    <atom:link href="${esc(`${base}/rss.xml`)}" rel="self" type="application/rss+xml" />
${items}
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
