"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BookOpen, ChevronDown, Headset, Megaphone, Search, ShieldCheck, X } from "lucide-react";
import { Logo } from "./Logo";
import { AlertBell } from "./AlertBell";
import { LevelChip } from "./LevelBadge";
import { useAuth } from "@/app/lib/auth-context";
import { useUnreadNotices } from "@/app/lib/notices";
import { useMarket } from "@/app/lib/market";
import { changeRate, matchQuery, matchReason } from "@/app/lib/explore";
import { CATEGORY_COLOR } from "@/app/lib/data";
import { pct } from "@/app/lib/format";
import { useKstToday } from "@/app/lib/today";
import { signClass } from "./ChangeBadge";
import { DIARY_NAV, isNavOn, SECTIONS, sectionOf } from "@/app/lib/section";

// '작품 둘러보기'(/explore)는 메뉴·링크에서 숨겼다 — 화면은 남아 검색창 결과로만 쓴다
const NAV = [
  { href: "/stock", label: "홈" },
  { href: "/portfolio", label: "내 계좌" },
  { href: "/news", label: "작품 소식" },
  { href: "/wreaths", label: "화환 순위" }, // 수익률 랭킹이 있던 자리 — 더보기 밖으로
];
// 넓은 머리글에서는 '더보기' 아래로, 좁은 머리글(작품 화면의 옆으로 넘기는 메뉴 줄)에서는 그대로 이어서
// 두 구역이 같이 쓰는 화면
const SHARED_MORE = [
  { href: "/notices", label: "공지사항" },
  { href: "/guide", label: "이용 안내" },
  { href: "/support", label: "고객센터" },
];
const MORE = [{ href: "/events", label: "이벤트" }, ...SHARED_MORE];
const isOn = isNavOn;

// 로그인했는데 오늘 아직 출석 안 했으면 '이벤트'에 빨간 점 (머리글 메뉴·폰 하단 탭 바)
export function useCheckinDue(): boolean {
  const { user } = useAuth();
  const { ready, checkin } = useMarket();
  const today = useKstToday();
  return Boolean(user) && ready && checkin?.last !== today;
}

