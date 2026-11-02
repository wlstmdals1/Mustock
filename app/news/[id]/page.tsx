import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { ArrowRight, ChevronLeft } from "lucide-react";
import { articleDate, getArticle, IMPACT_CLASS } from "@/app/lib/news";
import { IMPACT_LABEL } from "@/app/lib/feed";
import { CATEGORY_COLOR } from "@/app/lib/data";
import { openLabel, RATING_LABEL } from "@/app/lib/explore";

// 기사마다 처음 열릴 때 그려서 저장해 두고 그다음부터는 바로 보낸다 (빈 목록 = 빌드 때는 아무것도 미리 그리지 않음).
// 요청마다 그리면 한동안 쉬던 서버가 깨어나는 동안 10초 넘게 걸려, 기사를 눌러도 이동하지 않는 것처럼 보였다
export async function generateStaticParams() {
  return [];
}
export const revalidate = 300;

export async function generateMetadata({ params }: PageProps<"/news/[id]">): Promise<Metadata> {
  const { id } = await params;
  const a = await getArticle(id);
  if (!a) return { title: "소식을 찾을 수 없어요 · 뮤즈증권" };
  return {
    title: `${a.title} · ${a.listing?.title ?? "공지"} · 뮤즈증권`,
    description: a.body,
    alternates: { canonical: `/news/${a.id}` },
    openGraph: { title: a.title, description: a.body, type: "article", publishedTime: a.publishedAt.toISOString() },
  };
}

// 작품 소식 기사: RSS 항목 하나가 이 페이지 하나와 1:1 로 연결된다
export default async function NewsArticlePage({ params }: PageProps<"/news/[id]">) {
  const { id } = await params;
  // 관리자 공지는 공지사항 상세로 옮겼다 (예전 RSS 링크도 그쪽으로)
  if (id.startsWith("notice-")) permanentRedirect(`/notices/${id.slice("notice-".length)}`);
  const a = await getArticle(id);
  if (!a) notFound();
  const l = a.listing;
  const facts: [string, string | undefined][] = !l ? [] : [
    ["분야", [l.info.origin, l.category].filter(Boolean).join(" ")],
    ["장르", l.info.genres.join(", ") || undefined],
    [l.source === "KOPIS" ? "창작진" : "감독·연출", l.info.director],
    ["출연", l.info.cast.join(", ") || undefined],
    ["제작·배급", l.info.producer !== "미정" ? l.info.producer : undefined],
    l.info.age ? ["관람 연령", l.info.age] : ["관람 등급", l.info.rating && RATING_LABEL[l.info.rating]],
    ["개봉·개막", openLabel(l) !== "-" ? openLabel(l) : undefined],
    ["공연장", l.info.venue],
  ];

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
      {/* 관리자 공지는 공지사항에서 들어오므로 그쪽으로 돌아간다 */}
      <Link
        href={a.id.startsWith("notice-") ? "/notices" : "/news"}
        className="inline-flex items-center text-sm text-muted hover:text-foreground"
      >
        <ChevronLeft className="h-4 w-4" />
        {a.id.startsWith("notice-") ? "공지사항" : "작품 소식"}
      </Link>

      <article className="mt-4">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {l && <span className="h-2 w-2 rounded-full" style={{ backgroundColor: CATEGORY_COLOR[l.category] }} />}
          <span className="font-medium">{l?.title ?? "뮤즈증권 공지"}</span>
          <span className="rounded bg-foreground/[0.06] px-1.5 py-0.5">{a.kind}</span>
          <span className={`rounded px-1.5 py-0.5 font-semibold ${IMPACT_CLASS[a.impact]}`}>{IMPACT_LABEL[a.impact]}</span>
        </div>
        <h1 className="mt-2 text-2xl font-bold leading-snug tracking-tight">{a.title}</h1>
        <time className="mt-1 block text-sm text-muted" dateTime={a.publishedAt.toISOString()}>
          {articleDate(a.publishedAt)}
        </time>
        <p className="mt-6 text-[17px] leading-relaxed">{a.body}</p>

        {/* 작품 공시면 작품 정보와 투자하러 가기, 모든 작품 공시(사이트 공지)면 작품 둘러보기 */}
        {!l ? (
          <Link
            href="/explore"
            className="mt-8 flex items-center justify-center gap-1 rounded-xl bg-red-600 py-3 font-semibold text-white hover:opacity-90"
          >
            작품 둘러보고 투자하기
            <ArrowRight className="h-4 w-4" />
          </Link>
        ) : (
          <section className="mt-8 rounded-2xl border border-foreground/10 p-5">
            <h2 className="font-bold">{l.title}</h2>
            <p className="mt-1 text-sm text-muted">{l.synopsis}</p>
            <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              {facts
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-muted">{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
            </dl>
            <Link
              href={`/listing/${l.id}`}
              className="mt-5 flex items-center justify-center gap-1 rounded-xl bg-red-600 py-3 font-semibold text-white hover:opacity-90"
            >
              {l.title} 가치 차트 보고 투자하기
              <ArrowRight className="h-4 w-4" />
            </Link>
          </section>
        )}

        <p className="mt-6 text-xs text-muted">
          뮤즈증권의 소식은 모의투자용으로 만든 데이터예요. 실제 작품의 흥행·일정과 다를 수 있어요.
        </p>
      </article>
    </main>
  );
}
