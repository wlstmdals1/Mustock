import type { Metadata } from "next";
import { PORTAL_NAME } from "@/app/lib/site";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ChevronLeft, ChevronRight, Megaphone } from "lucide-react";
import { ALL_LISTINGS } from "@/app/lib/data";
import { currentListings } from "@/app/lib/live";
import { loadNotices } from "@/app/lib/notices-server";
import { articleDate, IMPACT_CLASS } from "@/app/lib/news";
import { IMPACT_LABEL } from "@/app/lib/feed";
import { MarkSeen } from "../MarkSeen";

// 공지는 관리자가 수시로 올리고 지운다 → 요청마다 새로 그려서 정적 캐시로 인한 불일치를 막는다
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/notices/[id]">): Promise<Metadata> {
  const { id } = await params;
  const n = (await loadNotices()).find((x) => x.id === id);
  if (!n) return { title: "공지를 찾을 수 없어요 | 뮤즈닷컴" };
  return {
    title: `${n.title} · 공지사항 | 뮤즈닷컴`,
    description: n.body ?? n.title,
    alternates: { canonical: `/notices/${n.id}` },
    openGraph: { title: n.title, description: n.body ?? n.title, siteName: PORTAL_NAME, locale: "ko_KR", type: "article", publishedTime: new Date(n.at).toISOString() },
  };
}

// 공지 하나: 전체 내용 + (작품 공지면) 작품으로 가기 + 이전·다음 공지
export default async function NoticePage({ params }: PageProps<"/notices/[id]">) {
  const { id } = await params;
  const [notices, { listings }] = await Promise.all([loadNotices(), currentListings()]);
  const i = notices.findIndex((x) => x.id === id);
  if (i < 0) notFound();
  const n = notices[i];
  const newer = notices[i - 1]; // 목록이 최신순이라 앞이 더 최근
  const older = notices[i + 1];
  const site = n.listingId === ALL_LISTINGS;
  const listing = site ? undefined : listings.find((l) => l.id === n.listingId);

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
      <MarkSeen latest={notices[0].at} />
      <Link href="/notices" className="inline-flex items-center text-sm text-muted hover:text-foreground">
        <ChevronLeft className="h-4 w-4" />
        공지사항
      </Link>

      <article className="mt-4">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="whitespace-nowrap rounded bg-amber-500/15 px-1.5 py-0.5 font-semibold text-amber-600">
            {site ? "공지" : listing ? `${listing.title} 공시` : "작품 공시"}
          </span>
          {n.impact !== "중립" && (
            <span className={`whitespace-nowrap rounded px-1.5 py-0.5 font-semibold ${IMPACT_CLASS[n.impact]}`}>{IMPACT_LABEL[n.impact]}</span>
          )}
        </div>
        <h1 className="mt-2 text-2xl font-bold leading-snug tracking-tight">{n.title}</h1>
        <p className="mt-2 flex items-center gap-1.5 text-sm text-muted">
          <Megaphone className="h-3.5 w-3.5" />
          운영자 ·{" "}
          <time dateTime={new Date(n.at).toISOString()}>{articleDate(new Date(n.at))}</time>
        </p>

        <div className="mt-6 border-t border-foreground/10 pt-6">
          {n.body ? (
            <p className="whitespace-pre-wrap break-words text-[17px] leading-relaxed">{n.body}</p>
          ) : (
            <p className="text-sm text-muted">따로 덧붙인 내용이 없는 공지예요.</p>
          )}
        </div>

        {listing && (
          <Link
            href={`/listing/${listing.id}`}
            className="mt-8 flex items-center justify-center gap-1 rounded-xl bg-red-600 py-3 font-semibold text-white hover:opacity-90"
          >
            {listing.title} 가치 차트 보고 투자하기
            <ArrowRight className="h-4 w-4" />
          </Link>
        )}
      </article>

      {/* 이전·다음 공지 */}
      {(newer || older) && (
        <nav aria-label="다른 공지" className="mt-10 divide-y divide-foreground/10 rounded-2xl border border-foreground/10">
          {newer && (
            <Link href={`/notices/${newer.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-foreground/[0.03]">
              <span className="w-14 shrink-0 text-xs text-muted">다음 공지</span>
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{newer.title}</span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
            </Link>
          )}
          {older && (
            <Link href={`/notices/${older.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-foreground/[0.03]">
              <span className="w-14 shrink-0 text-xs text-muted">이전 공지</span>
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{older.title}</span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
            </Link>
          )}
        </nav>
      )}
    </main>
  );
}
