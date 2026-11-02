"use client";

import { useEffect, useState } from "react";
import { Fingerprint } from "lucide-react";
import { useAuth } from "@/app/lib/auth-context";
import { bioSupported, registerBio, setPin } from "@/app/lib/quick-auth";
import { PinPad } from "./PinPad";

type Step = "enter" | "confirm" | "bio";

// 간편 비밀번호 등록(입력 → 확인) 후, 지원 기기라면 생체 인증 등록까지 안내
export function PinSetup({
  onDone,
  onSkip,
  skipLabel = "나중에 하기",
}: {
  onDone: () => void;
  onSkip?: () => void;
  skipLabel?: string;
}) {
  const { user, refreshQuick, markUnlocked } = useAuth();
  const [step, setStep] = useState<Step>("enter");
  const [first, setFirst] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [canBio, setCanBio] = useState(false);
  const [bioBusy, setBioBusy] = useState(false);

  useEffect(() => {
    bioSupported().then(setCanBio);
  }, []);

  if (!user) return null;

  function finish() {
    refreshQuick();
    markUnlocked();
    onDone();
  }

  async function onEnter(pin: string) {
    if (/^(\d)\1+$/.test(pin) || "0123456789".includes(pin) || "9876543210".includes(pin)) {
      setError("같은 숫자나 연속된 숫자는 쓸 수 없어요");
      return false;
    }
    setFirst(pin);
    setError(null);
    setStep("confirm");
    return true;
  }

  async function onConfirm(pin: string) {
    if (pin !== first) {
      setError("처음 입력한 비밀번호와 달라요. 다시 입력해 주세요");
      setFirst("");
      setStep("enter");
      return false;
    }
    await setPin(user!.id, pin);
    setError(null);
    if (canBio) setStep("bio");
    else finish();
    return true;
  }

  async function onBio() {
    setBioBusy(true);
    const ok = await registerBio(user!);
    setBioBusy(false);
    if (ok) finish();
    else setError("생체 인증 등록이 취소됐어요. 다시 시도하거나 건너뛸 수 있어요.");
  }

  const skip = onSkip && (
    <button
      type="button"
      onClick={onSkip}
      className="text-sm text-muted underline-offset-4 hover:text-foreground hover:underline"
    >
      {skipLabel}
    </button>
  );

  if (step === "bio") {
    return (
      <div className="flex flex-col items-center gap-5 text-center">
        <Fingerprint className="h-12 w-12 text-muted" aria-hidden />
        <div>
          <h2 className="text-lg font-bold">생체 인증도 등록할까요?</h2>
          <p className="mt-1 text-sm text-muted">
            지문·Face ID·Windows Hello 로 비밀번호 없이 바로 투자할 수 있어요.
            <br />
            인증 정보는 이 기기에만 저장돼요.
          </p>
        </div>
        <p className="h-5 text-sm text-danger" aria-live="polite">
          {error ?? ""}
        </p>
        <button
          type="button"
          onClick={onBio}
          disabled={bioBusy}
          className="w-full max-w-xs rounded-xl bg-accent py-3 font-semibold text-background transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          {bioBusy ? "등록 중…" : "생체 인증 등록하기"}
        </button>
        <button
          type="button"
          onClick={finish}
          className="text-sm text-muted underline-offset-4 hover:text-foreground hover:underline"
        >
          비밀번호만 쓸게요
        </button>
      </div>
    );
  }

  return step === "enter" ? (
    <PinPad
      key="enter"
      title="간편 비밀번호 6자리를 정해 주세요"
      subtitle="다음부터는 이 번호로 바로 투자할 수 있어요"
      error={error}
      onComplete={onEnter}
      footer={skip}
    />
  ) : (
    <PinPad
      key="confirm"
      title="한 번 더 입력해 주세요"
      subtitle="확인을 위해 같은 번호를 입력해 주세요"
      error={error}
      onComplete={onConfirm}
      footer={skip}
    />
  );
}
