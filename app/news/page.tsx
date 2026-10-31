import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Clapperboard, Megaphone, Rss, TrendingUp, X } from "lucide-react";
import { articleDate, getArticles, IMPACT_CLASS, type Article } from "@/app/lib/news";
import { CATEGORY_COLOR } from "@/app/lib/data";

export const metadata: Metadata = {
  title: "작품 소식 · 뮤즈증권",
  description: "박스오피스 순위·관객 돌파·상장 공시와 작품 소식을 한곳에서 (모의투자용 정보)",
  alternates: { canonical: "/news" },
};

type KindKey = "box" | "story";

// 소식 종류: 박스오피스 공시(자동: 순위·관객·상장) · 그 밖의 작품 소식
// (관리자가 올린 공지는 공지사항(/notices)에서 따로 본다)
const isNotice = (a: Article) => a.id.startsWith("notice-");
function kindOf(a: Article): KindKey {
  return a.kind === "공시" ? "box" : "story";
}

const KINDS = [
  { key: "box", Icon: TrendingUp, title: "박스오피스 공시", desc: "순위 변동·관객 돌파·상장 소식을 매일 자동으로", tone: "bg-red-600/10 text-red-600", empty: "아직 박스오피스 공시가 없어요" },
  { key: "story", Icon: Clapperboard, title: "작품 소식", desc: "캐스팅·일정·관람평 요약", tone: "bg-sky-600/10 text-sky-600", empty: "아직 작품 소식이 없어요" },
] as const;

// 서버에서 완성된 HTML 로 그려 검색 엔진·RSS 리더가 그대로 읽을 수 있다
// 종류 카드를 누르면 ?kind= 로 그 종류만 (같은 카드를 다시 누르면 전체)
export default async function NewsIndexPage({ searchParams }: PageProps<"/news">) {
  const { kind } = await searchParams;
  const active = KINDS.find((k) => k.key === kind);
  const all = (await getArticles()).filter((a) => !isNotice(a));
  const count = (key: KindKey) => all.filter((a) => kindOf(a) === key).length;
  const articles = active ? all.filter((a) => kindOf(a) === active.key) : all;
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

      <ul className="mt-5 grid gap-2 sm:grid-cols-2">
        {KINDS.map(({ key, Icon, title, desc, tone }) => {
          const on = active?.key === key;
          return (
            <li key={key}>
              <Link
                href={on ? "/news" : `/news?kind=${key}`}
                aria-current={on ? "true" : undefined}
                title={on ? "전체 소식 보기" : `${title}만 보기`}
                className={`flex h-full items-start gap-3 rounded-2xl p-3.5 transition-colors ${
                  on
                    ? "bg-foreground/[0.09] ring-2 ring-foreground/25"
                    : `bg-foreground/[0.04] hover:bg-foreground/[0.07] ${active ? "opacity-60 hover:opacity-100" : ""}`
                }`}
              >
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${tone}`}>
                  <Icon className="h-[18px] w-[18px]" />
                </span>
                <span className="min-w-0">
                  <span className="flex items-baseline gap-1.5">
                    <span className="text-sm font-bold">{title}</span>
                    <span className="text-xs tabular-nums text-muted">{count(key).toLocaleString("ko-KR")}건</span>
                  </span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-muted">{desc}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
        <p className="text-[11px] text-muted">
          박스오피스 공시는 영화진흥위원회 통합전산망(KOBIS) 집계를 바탕으로 해요. 모의투자용 정보이며 투자 권유가 아니에요.
        </p>
        <Link
          href="/notices"
          className="flex min-h-8 shrink-0 items-center gap-1 text-xs font-medium text-amber-600 hover:underline"
        >
          <Megaphone className="h-3.5 w-3.5" />
          운영 공지는 공지사항에서
          <ChevronRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {active && (
        <div className="mt-6 flex items-center justify-between gap-3 text-sm">
          <span>
            <span className="font-bold">{active.title}</span>
            <span className="ml-1.5 tabular-nums text-muted">{articles.length.toLocaleString("ko-KR")}건</span>
          </span>
          <Link href="/news" className="flex items-center gap-1 rounded-full bg-foreground/[0.06] px-3 py-1 text-muted hover:text-foreground">
            <X className="h-3.5 w-3.5" />
            전체 보기
          </Link>
        </div>
      )}

      {articles.length === 0 && <p className="py-16 text-center text-sm text-muted">{active?.empty ?? "아직 소식이 없어요"}</p>}
      <ul className={`flex flex-col ${active ? "mt-2" : "mt-6"}`}>
        {articles.map((a) => (
          <li key={a.id} className="border-b border-foreground/10 py-4 last:border-0">
            {/* 좁은 화면에서는 날짜가 다음 줄로 (배지·날짜 글자는 쪼개지지 않게) */}
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs">
              {a.listing && (
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: CATEGORY_COLOR[a.listing.category] }} />
              )}
              <span className="min-w-0 truncate font-medium">{a.listing?.title ?? "뮤즈증권 공지"}</span>
              <span className="shrink-0 whitespace-nowrap rounded bg-foreground/[0.06] px-1.5 py-0.5">{a.kind}</span>
              <span className={`shrink-0 whitespace-nowrap rounded px-1.5 py-0.5 font-semibold ${IMPACT_CLASS[a.impact]}`}>
                {a.impact}
              </span>
              <time className="ml-auto whitespace-nowrap text-muted" dateTime={a.publishedAt.toISOString()}>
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
