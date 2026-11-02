"use client";

import Link from "next/link";
import { useAuth } from "@/app/lib/auth-context";
import { SEED_CASH } from "@/app/lib/data";
import { groupDigits } from "@/app/lib/format";

const MAN = groupDigits(SEED_CASH / 10_000); // "1,000"

// 처음 온 사람에게 홈 맨 위에서: 무슨 곳인지 한 줄 + 시작하기.
// 회원에게는 숨긴다 — 첫 페인트 전에는 <html data-member> CSS 로(globals.css), 로그인 확인 뒤에는 여기서
export function HomeIntro() {
  const { user, ready } = useAuth();
  if (ready && user) return null;
  return (
    <section className="home-intro mx-auto w-full max-w-[1600px] px-4 pt-8 sm:px-8">
      <h1 className="max-w-[22ch] text-2xl font-bold leading-snug tracking-tight text-balance @3xl:text-3xl">
        영화·뮤지컬·연극의 흥행에 투자하는 모의 주식시장
      </h1>
      <p className="mt-2 max-w-[60ch] text-[15px] leading-relaxed text-muted">
        박스오피스와 예매율이 오르면 작품 가치도 올라요. 가상 투자금 {MAN}만 원으로, 진짜 돈 없이 시작해 보세요.
      </p>
      <div className="mt-5 flex flex-wrap gap-2">
        <Link href="/login?next=/" className="rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-background hover:opacity-90">
          {MAN}만 원으로 시작하기
        </Link>
        <Link href="/explore" className="rounded-full border border-foreground/15 px-5 py-2.5 text-sm font-medium hover:bg-foreground/[0.06]">
          작품 둘러보기
        </Link>
      </div>
    </section>
  );
}
