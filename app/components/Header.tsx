"use client";

import Link from "next/link";
import { useMarket } from "@/app/lib/market";
import { won } from "@/app/lib/format";
import { ThemeToggle } from "@/app/theme-toggle";

export function Header() {
  const { cash } = useMarket();
  return (
    <header className="sticky top-0 z-20 border-b border-foreground/10 bg-background/80 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4">
        <div className="flex items-center gap-5">
          <Link href="/" className="flex items-center gap-1.5 font-bold tracking-tight">
            <span aria-hidden>🎬</span>
            <span>MUSTOCK</span>
          </Link>
          <nav className="flex items-center gap-4 text-sm text-muted">
            <Link href="/" className="hover:text-foreground">
              시세판
            </Link>
            <Link href="/portfolio" className="hover:text-foreground">
              포트폴리오
            </Link>
          </nav>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/portfolio"
            className="rounded-full border border-foreground/10 px-3 py-1.5 text-sm tabular-nums hover:bg-accent/10"
            title="내 잔고"
          >
            잔고 <span className="font-semibold">{won(cash)}</span>
          </Link>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