export function Header() {
  const pathname = usePathname();
  const { user, ready } = useAuth();
  const onLogin = pathname.startsWith("/login");
  const unread = useUnreadNotices() && Boolean(user);
  const checkinDue = useCheckinDue();
  // 구역마다 메뉴·로고 이름이 다르다. 작품 검색·레벨·가격 알림은 증권 기능이라 뮤즈닷컴 첫 화면·다이어리에서는 숨긴다
  const section = sectionOf(pathname);
  const diary = section !== "market"; // 증권 기능을 숨기는 구역 (뮤즈닷컴 첫 화면 · 다이어리)
  const home = SECTIONS.find((s) => s.key === section)!;
  // 뮤즈닷컴 화면: 서비스 링크는 맨 위 구역 탭에 있으니 머리글에는 같이 쓰는 화면(공지·이용 안내·고객센터)을 바로 (더보기 없이)
  // 다이어리는 메뉴 4개 + 더보기 (티켓북이 들어오며 6개가 됐다 — 철마다 쓰는 연말 결산은 더보기 맨 위로, 내 일지 요약 카드에도 바로가기)
  const RECAP = DIARY_NAV.filter((n) => n.href === "/diary/recap");
  const nav = section === "diary" ? DIARY_NAV.filter((n) => n.href !== "/diary/recap") : section === "home" ? SHARED_MORE : NAV;
  const more = section === "home" ? [] : section === "diary" ? [...RECAP, ...SHARED_MORE] : MORE;
  // 좁은 헤더에서 펼친 검색창 (다른 화면으로 가면 닫는다)
  const [searching, setSearching] = useState(false);
  const [searchedAt, setSearchedAt] = useState(pathname);
  if (searchedAt !== pathname) {
    setSearchedAt(pathname);
    setSearching(false);
  }

  return (
    <header className="@container sticky top-0 z-20 border-b border-foreground/10 bg-background/80 backdrop-blur">
      {/* 배치는 화면이 아니라 헤더 폭 기준 (사이드 탭을 펼쳐 좁아져도 넘치지 않게)
          헤더 768px 미만: 첫 줄 로고·버튼, 둘째 줄 메뉴 / 1152px 이상: 긴 검색창·내 이름 */}
      <div className="mx-auto flex w-full max-w-[1600px] flex-wrap items-center gap-x-4 px-4 @3xl:h-16 @3xl:flex-nowrap @3xl:gap-8 @3xl:px-8">
        <Link href={home.href} className="flex h-14 shrink-0 items-center gap-1.5 text-lg font-extrabold tracking-tight @3xl:h-auto @3xl:gap-2 @3xl:text-[26px]">
          {/* 로고 높이 = 제목 글자 높이 (글자 크기를 바꾸면 로고도 따라 바뀐다) */}
          <Logo className="h-[0.96em] w-[1.3em] translate-y-[0.04em] @3xl:translate-y-0" />
          {home.brand}
        </Link>
        {/* 한글이 줄 상자 안에서 살짝 위에 그려져서, 제목과 같은 높이(헤더 가운데)로 조금 내린다 */}
        {/* 폰에서는 메뉴가 화면보다 길어 옆으로 밀어서 본다 (넘친 메뉴가 페이지 전체를 가로로 늘리지 않게).
            오른쪽 끝을 흐리게 해서 메뉴가 더 있다는 걸 보여 준다. 폰에서는 하단 탭 바(BottomNav)가 대신한다.
            탭 바가 없는 작품 화면에서도 띄우지 않는다 (제목 위를 메뉴 10개가 차지했다 — 나갈 때는 ‹ 뒤로·로고) */}
        <nav className={`intro-hide order-last -mx-4 h-10 w-[calc(100%+2rem)] hidden md:flex translate-y-[0.05em] items-center gap-5 overflow-x-auto whitespace-nowrap px-4 text-sm [mask-image:linear-gradient(to_right,#000_calc(100%-2.5rem),transparent)] [scrollbar-width:none] @3xl:order-none @3xl:mx-0 @3xl:h-auto @3xl:w-auto @3xl:gap-6 @3xl:overflow-visible @3xl:px-0 @3xl:text-[15px] @3xl:[mask-image:none]`}>
          {[...nav, ...more].map((n) => {
            const active = isOn(pathname, n.href);
            return (
              <Link
                key={n.href}
                href={n.href}
                aria-current={active ? "page" : undefined}
                className={`flex h-full shrink-0 items-center ${more.includes(n) ? "@3xl:hidden" : ""} ${active ? "font-bold text-foreground" : "text-muted hover:text-foreground"}`}
              >
                <span className="relative">
                  {n.label}
                  {((n.href === "/events" && checkinDue) || (n.href === "/notices" && unread)) && (
                    <span aria-label={n.href === "/events" ? "오늘 출석 전" : "새 공지 있음"} className="absolute -right-2 top-0 h-1.5 w-1.5 rounded-full bg-red-500" />
                  )}
                </span>
              </Link>
            );
          })}
          <MoreMenu items={more} pathname={pathname} checkinDue={checkinDue} unread={unread} />
        </nav>

        <div className="ml-auto flex items-center gap-1.5 @3xl:gap-2">
          {!diary && (
            <div className="intro-hide hidden @6xl:block">
              <HeaderSearch />
            </div>
          )}
          {/* 좁은 헤더(폰·태블릿): 긴 검색창 대신 버튼 — 누르면 헤더 아래에 검색창을 펼친다 */}
          {!diary && <button
            type="button"
            onClick={() => setSearching((v) => !v)}
            aria-label={searching ? "검색 닫기" : "작품 검색"}
            aria-expanded={searching}
            className="intro-hide hit-44 flex h-8 w-8 items-center justify-center rounded-full border border-foreground/10 text-muted hover:bg-accent/10 hover:text-foreground @6xl:hidden"
          >
            {searching ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
          </button>}
          {/* 공지사항: 마지막으로 본 뒤 새 공지가 올라오면 빨간 점 */}
          <Link
            href="/notices"
            title={unread ? "공지사항 · 새 공지가 있어요" : "공지사항"}
            aria-label={unread ? "공지사항, 새 공지 있음" : "공지사항"}
            className={`intro-hide hit-44 flex h-8 w-8 items-center justify-center rounded-full border border-foreground/10 hover:bg-accent/10 hover:text-foreground @3xl:hidden ${
              pathname.startsWith("/notices") ? "bg-accent/10 text-foreground" : "text-muted"
            }`}
          >
            <Megaphone className="h-4 w-4" />
            {unread && (
              <span aria-hidden className="absolute right-0 top-0 h-2.5 w-2.5 rounded-full bg-red-500 ring-2 ring-background" />
            )}
          </Link>
          {!diary && <LevelChip />}
          {!diary && ready && user && <AlertBell />}
          <Link
            href="/guide"
            title="이용 안내"
            aria-label="이용 안내"
            className="intro-hide hidden h-8 w-8 items-center justify-center rounded-full border border-foreground/10 text-muted hover:bg-accent/10 hover:text-foreground @md:flex @3xl:hidden"
          >
            <BookOpen className="h-4 w-4" />
          </Link>
          <Link
            href="/support"
            title="고객센터"
            aria-label="고객센터"
            className={`intro-hide hidden h-8 w-8 items-center justify-center rounded-full border border-foreground/10 hover:bg-accent/10 hover:text-foreground @md:flex @3xl:hidden ${
              pathname.startsWith("/support") ? "bg-accent/10 text-foreground" : "text-muted"
            }`}
          >
            <Headset className="h-4 w-4" />
          </Link>
          {user?.admin && (
            <Link
              href="/admin"
              title="관리자"
              aria-label="관리자"
              className="hit-44 flex h-8 w-8 items-center justify-center rounded-full border border-foreground/10 text-muted hover:bg-accent/10 hover:text-foreground"
            >
              <ShieldCheck className="h-4 w-4" />
            </Link>
          )}
          {ready && user && (
            <Link
              href="/account"
              className="hit-44 flex h-9 items-center gap-1.5 rounded-full border border-foreground/10 p-1 text-sm hover:bg-accent/10 @6xl:pr-3"
              title="내 계정"
            >
              {user.avatar ? (
                // eslint-disable-next-line @next/next/no-img-element -- 직접 올린 사진(data URL) 또는 Google 프로필 사진
                <img src={user.avatar} alt="" className="h-7 w-7 rounded-full object-cover" />
              ) : (
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent/15 text-xs font-bold">
                  {user.name.slice(0, 1)}
                </span>
              )}
              <span className="hidden max-w-24 truncate @6xl:inline">{user.name}</span>
            </Link>
          )}
          {ready && !user && !onLogin && (
            <Link
              href={`/login?next=${encodeURIComponent(pathname)}`}
              className="hit-44 shrink-0 rounded-full bg-accent px-3 py-2 text-sm font-semibold text-background hover:opacity-90 @3xl:px-4"
            >
              로그인
            </Link>
          )}
        </div>
        {searching && !diary && (
          <div className="order-last w-full pb-3 @6xl:hidden">
            <HeaderSearch wide onDone={() => setSearching(false)} />
          </div>
        )}
      </div>
    </header>
  );
}

// 넓은 머리글의 '더보기': 증권은 이벤트·공지·이용 안내·고객센터, 다이어리는 공지·이용 안내·고객센터. 바깥을 누르거나 Esc·다른 화면으로 가면 닫힌다
function MoreMenu({
  items,
  pathname,
  checkinDue,
  unread,
}: {
  items: { href: string; label: string }[];
  pathname: string;
  checkinDue: boolean;
  unread: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [openedAt, setOpenedAt] = useState(pathname);
  const box = useRef<HTMLDivElement>(null);
  if (openedAt !== pathname) {
    setOpenedAt(pathname);
    setOpen(false);
  }
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  const active = items.some((m) => isOn(pathname, m.href));
  const dotOf = (href: string) => (href === "/events" && checkinDue ? "출석 전" : href === "/notices" && unread ? "새 공지" : null);
  if (!items.length) return null; // 뮤즈닷컴 화면은 메뉴를 다 펼쳐 둔다
  return (
    <div ref={box} className="relative hidden h-full @3xl:flex">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="more-menu"
        className={`flex h-full items-center ${active ? "font-bold text-foreground" : "text-muted hover:text-foreground"}`}
      >
        <span className="relative">
          더보기
          {((checkinDue && items.some((m) => m.href === "/events")) || unread) && <span aria-hidden className="absolute -right-2 top-0 h-1.5 w-1.5 rounded-full bg-red-500" />}
        </span>
        <ChevronDown className={`ml-2 h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && (
        <ul id="more-menu" className="absolute left-0 top-full z-30 mt-2 w-44 rounded-xl border border-foreground/10 bg-background p-1 text-sm shadow-xl">
          {items.map((m) => (
            <li key={m.href}>
              <Link
                href={m.href}
                aria-current={isOn(pathname, m.href) ? "page" : undefined}
                className={`flex items-center justify-between rounded-lg px-3 py-2 hover:bg-foreground/[0.06] ${isOn(pathname, m.href) ? "font-semibold" : ""}`}
              >
                {m.label}
                {dotOf(m.href) && <span className="text-xs text-up">{dotOf(m.href)}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// 작품명·배우·감독·제작사로 검색: 항목을 고르면 작품 상세, Enter 는 전체 결과(작품 둘러보기)
// wide: 좁은 헤더에서 펼친 검색창 (폭 가득, 열리자마자 입력, 글자 16px 이라 iOS 가 화면을 확대하지 않는다)
function HeaderSearch({ wide = false, onDone }: { wide?: boolean; onDone?: () => void }) {
  const router = useRouter();
  const { listings, lives } = useMarket();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);

  const results = useMemo(() => {
    if (!q.trim()) return [];
    return listings.filter((l) => lives[l.id] && matchQuery(l, q)).slice(0, 6);
  }, [q, listings, lives]);

  function go(path: string) {
    setOpen(false);
    setQ("");
    onDone?.();
    router.push(path);
  }

  return (
    <div className="relative">
      <label
        className={`flex h-10 items-center gap-2 rounded-full bg-foreground/[0.06] px-4 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent ${
          wide ? "w-full text-base" : "w-[340px] text-sm"
        }`}
      >
        <Search className="h-4 w-4 shrink-0 text-muted" />
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && q.trim()) go(`/explore?q=${encodeURIComponent(q.trim())}`);
            // Esc: 결과 목록이 열려 있으면 목록을, 아니면 펼친 검색창을 닫는다
            if (e.key === "Escape") {
              if (open && q.trim()) setOpen(false);
              else onDone?.();
            }
          }}
          autoFocus={wide}
          placeholder="작품명이나 배우, 감독을 검색하세요"
          aria-label="작품 검색"
          className="w-full bg-transparent outline-none placeholder:text-muted"
        />
      </label>
      {open && q.trim() && (
        <ul className="absolute left-0 right-0 top-12 overflow-hidden rounded-2xl border border-foreground/10 bg-background py-1 shadow-xl">
          {results.length === 0 ? (
            <li className="px-4 py-3 text-sm text-muted">검색 결과가 없어요</li>
          ) : (
            results.map((l) => {
              const rate = changeRate(lives[l.id]);
              const reason = matchReason(l, q);
              return (
                <li key={l.id}>
                  <button
                    type="button"
                    // blur 보다 먼저 선택되도록 mousedown 에서 처리
                    onMouseDown={(e) => {
                      e.preventDefault();
                      go(`/listing/${l.id}`);
                    }}
                    className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-accent/[0.06]"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span
                        role="img"
                        aria-label={l.category}
                        title={l.category}
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: CATEGORY_COLOR[l.category] }}
                      />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold">{l.title}</span>
                        <span className="block truncate text-xs text-muted">
                          {reason ?? [l.category, l.info.director].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                    </span>
                    <span
                      className={`shrink-0 text-xs font-medium tabular-nums ${
                        signClass(rate)
                      }`}
                    >
                      {pct(rate)}
                    </span>
                  </button>
                </li>
              );
            })
          )}
          {results.length > 0 && (
            <li className="border-t border-foreground/10 px-4 pb-1 pt-2 text-xs text-muted">
              Enter 를 누르면 전체 결과를 필터와 함께 볼 수 있어요
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
