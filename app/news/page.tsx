import type { Metadata } from "next";
import { Suspense } from "react";
import { Rss } from "lucide-react";
import { articleDate, getArticles, IMPACT_CLASS } from "@/app/lib/news";
import { NewsList, NewsListFromUrl, type NewsItem } from "./NewsList";

export const metadata: Metadata = {
  title: "영화·공연 흥행 뉴스 – 작품 소식 | 뮤즈증권",
  description: "박스오피스·예매 순위 변화와 관객 돌파, 개봉·개막 소식을 한곳에서 모아 봐요.",
  alternates: { canonical: "/news" },
};

// 미리 그려 두고 몇 분마다 새로 그린다 (안에서 읽는 공지가 1분마다라 실제로는 1분). 요청마다 서버에서 그리면, 한동안 쉬던 서버가 깨어나는 첫 요청이
// 10초 넘게 걸려 메뉴를 눌러도 이동하지 않는 것처럼 보였다. 종류 고르기(?kind=)는 브라우저에서 한다 (NewsList).
// shortcut: 배포 직후 첫 방문 한 번은 빌드 때 그린 페이지(샘플 작품)가 보일 수 있다 — 빌드 중에는 외부 API 를 부르지 않아서, 그 방문이 새로 그리기를 시작한다
export const revalidate = 300;

// 서버에서 완성된 HTML 로 그려 검색 엔진·RSS 리더가 그대로 읽을 수 있다 (관리자 공지는 공지사항에서 따로)
export default async function NewsIndexPage() {
  const items: NewsItem[] = (await getArticles())
    .filter((a) => !a.id.startsWith("notice-"))
    .map((a) => ({
      id: a.id,
      workTitle: a.listing?.title,
      category: a.listing?.category,
      kind: a.kind,
      impact: a.impact,
      impactClass: IMPACT_CLASS[a.impact],
      title: a.title,
      body: a.body,
      iso: a.publishedAt.toISOString(),
      date: articleDate(a.publishedAt),
    }));
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">작품 소식</h1>
          <p className="mt-1.5 text-[15px] leading-relaxed text-muted">
            흥행의 흐름이 바뀌는 순간을 놓치지 마세요.
            <br className="hidden sm:block" /> 작품마다 생기는 공시와 소식을 한곳에 모았어요.
          </p>
        </div>
        <a
          href="/rss.xml"
          className="flex shrink-0 items-center gap-1.5 rounded-full border border-foreground/15 px-3 py-1.5 text-sm hover:bg-accent/[0.06]"
        >
          <Rss className="h-4 w-4 text-orange-500" />
          RSS
        </a>
      </div>
      {/* 미리 그린 HTML 에는 전체 목록, 브라우저에서 주소의 종류(?kind=)를 읽으면 그 종류만 */}
      <Suspense fallback={<NewsList items={items} />}>
        <NewsListFromUrl items={items} />
      </Suspense>
    </main>
  );
}
