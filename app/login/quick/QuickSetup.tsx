"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/app/lib/auth-context";
import { PinSetup } from "@/app/components/PinSetup";

export function QuickSetup({ next }: { next: string }) {
  const router = useRouter();
  const { user, ready, quick, markUnlocked } = useAuth();
  const hasPin = Boolean(quick.pinHash);

  useEffect(() => {
    if (!ready) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    // 게스트는 간편 인증 없이 바로 (보호할 실제 계정이 없다)
    if (user.provider === "guest") {
      router.replace(next);
      return;
    }
    // 방금 Google 계정으로 본인 확인을 했으므로 이 탭은 잠금 해제
    if (hasPin) {
      markUnlocked();
      router.replace(next);
    }
  }, [ready, user, hasPin, markUnlocked, router, next]);

  if (!ready || !user || hasPin || user.provider === "guest") {
    return <p className="text-center text-sm text-muted">로그인 중…</p>;
  }

  return (
    <>
      <p className="mb-8 text-center text-sm text-muted">
        <span className="font-semibold text-foreground">{user.name}</span>님, 환영해요!
      </p>
      <PinSetup
        onDone={() => router.replace(next)}
        onSkip={() => router.replace(next)}
      />
    </>
  );
}
