import { loadNotices } from "@/app/lib/notices-server";
import { SITE_DESCRIPTION, SITE_NAME, siteUrl } from "@/app/lib/site";

// RSS 2.0 피드 (네이버 서치어드바이저 RSS 제출용): 관리자 공지사항만
// - 항목마다 고유한 공지 주소(/notices/{id})를 링크·guid 로 쓴다. 공지 상세는 공지가 있으면 늘 열린다
// - 작품 소식 기사(/news/{id})는 작품 목록에서 그때그때 만들어져 주소가 생겼다 없어져서 싣지 않는다 (네이버가 404 를 받았다)
// - 발행일은 공지를 쓴 시각이라 고정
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
  const notices = (await loadNotices()).slice(0, MAX_ITEMS);
  const lastBuild = notices[0] ? new Date(notices[0].at) : new Date();

  const items = notices
    .map((n) => {
      const url = `${base}/notices/${n.id}`;
      return `    <item>
      <title>${esc(n.title)}</title>
      <link>${esc(url)}</link>
      <guid isPermaLink="true">${esc(url)}</guid>
      <description>${esc(n.body ?? n.title)}</description>
      <category>공지</category>
      <pubDate>${new Date(n.at).toUTCString()}</pubDate>
    </item>`;
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${esc(`${SITE_NAME} 공지사항`)}</title>
    <link>${esc(`${base}/notices`)}</link>
    <description>${esc(`${SITE_DESCRIPTION} 뮤즈증권 운영 공지와 작품 공시`)}</description>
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
