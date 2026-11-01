"use client";

import { useEffect } from "react";
import { themeInitScript } from "./theme-toggle";
import "./globals.css";

// 머리글·로그인·시세 같은 맨 바깥 틀(layout.tsx)에서 오류가 나면 error.tsx 가 못 잡아 여기로 온다.
// 틀 전체를 대신하므로 html·body·테마를 직접 넣는다 (머리글이 없으니 홈 링크는 새로 불러오는 a)
export default function GlobalError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="ko" data-theme="dark" suppressHydrationWarning className="h-full antialiased">
      <head>
        <title>잠시 문제가 생겼어요 · 뮤즈증권</title>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="flex min-h-full flex-col">
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-4 py-24 text-center">
          <h1 className="text-2xl font-bold tracking-tight">잠시 문제가 생겼어요</h1>
          <p className="mt-2 text-[15px] leading-relaxed text-muted">
            잠시 후 다시 시도해 주세요. 계속 안 되면 홈에서 다시 들어와 주세요.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => retry()}
              className="rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-background hover:opacity-90"
            >
              다시 시도
            </button>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- 틀이 고장 난 상태라 페이지를 새로 불러온다 */}
            <a href="/" className="rounded-full border border-foreground/15 px-5 py-2.5 text-sm font-medium hover:bg-foreground/[0.06]">
              홈으로 가기
            </a>
          </div>
          {error.digest && <p className="mt-6 text-xs text-muted">오류 번호 {error.digest}</p>}
        </main>
      </body>
    </html>
  );
}
