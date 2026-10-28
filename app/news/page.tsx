import type { Metadata } from "next";
import Link from "next/link";
import { Rss } from "lucide-react";
import { articleDate, getArticles, IMPACT_CLASS } from "@/app/lib/news";
import { CATEGORY_COLOR } from "@/app/lib/data";

export const metadata: Metadata = {
  title: "작품 소식 · 뮤즈증권",
  description: "뮤지컬·연극·영화 작품의 캐스팅·일정·흥행 소식과 관람평 요약 (모의 데이터)",
  alternates: { canonical: "/news" },
};

// 서버에서 완성된 HTML 로 그려 검색 엔진·RSS 리더가 그대로 읽을 수 있다
export default async function NewsIndexPage() {
  const articles = await getArticles();
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">작품 소식</h1>
          <p className="mt-1 text-sm text-muted">캐스팅·일정·흥행 소식과 관람평 요약이에요. 모의투자용 데이터예요.</p>
        </div>
        <a
          href="/rss.xml"
          className="flex items-center gap-1.5 rounded-full border border-foreground/15 px-3 py-1.5 text-sm hover:bg-accent/[0.06]"
        >
          <Rss className="h-4 w-4 text-orange-500" />
          RSS
        </a>
      </div>

      <ul className="mt-6 flex flex-col">
        {articles.map((a) => (
          <li key={a.id} className="border-b border-foreground/10 py-4 last:border-0">
            <div className="flex items-center gap-1.5 text-xs">
              {a.listing && (
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: CATEGORY_COLOR[a.listing.category] }} />
              )}
              <span className="font-medium">{a.listing?.title ?? "뮤즈증권 공지"}</span>
              <span className="rounded bg-foreground/[0.06] px-1.5 py-0.5">{a.kind}</span>
              <span className={`rounded px-1.5 py-0.5 font-semibold ${IMPACT_CLASS[a.impact]}`}>{a.impact}</span>
              <time className="ml-auto text-muted" dateTime={a.publishedAt.toISOString()}>
                {articleDate(a.publishedAt)}
              </time>
            </div>
            <Link href={`/news/${a.id}`} className="mt-1.5 block font-semibold hover:underline">
              {a.title}
            </Link>
            <p className="mt-1 line-clamp-2 text-sm text-muted">{a.body}</p>
          </li>
        ))}
      </ul>
    </main>
  );
}
