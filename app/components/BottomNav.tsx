"use client";

import { Fragment, useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, CalendarDays, ChartNoAxesColumn, Gift, Headset, Home, Library, Megaphone, MoreHorizontal, Newspaper, NotebookPen, Plus, TrendingUp, Wallet, X, Flower2 } from "lucide-react";
import { Sheet } from "./Sheet";
import { useCheckinDue } from "./Header";
import { LevelChip } from "./LevelBadge";
import { DIARY_NEW_EVENT, isNavOn, sectionOf } from "@/app/lib/section";

// '둘러보기'(/explore)는 메뉴·링크에서 숨겼다 — 화면은 남아 위 검색창 결과로만 쓴다
const TABS = [
  { href: "/stock", label: "증권 홈", Icon: TrendingUp }, // 위 구역 탭의 '뮤즈닷컴(집)'과 헷갈리지 않게
  { href: "/news", label: "작품 소식", Icon: Newspaper }, // 피드가 있던 자리 (피드·관객 토론은 뺐다)
  { href: "/wreaths", label: "화환 순위", Icon: Flower2 }, // 수익률 랭킹이 있던 자리 — 더보기 밖으로
  { href: "/portfolio", label: "내 계좌", Icon: Wallet },
];

// 두 구역이 같이 쓰는 화면
const SHARED_MORE = [
  { href: "/notices", label: "공지사항", Icon: Megaphone },
  { href: "/guide", label: "이용 안내", Icon: BookOpen },
  { href: "/support", label: "고객센터", Icon: Headset },
];

const MORE = [
  { href: "/events", label: "이벤트", Icon: Gift },
  ...SHARED_MORE,
];

// 뮤즈닷컴 첫 화면: 첫 화면 · 뮤즈증권 · 뮤즈다이어리 + 더보기
const HOME_TABS = [
  { href: "/", label: "뮤즈닷컴", Icon: Home },
  { href: "/stock", label: "증권", Icon: TrendingUp },
  { href: "/diary", label: "다이어리", Icon: NotebookPen },
];

// 다이어리 구역: 내 일지 · 달력 · (가운데) 기록 · 작품별 + 더보기
const DIARY_TABS = [
  { href: "/diary", label: "내 일지", Icon: NotebookPen },
  { href: "/diary/calendar", label: "달력", Icon: CalendarDays },
  { href: "/diary/works", label: "작품별", Icon: Library },
];

// 폰 하단 탭 바: 엄지가 닿는 곳에 자주 가는 곳(증권 4곳·뮤즈닷컴 3곳·다이어리 4곳) + 더보기 (머리글의 가로 메뉴는 폰에서 숨긴다).
// 다이어리 구역에서는 다이어리 탭으로 바뀐다 (가운데 '기록'은 기록하기 시트를 연다).
// 작품 상세는 하단에 주문 바가 있어서 그리지 않는다
// 이용 안내·고객센터처럼 두 서비스가 같이 쓰는 화면에서는 직전에 쓰던 서비스의 하단 탭을 그대로 (탭이 갑자기 바뀌지 않게)
const LAST_KEY = "mustock.lastSection";
const readLast = () => {
  try {
    return sessionStorage.getItem(LAST_KEY);
  } catch {
    return null;
  }
};
const noSubscribe = () => () => {};

export function BottomNav() {
  const pathname = usePathname();
  const here = sectionOf(pathname);
  const last = useSyncExternalStore(noSubscribe, readLast, () => null);
  useEffect(() => {
    if (here === "home") return;
    try {
      sessionStorage.setItem(LAST_KEY, here);
    } catch {}
  }, [here]);
  const checkinDue = useCheckinDue();
  const [more, setMore] = useState(false);
  const [openedAt, setOpenedAt] = useState(pathname);
  if (openedAt !== pathname) {
    setOpenedAt(pathname);
    setMore(false);
  }
  if (pathname.startsWith("/listing/")) return null;

  const section = here === "home" && pathname !== "/" && (last === "market" || last === "diary") ? last : here;
  const diary = section === "diary";
  const inDiary = pathname === "/diary" || pathname.startsWith("/diary/");
  const recordIcon = (
    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent text-background">
      <Plus className="h-4 w-4" strokeWidth={2.5} aria-hidden />
    </span>
  );
  const tabs = diary ? DIARY_TABS : section === "home" ? HOME_TABS : TABS;
  // 다이어리 더보기: 연말 결산(하단 탭에 자리가 없어서) + 같이 쓰는 화면
  const moreItems = section === "market" ? MORE : diary ? [{ href: "/diary/book", label: "티켓북", Icon: BookOpen }, { href: "/diary/recap", label: "연말 결산", Icon: ChartNoAxesColumn }, ...SHARED_MORE] : SHARED_MORE;
  const isOn = (href: string) => isNavOn(pathname, href);
  const moreOn = moreItems.some((m) => isOn(m.href));
  const moreDot = checkinDue && section === "market"; // 출석(이벤트)은 증권 구역 메뉴에만 있다
  // 지금 있는 탭: 색에 더해 굵기로도 (색만으로 구분하지 않게)
  const tabClass = (on: boolean) =>
    `flex h-14 flex-col items-center justify-center gap-0.5 text-xs ${on ? "font-bold text-foreground" : "font-medium text-muted"}`;

  return (
    <>
      <nav
        aria-label="주요 메뉴"
        className={`intro-hide fixed inset-x-0 bottom-0 z-30 grid ${section === "home" ? "grid-cols-4" : "grid-cols-5"} border-t border-foreground/10 bg-background/95 backdrop-blur md:hidden`}
        style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
      >
        {tabs.map(({ href, label, Icon }, i) => {
          const on = isOn(href);
          return (
            <Fragment key={href}>
              {diary && i === 2 &&
                (inDiary ? (
                  <button type="button" onClick={() => window.dispatchEvent(new Event(DIARY_NEW_EVENT))} className={tabClass(false)}>
                    {recordIcon}
                    기록
                  </button>
                ) : (
                  // 기록 창은 /diary 화면들에만 있다 (다이어리 안내 글·공용 화면에서는 내 일지로 가서 시작)
                  <Link href="/diary" className={tabClass(false)}>
                    {recordIcon}
                    기록
                  </Link>
                ))}
              <Link href={href} aria-current={on ? "page" : undefined} className={tabClass(on)}>
                <Icon className="h-5 w-5" strokeWidth={on ? 2.5 : 2} />
                {label}
              </Link>
            </Fragment>
          );
        })}
        <button type="button" onClick={() => setMore(true)} aria-haspopup="dialog" className={tabClass(moreOn)}>
          <span className="relative">
            <MoreHorizontal className="h-5 w-5" strokeWidth={moreOn ? 2.5 : 2} />
            {moreDot && <span aria-label="오늘 출석 전" className="absolute -right-1 top-0 h-1.5 w-1.5 rounded-full bg-red-500" />}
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
                {/* 폰에선 머리글에 레벨 표시가 없어서 여기에 (누르면 수집 탭) — 증권 구역만 */}
                {section === "market" && <LevelChip className="flex" />}
              </div>
              <button type="button" onClick={() => setMore(false)} aria-label="더보기 닫기" className="hit-44 -mr-2 rounded-lg p-2 text-muted hover:text-foreground">
                <X className="h-5 w-5" />
              </button>
            </div>
            <ul className="mt-2 grid grid-cols-3 gap-2">
              {moreItems.map(({ href, label, Icon }) => {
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
