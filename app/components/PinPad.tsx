"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { PIN_LENGTH } from "@/app/lib/quick-auth";

const ORDERED = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"];

function shuffled(): string[] {
  const a = ORDERED.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// 토스식 보안 키패드: 숫자 배열을 섞어 어깨너머 엿보기를 막는다.
// 키보드 숫자·Backspace 입력도 지원(데스크톱 WTS 환경).
// onComplete 가 false 를 돌려주면 흔들림 효과와 함께 입력을 비우고 배열을 다시 섞는다.
export function PinPad({
  title,
  subtitle,
  error,
  onComplete,
  footer,
}: {
  title: string;
  subtitle?: ReactNode;
  error?: string | null;
  onComplete: (pin: string) => Promise<boolean> | boolean;
  footer?: ReactNode;
}) {
  const [pin, setPin] = useState("");
  // 키패드는 로그인 정보 로드 후 클라이언트에서만 렌더되므로 처음부터 섞어도 된다
  const [digits, setDigits] = useState(shuffled);
  const [shake, setShake] = useState(false);
  const busy = useRef(false);
  const pinRef = useRef("");

  const update = useCallback((next: string) => {
    pinRef.current = next;
    setPin(next);
  }, []);

  const press = useCallback(
    async (d: string) => {
      if (busy.current || pinRef.current.length >= PIN_LENGTH) return;
      const next = pinRef.current + d;
      update(next);
      if (next.length < PIN_LENGTH) return;
      busy.current = true;
      const ok = await onComplete(next);
      busy.current = false;
      if (!ok) {
        setShake(true);
        setTimeout(() => setShake(false), 400);
        update("");
        setDigits(shuffled());
      }
    },
    [onComplete, update]
  );

  const back = useCallback(() => {
    if (!busy.current) update(pinRef.current.slice(0, -1));
  }, [update]);

  const clear = useCallback(() => {
    if (!busy.current) update("");
  }, [update]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (/^[0-9]$/.test(e.key)) press(e.key);
      else if (e.key === "Backspace") back();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [press, back]);

  const keyClass =
    "flex h-14 items-center justify-center rounded-xl transition-colors hover:bg-accent/10 active:bg-accent/20";
  const digitClass = `${keyClass} text-xl font-semibold`;

  return (
    <div className="flex flex-col items-center gap-6">
      <div className="text-center">
        <h2 className="text-lg font-bold">{title}</h2>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>

      <div
        className={`flex gap-3 ${shake ? "animate-shake" : ""}`}
        aria-label={`${pin.length}자리 입력됨`}
        role="status"
      >
        {Array.from({ length: PIN_LENGTH }, (_, i) => (
          <span
            key={i}
            className={`h-3.5 w-3.5 rounded-full transition-colors ${
              i < pin.length ? "bg-foreground" : "bg-foreground/15"
            }`}
          />
        ))}
      </div>

      <p className="h-5 text-sm text-red-600" aria-live="polite">
        {error ?? ""}
      </p>

      <div className="grid w-full max-w-xs grid-cols-3 gap-1.5">
        {digits.slice(0, 9).map((d) => (
          <button key={d} type="button" onClick={() => press(d)} className={digitClass}>
            {d}
          </button>
        ))}
        <button
          type="button"
          onClick={clear}
          className={`${keyClass} text-sm font-medium text-muted`}
        >
          전체 삭제
        </button>
        <button type="button" onClick={() => press(digits[9])} className={digitClass}>
          {digits[9]}
        </button>
        <button
          type="button"
          onClick={back}
          className={`${keyClass} text-xl text-muted`}
          aria-label="한 자리 지우기"
        >
          ⌫
        </button>
      </div>

      {footer}
    </div>
  );
}
