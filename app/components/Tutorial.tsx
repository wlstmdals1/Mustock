"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { Sheet } from "./Sheet";

// 처음 온 사람을 위한 넘기는 안내 (뮤즈증권 StockTutorial · 뮤즈다이어리 app/diary/tutorial.tsx).
// 막 시작한 사람(거래·기록이 하나도 없는 사람)에게 이 브라우저에서 한 번만 저절로 열리고, 이용 안내의 '처음 안내 다시 보기'(주소 ?tour=1)로 다시 연다
export interface TutorialStep {
  title: string;
  body: ReactNode;
  art: ReactNode; // 위쪽 그림 칸: 실제 화면 조각을 줄여 그린 것
}

const seenKey = (id: string) => `mustock.tutorial.${id}`;

export function Tutorial({
  id,
  service,
  steps,
  eligible,
  finish,
}: {
  id: "stock" | "diary";
  service: string; // 맨 위 작은 글자 ("뮤즈증권")
  steps: TutorialStep[];
  eligible: boolean; // 저절로 열어도 되는 사람인가 (로그인했고 아직 아무것도 안 했음)
  finish: (close: () => void) => ReactNode; // 마지막 장의 주 버튼
}) {
  const [open, setOpen] = useState(false);
  const [i, setI] = useState(0);
  const [dismissed, setDismissed] = useState(false); // 이번에 한 번 닫았으면 다시 열지 않는다
  const tour = useRef<boolean | null>(null); // 주소에 ?tour=1 이 있었나 (처음 한 번 읽고 주소에서는 지운다)

  useEffect(() => {
    if (dismissed) return;
    tour.current ??= new URLSearchParams(window.location.search).get("tour") === "1";
    const asked = tour.current;
    let seen = true;
    try {
      seen = localStorage.getItem(seenKey(id)) === "1";
    } catch {}
    if (!asked && (seen || !eligible)) return;
    if (asked && window.location.search) window.history.replaceState(null, "", window.location.pathname); // 새로고침해도 또 열리지 않게
    // 화면이 자리 잡은 뒤에 (증권 홈은 막이 열리는 장면이 먼저)
    const t = setTimeout(() => {
      setI(0);
      setOpen(true);
    }, 700);
    return () => clearTimeout(t);
  }, [id, eligible, dismissed]);

  if (!open) return null;
  const close = () => {
    try {
      localStorage.setItem(seenKey(id), "1");
    } catch {}
    setOpen(false);
    setDismissed(true);
  };
  const step = steps[i];
  const last = i === steps.length - 1;

  return (
    <Sheet label={`${service} 처음 안내`} onClose={close} center>
      <div
        className="rounded-2xl border border-foreground/10 bg-background p-5"
        onKeyDown={(e) => {
          if (e.key === "ArrowRight" && !last) setI(i + 1);
          if (e.key === "ArrowLeft" && i > 0) setI(i - 1);
        }}
      >
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-semibold text-muted">
            {service} 처음 안내 <span className="tabular-nums">· {i + 1}/{steps.length}</span>
          </p>
          <button type="button" onClick={close} aria-label="안내 닫기" className="-mr-2 rounded-lg p-2 text-muted hover:text-foreground">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div aria-hidden className="mt-3 flex h-40 items-center justify-center overflow-hidden rounded-xl bg-foreground/[0.04] px-4">
          {step.art}
        </div>

        <div aria-live="polite" className="mt-5 min-h-[7.5rem]">
          <h2 className="text-xl font-bold tracking-tight">{step.title}</h2>
          <div className="mt-2 text-[15px] leading-relaxed text-muted">{step.body}</div>
        </div>

        <div className="mt-5 flex items-center justify-between gap-3">
          <div className="flex gap-1.5" aria-hidden>
            {steps.map((s, k) => (
              <span key={s.title} className={`h-1.5 rounded-full transition-all ${k === i ? "w-5 bg-foreground" : "w-1.5 bg-foreground/20"}`} />
            ))}
          </div>
          <div className="flex items-center gap-1">
            {i > 0 ? (
              <button type="button" onClick={() => setI(i - 1)} className="hit-44 rounded-lg px-3 py-2 text-sm font-semibold text-muted hover:text-foreground">
                이전
              </button>
            ) : (
              <button type="button" onClick={close} className="hit-44 rounded-lg px-3 py-2 text-sm font-semibold text-muted hover:text-foreground">
                건너뛰기
              </button>
            )}
            {last ? (
              finish(close)
            ) : (
              <button
                type="button"
                onClick={() => setI(i + 1)}
                className="h-11 rounded-full bg-accent px-5 font-semibold text-background hover:opacity-90"
              >
                다음
              </button>
            )}
          </div>
        </div>
      </div>
    </Sheet>
  );
}

// 마지막 장의 주 버튼 모양 (Link·button 같이 쓴다)
export const FINISH_CLASS = "inline-flex h-11 items-center rounded-full bg-accent px-5 font-semibold text-background hover:opacity-90";
