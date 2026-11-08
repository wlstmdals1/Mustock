"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, Compass, Gift, Headset, Home, Megaphone, MessageCircle, MoreHorizontal, Newspaper, Trophy, Wallet, X } from "lucide-react";
import { Sheet } from "./Sheet";
import { useCheckinDue } from "./Header";
import { LevelChip } from "./LevelBadge";

const TABS = [
  { href: "/", label: "홈", Icon: Home },
  { href: "/explore", label: "둘러보기", Icon: Compass },
  { href: "/feed", label: "피드", Icon: MessageCircle },
  { href: "/portfolio", label: "내 계좌", Icon: Wallet },
];

const MORE = [
  { href: "/news", label: "작품 소식", Icon: Newspaper },
  { href: "/ranking", label: "랭킹", Icon: Trophy },
  { href: "/events", label: "이벤트", Icon: Gift },
  { href: "/notices", label: "공지사항", Icon: Megaphone },
  { href: "/guide", label: "이용 안내", Icon: BookOpen },
  { href: "/support", label: "고객센터", Icon: Headset },
];

// 폰 하단 탭 바: 엄지가 닿는 곳에 자주 가는 4곳 + 더보기 (머리글의 가로 메뉴는 폰에서 숨긴다).
// 작품 상세는 하단에 주문 바가 있어서 그리지 않는다
export function BottomNav() {
  const pathname = usePathname();
  const checkinDue = useCheckinDue();
  const [more, setMore] = useState(false);
  const [openedAt, setOpenedAt] = useState(pathname);
  if (openedAt !== pathname) {
    setOpenedAt(pathname);
    setMore(false);
  }
  if (pathname.startsWith("/listing/")) return null;

  const isOn = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
  const moreOn = MORE.some((m) => isOn(m.href));
  // 지금 있는 탭: 색에 더해 굵기로도 (색만으로 구분하지 않게)
  const tabClass = (on: boolean) =>
    `flex h-14 flex-col items-center justify-center gap-0.5 text-xs ${on ? "font-bold text-foreground" : "font-medium text-muted"}`;

  return (
    <>
      <nav
        aria-label="주요 메뉴"
        className="intro-hide fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-foreground/10 bg-background/95 backdrop-blur md:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
      >
        {TABS.map(({ href, label, Icon }) => {
          const on = isOn(href);
          return (
            <Link key={href} href={href} aria-current={on ? "page" : undefined} className={tabClass(on)}>
              <Icon className="h-5 w-5" strokeWidth={on ? 2.5 : 2} />
              {label}
            </Link>
          );
        })}
        <button type="button" onClick={() => setMore(true)} aria-haspopup="dialog" className={tabClass(moreOn)}>
          <span className="relative">
            <MoreHorizontal className="h-5 w-5" strokeWidth={moreOn ? 2.5 : 2} />
            {checkinDue && <span aria-label="오늘 출석 전" className="absolute -right-1 top-0 h-1.5 w-1.5 rounded-full bg-red-500" />}
          </span>
          더보기
        </button>
      </nav>

      {more && (
        <Sheet label="더보기 메뉴" onClose={() => setMore(false)}>
          <div className="rounded-t-2xl bg-background px-4 pb-4 pt-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h2 className="font-bold">더보기</h2>
                {/* 폰에선 머리글에 레벨 표시가 없어서 여기에 (누르면 수집 탭) */}
                <LevelChip className="flex" />
              </div>
              <button type="button" onClick={() => setMore(false)} aria-label="더보기 닫기" className="hit-44 -mr-2 rounded-lg p-2 text-muted hover:text-foreground">
                <X className="h-5 w-5" />
              </button>
            </div>
            <ul className="mt-2 grid grid-cols-3 gap-2">
              {MORE.map(({ href, label, Icon }) => {
                const on = isOn(href);
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      aria-current={on ? "page" : undefined}
                      className={`flex flex-col items-center gap-1.5 rounded-xl py-3.5 text-sm ${
                        on ? "bg-foreground/[0.08] font-bold" : "bg-foreground/[0.04] font-medium hover:bg-foreground/[0.07]"
                      }`}
                    >
                      <span className="relative">
                        <Icon className="h-5 w-5" />
                        {href === "/events" && checkinDue && (
                          <span aria-label="오늘 출석 전" className="absolute -right-1.5 -top-0.5 h-1.5 w-1.5 rounded-full bg-red-500" />
                        )}
                      </span>
                      {label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </Sheet>
      )}
    </>
  );
}
