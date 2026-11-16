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

// 처음 온 사람의 첫 화면 = 닫힌 막. 막 위에 짧은 소개와 '시작하기'(로그인), 글자 링크 '먼저 둘러보기'.
// 고르면 같은 자리의 막(HomeStage)이 그대로 열리며 메인이 나온다 — 그동안 작품 목록은 뒤에서 받는다.
// 소개 동안 머리글 메뉴·하단 탭 등은 숨긴다(globals.css .intro-hide). 회원·이미 고른 사람에게는 처음부터 숨긴다
export function HomeIntro() {
  const { user, ready } = useAuth();
  if (ready && user) return null;
  return (
    <section className="home-intro relative flex min-h-[calc(100dvh-4rem)] flex-col items-center justify-center overflow-hidden px-6 py-16 text-center text-white">
      <span aria-hidden className="curtain stage-l" />
      <span aria-hidden className="curtain stage-r" />
      <span aria-hidden className="curtain-valance absolute inset-x-0 top-0 h-3" />
      {/* 막 가운데 은은한 조명: 글자가 막 무늬에 묻히지 않게 */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 z-[3] bg-[radial-gradient(ellipse_45%_55%_at_50%_50%,rgb(0_0_0/0.45),transparent)]"
      />
      <div className="relative z-[4] flex max-w-3xl flex-col items-center">
        <h1 className="text-balance text-3xl font-bold leading-tight tracking-tight @3xl:text-5xl">
          영화·뮤지컬·연극의 흥행에 투자하는 모의 주식시장
        </h1>
        <p className="mt-4 max-w-[44ch] text-pretty text-base leading-relaxed text-white/85 @3xl:text-lg">
          박스오피스와 예매율이 오르면 작품 가치도 올라요. 가상 투자금 {MAN}만 원으로, 진짜 돈 없이 시작해 보세요.
        </p>
        <Link
          href="/login?next=/stock"
          onClick={choose}
          className="mt-8 w-full rounded-full bg-white px-8 py-4 text-base font-bold text-red-950 shadow-lg hover:bg-white/90 sm:w-auto"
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
          className="mt-4 rounded-full px-4 py-2 text-sm font-medium text-white/85 underline underline-offset-4 hover:text-white"
        >
          로그인 없이 먼저 둘러보기
        </button>
      </div>
    </section>
  );
}
