import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, NotebookPen } from "lucide-react";
import { ARTICLES } from "./articles";
import { Start } from "./Start";

export const metadata: Metadata = {
  title: "관극 일지·관람 기록 안내 | 뮤즈다이어리",
  description: "관극 일지 쓰는 법, 회전문 n회차 세는 법, 캐스트 조합 기록, 영화 관람 기록까지 — 뮤지컬·연극·영화를 오래 남기는 방법을 모았어요.",
  alternates: { canonical: "/diary-guide" },
};

// 뮤즈다이어리 안내 글 목록 (검색으로 들어온 사람이 읽고 바로 써 보게: 글 → 견본 → 기록 시작하기)
export default function DiaryGuidePage() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#e0b75a]/15 text-[#e0b75a]">
          <NotebookPen className="h-5 w-5" aria-hidden />
        </span>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">관극 일지·관람 기록 안내</h1>
          <p className="mt-0.5 text-[15px] text-muted">뮤지컬·연극·영화를 본 날을 오래 남기는 방법이에요.</p>
        </div>
      </div>

      <ul className="mt-6 flex flex-col gap-2">
        {ARTICLES.map((a) => (
          <li key={a.slug}>
            <Link href={`/diary-guide/${a.slug}`} className="flex items-center gap-3 rounded-2xl border border-foreground/10 p-4 hover:bg-foreground/[0.04]">
              {/* 글마다 작은 크레용 손그림 (public/diary/guide-<글>.webp, 원본 assets/diary-doodle/extras.html) */}
              {/* eslint-disable-next-line @next/next/no-img-element -- 작은 정적 손그림 */}
              <img src={`/diary/guide-${a.slug}.webp`} width={64} height={64} alt="" className="h-16 w-16 shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{a.title}</span>
                <span className="mt-0.5 block text-sm text-muted">{a.description}</span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>

      <Start />
    </main>
  );
}
