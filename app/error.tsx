"use client";

import { useEffect } from "react";
import Link from "next/link";

// 화면을 그리다 오류가 나면 기본 영어 화면("Application error") 대신. 머리글·푸터는 그대로 남는다
export default function Error({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-4 py-24 text-center">
      <h1 className="text-2xl font-bold tracking-tight">화면을 불러오지 못했어요</h1>
      <p className="mt-2 text-[15px] leading-relaxed text-muted">
        잠시 후 다시 시도해 주세요. 계속 안 되면 고객센터에 알려 주세요.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-2">
        <button
          type="button"
          onClick={() => retry()}
          className="rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-background hover:opacity-90"
        >
          다시 시도
        </button>
        <Link href="/support" className="rounded-full border border-foreground/15 px-5 py-2.5 text-sm font-medium hover:bg-foreground/[0.06]">
          고객센터
        </Link>
      </div>
      {error.digest && <p className="mt-6 font-mono text-xs text-muted">오류 번호 {error.digest}</p>}
    </main>
  );
}
