import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "페이지를 찾을 수 없어요 | 뮤즈증권" };

// 없는 주소와 notFound() (지워진 소식·작품 등) 모두 여기로. 기본 화면은 영어라 바꿨다
export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-4 py-24 text-center">
      <p className="text-sm font-semibold tabular-nums text-muted">404</p>
      <h1 className="mt-2 text-2xl font-bold tracking-tight">페이지를 찾을 수 없어요</h1>
      <p className="mt-2 text-[15px] leading-relaxed text-muted">
        주소가 바뀌었거나, 소식·작품이 정리돼 더 이상 없을 수 있어요.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-2">
        <Link href="/" className="rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-background hover:opacity-90">
          홈으로 가기
        </Link>
        <Link href="/explore" className="rounded-full border border-foreground/15 px-5 py-2.5 text-sm font-medium hover:bg-foreground/[0.06]">
          작품 둘러보기
        </Link>
      </div>
    </main>
  );
}
