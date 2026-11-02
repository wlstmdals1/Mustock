"use client";

import { useState } from "react";
import { Fingerprint } from "lucide-react";
import type { SessionUser } from "@/app/lib/auth-context";
import {
  checkPin,
  MAX_FAILS,
  verifyBio,
  type QuickConfig,
} from "@/app/lib/quick-auth";
import { PinPad } from "./PinPad";
import { Sheet } from "./Sheet";

// 투자·자산 확인 직전에 뜨는 간편 인증 시트 (PIN 또는 생체 인증)
export function LockSheet({
  user,
  quick,
  onSuccess,
  onCancel,
  onRelogin,
}: {
  user: SessionUser;
  quick: QuickConfig;
  onSuccess: () => void;
  onCancel: () => void;
  onRelogin: (reason?: string) => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [bioBusy, setBioBusy] = useState(false);

  async function onPin(pin: string) {
    const r = await checkPin(user.id, pin);
    if (r.ok) {
      onSuccess();
      return true;
    }
    if (r.locked) {
      onRelogin("locked");
      return false;
    }
    setError(`비밀번호가 맞지 않아요 (${r.fails}/${MAX_FAILS})`);
    return false;
  }

  async function onBio() {
    setBioBusy(true);
    const ok = await verifyBio(user.id);
    setBioBusy(false);
    if (ok) onSuccess();
    else setError("생체 인증에 실패했어요. 비밀번호를 입력해 주세요.");
  }

  // 브라우저 기본 모달(<dialog>): 폰 주문 시트도 모달이라, 그 위(맨 앞 층)에 떠야 비밀번호를 누를 수 있다. Esc·바깥 누르기 = 취소
  return (
    <Sheet label="간편 인증" onClose={onCancel} center="sm">
      <div className="relative rounded-t-2xl border border-foreground/10 bg-background px-6 pb-6 pt-8 shadow-2xl sm:rounded-2xl">
        <button
          type="button"
          onClick={onCancel}
          aria-label="닫기"
          className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full text-muted hover:bg-accent/10"
        >
          ✕
        </button>
        <PinPad
          title="간편 비밀번호 입력"
          subtitle={`${user.name}님, 본인 확인 후 계속할게요`}
          error={error}
          onComplete={onPin}
          footer={
            <div className="flex w-full flex-col items-center gap-2">
              {quick.credId && (
                <button
                  type="button"
                  onClick={onBio}
                  disabled={bioBusy}
                  className="w-full rounded-xl bg-accent py-3 font-semibold text-background transition-opacity hover:opacity-90 disabled:opacity-50"
                >
                  {bioBusy ? "확인 중…" : (
                    <span className="inline-flex items-center gap-1.5">
                      <Fingerprint className="h-4 w-4" aria-hidden />
                      생체 인증으로 확인
                    </span>
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={() => onRelogin()}
                className="text-sm text-muted underline-offset-4 hover:text-foreground hover:underline"
              >
                비밀번호를 잊었어요 · Google 계정으로 다시 로그인
              </button>
            </div>
          }
        />
      </div>
    </Sheet>
  );
}
