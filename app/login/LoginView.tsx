"use client";

import { useState } from "react";
import Link from "next/link";
import { Clapperboard } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuth, type SignInResult } from "@/app/lib/auth-context";

// Google 로그인 / 게스트(익명) 로그인
// Google 은 로그인 후 간편 비밀번호 설정(/login/quick)으로, 게스트는 바로 원래 화면으로 간다
export function LoginView({ next, initialError }: { next: string; initialError?: string }) {
  const router = useRouter();
  const { user, configured, signInWithGoogle, signInAsGuest } = useAuth();
  const [busy, setBusy] = useState<"google" | "guest" | null>(null);
  const [error, setError] = useState(initialError);
  const [switchAccount, setSwitchAccount] = useState<(() => Promise<SignInResult>) | null>(null);
  const isGuest = user?.provider === "guest";

  async function run(kind: "google" | "guest", action: () => Promise<SignInResult>) {
    setBusy(kind);
    setError(undefined);
    setSwitchAccount(null);
    const r = await action();
    setBusy(null);
    if (r.ok) {
      router.replace(kind === "google" ? `/login/quick?next=${encodeURIComponent(next)}` : next);
      return;
    }
    setError(r.error);
    // 함수를 상태로 넣을 때는 한 번 감싸야 '업데이트 함수'로 오해받지 않는다
    if (r.switchAccount) setSwitchAccount(() => r.switchAccount!);
  }

  return (
    <div className="w-full max-w-sm">
      <div className="text-center">
        <Clapperboard className="mx-auto h-10 w-10 text-muted" aria-hidden />
        <h1 className="mt-3 text-2xl font-bold tracking-tight">3초 만에 시작하는 작품 투자</h1>
        <p className="mt-2 text-sm text-muted">
          {isGuest ? (
            <>
              지금 게스트로 이용 중이에요.
              <br />
              Google 로 로그인하면 지금까지의 투자 기록이 그대로 이어져요.
            </>
          ) : (
            <>
              Google 계정이나 게스트로 바로 시작하세요.
              <br />
              가입하면 가상 투자금 <span className="font-semibold text-foreground">1,000만 원</span>을 드려요.
            </>
          )}
        </p>
      </div>

      {!configured && (
        <p className="mt-6 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-center text-sm text-amber-600">
          로그인 설정이 아직 안 됐어요. 프로젝트의 <code>.env.local</code> 에 Firebase 설정값을 넣고
          개발 서버를 다시 켜 주세요.
        </p>
      )}

      {error && (
        <div
          role="alert"
          className="mt-6 rounded-lg border border-red-600/30 bg-red-600/10 px-3 py-2 text-center text-sm text-danger"
        >
          {error}
          {switchAccount && (
            <button
              type="button"
              onClick={() => run("google", switchAccount)}
              className="mt-2 block w-full rounded-md bg-red-600 py-1.5 font-semibold text-white hover:opacity-90"
            >
              그 계정으로 전환하기
            </button>
          )}
        </div>
      )}

      <div className="mt-8 flex flex-col gap-2.5">
        <button
          type="button"
          disabled={!configured || busy !== null}
          onClick={() => run("google", signInWithGoogle)}
          className="relative flex h-12 items-center justify-center rounded-xl border border-foreground/15 bg-white font-semibold text-[#1f1f1f] transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          <GoogleMark className="absolute left-4 h-5 w-5" />
          {busy === "google" ? "로그인 중…" : isGuest ? "Google 계정 연결하기" : "Google로 시작하기"}
        </button>
        {!isGuest && (
          <button
            type="button"
            disabled={!configured || busy !== null}
            onClick={() => run("guest", signInAsGuest)}
            className="flex h-12 items-center justify-center rounded-xl bg-foreground/[0.08] font-semibold transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {busy === "guest" ? "시작하는 중…" : "게스트로 시작하기"}
          </button>
        )}
        {/* 서비스에 꼭 필요한 정보만 처리해서 따로 동의를 받지 않고 알린다 (개인정보 보호법 제15조) */}
        {!isGuest && (
          <p className="text-center text-xs leading-relaxed text-muted">
            시작하면{" "}
            <Link href="/terms" className="underline underline-offset-2 hover:text-foreground">
              이용약관
            </Link>
            과{" "}
            <Link href="/privacy" className="underline underline-offset-2 hover:text-foreground">
              개인정보처리방침
            </Link>
            에 동의하게 돼요. 만 14세 이상만 가입할 수 있어요.
          </p>
        )}
      </div>

      <div className="mt-6 text-center">
        <Link
          href={next}
          className="inline-block py-2 text-sm text-muted underline-offset-4 hover:text-foreground hover:underline"
        >
          {isGuest ? "게스트로 계속할게요" : "로그인 없이 먼저 둘러볼게요"}
        </Link>
      </div>

      <ul className="mt-10 space-y-1.5 rounded-xl border border-foreground/10 p-4 text-xs text-muted">
        <li>· 투자 기록은 계정별로 저장돼서 다른 기기에서 로그인해도 이어져요.</li>
        <li>
          · 게스트 기록은 이 브라우저에 묶여 있어요. 로그아웃하거나 브라우저 데이터를 지우면 다시 찾을 수
          없으니, 계속 쓰려면 Google 계정을 연결해 주세요.
        </li>
        <li>· 실제 돈이 오가지 않는 모의투자예요. 작품의 실제 흥행과는 무관해요.</li>
      </ul>
    </div>
  );
}

// Google 'G' 로고 (공식 색상)
function GoogleMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}
