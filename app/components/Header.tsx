"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BookOpen, Clapperboard, Search } from "lucide-react";
import { useAuth } from "@/app/lib/auth-context";
import { useMarket } from "@/app/lib/market";
import { changeRate, matchQuery, matchReason } from "@/app/lib/explore";
import { CATEGORY_COLOR } from "@/app/lib/data";
import { pct } from "@/app/lib/format";
import { ThemeToggle } from "@/app/theme-toggle";

const NAV = [
  { href: "/", label: "홈" },
  { href: "/explore", label: "작품 둘러보기" },
  { href: "/portfolio", label: "내 계좌" },
];

export function Header() {
  const pathname = usePathname();
  const { user, ready } = useAuth();
  const onLogin = pathname.startsWith("/login");

  return (
    <header className="sticky top-0 z-20 border-b border-foreground/10 bg-background/80 backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-[1600px] items-center gap-8 px-8">
        <Link href="/" className="flex items-center gap-1.5 text-lg font-extrabold tracking-tight">
          <Clapperboard className="h-5 w-5" />
          MUSTOCK
        </Link>
        <nav className="flex items-center gap-6 text-[15px]">
          {NAV.map((n) => {
            const active = n.href === "/" ? pathname === "/" : pathname.startsWith(n.href);
            return (
              <Link
                key={n.href}
                href={n.href}
                className={
                  active ? "font-bold text-foreground" : "text-muted hover:text-foreground"
                }
              >
                {n.label}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <HeaderSearch />
          <Link
            href="/guide"
            title="용어 사전"
            aria-label="용어 사전"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-foreground/10 text-muted hover:bg-accent/10 hover:text-foreground"
          >
            <BookOpen className="h-4 w-4" />
          </Link>
          <ThemeToggle />
          {ready && user && (
            <Link
              href="/account"
              className="flex h-9 items-center gap-1.5 rounded-full border border-foreground/10 pl-1 pr-3 text-sm hover:bg-accent/10"
              title="내 계정"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent/15 text-xs font-bold">
                {user.name.slice(0, 1)}
              </span>
              <span className="max-w-24 truncate">{user.name}</span>
            </Link>
          )}
          {ready && !user && !onLogin && (
            <Link
              href={`/login?next=${encodeURIComponent(pathname)}`}
              className="rounded-full bg-accent px-4 py-2 text-sm font-semibold text-background hover:opacity-90"
            >
              로그인
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

// 작품명·배우·감독·제작사로 검색: 항목을 고르면 작품 상세, Enter 는 전체 결과(작품 둘러보기)
function HeaderSearch() {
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
    router.push(path);
  }

  return (
    <div className="relative">
      <label className="flex h-10 w-[340px] items-center gap-2 rounded-full bg-foreground/[0.06] px-4 text-sm focus-within:ring-2 focus-within:ring-foreground/15">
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
            if (e.key === "Escape") setOpen(false);
          }}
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
                        rate >= 0 ? "text-red-600" : "text-blue-600"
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
            <li className="border-t border-foreground/10 px-4 pb-1 pt-2 text-[11px] text-muted">
              Enter 를 누르면 전체 결과를 필터와 함께 볼 수 있어요
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
