import Link from "next/link";
import { DiarySample } from "@/app/components/DiarySample";

// 글 끝: 이렇게 남아요(견본) + 기록 시작하기
export function Start() {
  return (
    <section aria-label="뮤즈다이어리 시작하기" className="mt-10 rounded-2xl bg-foreground/[0.03] p-5">
      <h2 className="font-bold">기록은 이렇게 남아요</h2>
      <div className="mt-3">
        <DiarySample />
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Link href="/diary" className="inline-block rounded-xl bg-accent px-5 py-2.5 font-semibold text-background hover:opacity-90">
          기록 시작하기
        </Link>
        <p className="text-sm text-muted">무료 · 다이어리는 나만 봐요 · Google 계정이나 게스트로 바로 시작</p>
      </div>
    </section>
  );
}
