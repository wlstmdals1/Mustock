"use client";

import Link from "next/link";
import { useAuth } from "@/app/lib/auth-context";
import { SEED_CASH } from "@/app/lib/data";
import { groupDigits } from "@/app/lib/format";
import { CURTAIN_EVENT, CURTAIN_FLAG, INTRO_KEY } from "@/app/lib/member-hint";

const MAN = groupDigits(SEED_CASH / 10_000); // "1,000"

// 고른 뒤로는 소개를 다시 보여 주지 않고(<html data-intro-seen>), 메인으로 갈 때 막이 열리게 한다
function choose() {
  try {
    localStorage.setItem(INTRO_KEY, "1");
    sessionStorage.setItem(CURTAIN_FLAG, "1");
  } catch {}
  document.documentElement.setAttribute("data-intro-seen", "");
}

// 처음 온 사람의 첫 화면: 무대 위 짧은 소개 + '시작하기'(로그인) / '먼저 둘러보기'(로그인 없이). 그동안 작품 목록은 뒤에서 받는다.
// 회원·이미 고른 사람에게는 숨긴다 — 첫 페인트 전에는 <html data-member / data-intro-seen> CSS 로(globals.css), 로그인 확인 뒤에는 여기서
export function HomeIntro() {
  const { user, ready } = useAuth();
  if (ready && user) return null;
  return (
    <section className="home-intro relative flex min-h-[calc(100dvh-4rem)] flex-col items-center justify-center overflow-hidden px-6 pb-16 pt-12 text-center">
      <span aria-hidden className="curtain-valance absolute inset-x-0 top-0 h-3" />
      {/* 무대 조명: 위에서 내려오는 은은한 빛 */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[70%] bg-[radial-gradient(ellipse_50%_80%_at_50%_0%,color-mix(in_srgb,var(--foreground)_9%,transparent),transparent)]"
      />
      <div className="relative flex max-w-3xl flex-col items-center">
        <h1 className="text-balance text-3xl font-bold leading-tight tracking-tight @3xl:text-5xl">
          영화·뮤지컬·연극의 흥행에 투자하는 모의 주식시장
        </h1>
        <p className="mt-4 max-w-[46ch] text-pretty text-base leading-relaxed text-muted @3xl:text-lg">
          박스오피스와 예매율이 오르면 작품 가치도 올라요. 가상 투자금 {MAN}만 원으로, 진짜 돈 없이 시작해 보세요.
        </p>
        <div className="mt-8 flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          <Link
            href="/login?next=/"
            onClick={choose}
            className="rounded-full bg-accent px-7 py-3.5 text-base font-semibold text-background hover:opacity-90"
          >
            {MAN}만 원으로 시작하기
          </Link>
          <button
            type="button"
            onClick={() => {
              choose();
              window.dispatchEvent(new Event(CURTAIN_EVENT));
              window.scrollTo({ top: 0 });
            }}
            className="rounded-full border border-foreground/20 px-7 py-3.5 text-base font-medium hover:bg-foreground/[0.06]"
          >
            먼저 둘러보기
          </button>
        </div>
        <p className="mt-10 text-sm leading-relaxed text-muted">
          실제 박스오피스·예매 순위를 따라 움직여요 · 거래하면 티켓을, 막을 내리면 커튼콜을 받아요
        </p>
      </div>
    </section>
  );
}
