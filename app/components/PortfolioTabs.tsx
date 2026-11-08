"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMarket } from "@/app/lib/market";

// 내 계좌 탭: 자산(돈) / 수집(레벨·티켓·포스터 카드·배지·칭호). 메뉴를 늘리지 않고 내 계좌 안에서 나눈다
// 수집 탭을 연 뒤에 새 카드가 생기면 '수집' 옆에 점 (본 카드 수는 이 브라우저에만 기억 — 다른 기기에선 점이 한 번 더 보일 수 있다)
const SEEN_KEY = "mustock.cards.seen";

export function PortfolioTabs() {
  const pathname = usePathname();
  const { cards, ready } = useMarket();
  const count = Object.keys(cards).length;
  const onCollection = pathname.startsWith("/portfolio/collection");
  // 탭은 화면마다 새로 그려져서, 처음 그릴 때 읽은 값이면 된다 (처음이면 0 → 모은 카드가 있으면 점)
  const [seen] = useState<number | null>(() => {
    try {
      return typeof window === "undefined" ? null : Number(localStorage.getItem(SEEN_KEY) ?? 0);
    } catch {
      return null;
    }
  });
  useEffect(() => {
    if (!ready || !onCollection) return;
    try {
      localStorage.setItem(SEEN_KEY, String(count));
    } catch {}
  }, [ready, onCollection, count]);

  const tabs = [
    { href: "/portfolio", label: "자산", on: !onCollection },
    { href: "/portfolio/collection", label: "수집", on: onCollection, dot: ready && !onCollection && seen !== null && count > seen },
  ];
  return (
    <nav aria-label="내 계좌" className="mb-6 grid grid-cols-2 rounded-xl bg-foreground/[0.05] p-1 sm:max-w-xs">
      {tabs.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={t.on ? "page" : undefined}
          className={`flex min-h-10 items-center justify-center gap-1.5 rounded-lg text-sm font-semibold pointer-coarse:min-h-11 ${
            t.on ? "bg-background text-foreground shadow-[inset_0_1px_0_rgb(255_255_255/0.06)]" : "text-muted hover:text-foreground"
          }`}
        >
          {t.label}
          {t.dot && (
            <span className="h-1.5 w-1.5 rounded-full bg-warn">
              <span className="sr-only">새 카드</span>
            </span>
          )}
        </Link>
      ))}
    </nav>
  );
}
