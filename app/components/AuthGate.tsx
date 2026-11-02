"use client";

import { useEffect, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Lock, Ticket } from "lucide-react";
import { useAuth } from "@/app/lib/auth-context";

// 내 자산처럼 본인만 봐야 하는 화면: 로그인 → 간편 인증 순서로 확인
// preview: 로그인 전에 안내 대신 보여 줄 미리보기 (내 계좌의 예시 계좌 — 빈 화면에서 돌아서지 않게)
export function AuthGate({ children, preview }: { children: ReactNode; preview?: ReactNode }) {
  const pathname = usePathname();
  const { user, ready, unlocked, requestUnlock } = useAuth();

  useEffect(() => {
    if (ready && user && !unlocked) requestUnlock();
    // 화면에 들어올 때 한 번만 자동으로 띄운다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, user?.id]);

  if (!ready) {
    return <div className="py-20 text-center text-sm text-muted">불러오는 중…</div>;
  }

  if (!user) {
    if (preview) return <>{preview}</>;
    return (
      <div className="mx-auto max-w-sm py-16 text-center">
        <Ticket className="mx-auto h-10 w-10 text-muted" aria-hidden />
        <h2 className="mt-3 text-lg font-bold">로그인하고 내 투자를 확인하세요</h2>
        <p className="mt-1 text-sm text-muted">
          Google 계정이나 게스트로 3초 만에 시작할 수 있어요.
        </p>
        <Link
          href={`/login?next=${encodeURIComponent(pathname)}`}
          className="mt-5 inline-block rounded-xl bg-accent px-5 py-2.5 font-semibold text-background hover:opacity-90"
        >
          로그인하기
        </Link>
      </div>
    );
  }

  if (!unlocked) {
    return (
      <div className="mx-auto max-w-sm py-16 text-center">
        <Lock className="mx-auto h-10 w-10 text-muted" aria-hidden />
        <h2 className="mt-3 text-lg font-bold">본인 확인이 필요해요</h2>
        <p className="mt-1 text-sm text-muted">
          간편 비밀번호나 생체 인증으로 잠금을 풀어 주세요.
        </p>
        <button
          type="button"
          onClick={() => requestUnlock()}
          className="mt-5 rounded-xl bg-accent px-5 py-2.5 font-semibold text-background hover:opacity-90"
        >
          잠금 풀기
        </button>
      </div>
    );
  }

  return <>{children}</>;
}
