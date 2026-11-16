import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Megaphone } from "lucide-react";
import { ALL_LISTINGS } from "@/app/lib/data";
import { currentListings } from "@/app/lib/live";
import { loadNotices } from "@/app/lib/notices-server";
import { articleDate, IMPACT_CLASS } from "@/app/lib/news";
import { IMPACT_LABEL } from "@/app/lib/feed";
import { MarkSeen } from "./MarkSeen";

export const metadata: Metadata = {
  title: "공지사항 | 뮤즈닷컴",
  description: "뮤즈닷컴(뮤즈증권·뮤즈다이어리)이 직접 전하는 운영 공지와 작품 공시",
  alternates: { canonical: "/notices" },
};

// 관리자가 올린 공지만 모아 보는 화면 (작품 소식과 분리)
// 사이트 공지는 여기에만, 작품을 고른 공시는 그 작품의 뉴스·공시 탭에도 나온다
export default async function NoticesPage() {
  const [notices, { listings }] = await Promise.all([loadNotices(), currentListings()]);
  const titleOf = (id: string) => listings.find((l) => l.id === id)?.title;

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
      <MarkSeen latest={notices[0]?.at ?? 0} />
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600">
          <Megaphone className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">공지사항</h1>
          <p className="mt-0.5 text-[15px] text-muted">뮤즈증권이 직접 전하는 안내예요.</p>
        </div>
      </div>

      {notices.length === 0 ? (
        <p className="mt-10 rounded-2xl bg-foreground/[0.04] py-16 text-center text-sm text-muted">아직 올라온 공지가 없어요</p>
      ) : (
        <ul className="mt-6 flex flex-col gap-3">
          {notices.map((n) => {
            const site = n.listingId === ALL_LISTINGS;
            const listing = site ? undefined : titleOf(n.listingId); // 상장 폐지된 작품이면 이름 없이
            return (
              <li key={n.id}>
                {/* 카드 전체를 누르면 공지 상세 (작품으로 가는 버튼도 상세에 있다) */}
                <Link
                  href={`/notices/${n.id}`}
                  className="group block rounded-2xl border border-foreground/10 p-4 transition-colors hover:border-foreground/20 hover:bg-foreground/[0.03]"
                >
                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs">
                    <span className="shrink-0 whitespace-nowrap rounded bg-amber-500/15 px-1.5 py-0.5 font-semibold text-amber-600">
                      {site ? "공지" : listing ? `${listing} 소식` : "작품 소식"}
                    </span>
                    {n.impact !== "중립" && (
                      <span className={`shrink-0 whitespace-nowrap rounded px-1.5 py-0.5 font-semibold ${IMPACT_CLASS[n.impact]}`}>
                        {IMPACT_LABEL[n.impact]}
                      </span>
                    )}
                    <time className="ml-auto whitespace-nowrap text-muted" dateTime={new Date(n.at).toISOString()}>
                      {articleDate(new Date(n.at))}
                    </time>
                  </div>
                  <h2 className="mt-2 font-bold leading-snug group-hover:underline">{n.title}</h2>
                  {n.body && <p className="mt-1.5 line-clamp-2 break-words text-sm leading-relaxed text-muted">{n.body}</p>}
                  <span className="mt-3 flex items-center justify-end gap-0.5 text-xs font-medium text-muted group-hover:text-foreground">
                    자세히 보기
                    <ChevronRight className="h-3.5 w-3.5" />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
