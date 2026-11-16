"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, NotebookPen, TrendingUp } from "lucide-react";
import { SECTIONS, sectionOf } from "@/app/lib/section";

const ICON = { home: Home, market: TrendingUp, diary: NotebookPen };

// 맨 위 구역 탭: 뮤즈닷컴(첫 화면) · 증권 · 다이어리. 머리글 위에 얇게 두고 스크롤하면 같이 올라간다 (붙어 다니는 건 머리글만)
export function SectionBar() {
  const section = sectionOf(usePathname());
  return (
    <nav aria-label="서비스" className="intro-hide @container border-b border-foreground/10 bg-foreground/[0.02]">
      <ul className="mx-auto flex h-10 w-full max-w-[1600px] items-stretch gap-1 px-2 text-sm @3xl:px-6">
        {SECTIONS.map((s) => {
          const on = s.key === section;
          const Icon = ICON[s.key];
          return (
            <li key={s.key} className="flex">
              <Link
                href={s.href}
                aria-current={on ? "true" : undefined}
                className={`relative flex items-center gap-1.5 px-3 ${on ? "font-bold text-foreground" : "font-medium text-muted hover:text-foreground"}`}
              >
                <Icon className="h-4 w-4" strokeWidth={on ? 2.5 : 2} aria-hidden />
                {s.label}
                {/* 지금 구역: 굵기 + 아래 막대 (색만으로 구분하지 않게) */}
                {on && <span aria-hidden className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-foreground" />}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
