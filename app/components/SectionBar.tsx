"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, NotebookPen, TrendingUp } from "lucide-react";
import { SECTIONS, useSection } from "@/app/lib/section";

const ICON = { home: Home, market: TrendingUp, diary: NotebookPen };

// 맨 위 구역 탭: 뮤즈닷컴(첫 화면) · 증권 · 다이어리. 지금 구역만 채운 알약 모양 (색뿐 아니라 굵기·바탕으로도 구분).
// 머리글 위에 얇게 두고 스크롤하면 같이 올라간다 (붙어 다니는 건 머리글만).
// 좌우 여백은 머리글과 같게(px-4, 넓으면 px-8) 해서 첫 알약이 로고와 같은 줄에서 시작한다
export function SectionBar() {
  const section = useSection(usePathname());
  return (
    <nav aria-label="서비스" className="intro-hide @container border-b border-foreground/10">
      <ul className="mx-auto flex h-11 w-full max-w-[1600px] items-center gap-1 px-4 text-[13px] @3xl:px-8">
        {SECTIONS.map((s) => {
          const on = s.key === section;
          const Icon = ICON[s.key];
          return (
            <li key={s.key}>
              <Link
                href={s.href}
                aria-current={on ? "true" : undefined}
                className={`hit-44 flex h-8 items-center gap-1.5 rounded-full px-3 transition-colors ${
                  on ? "bg-foreground/[0.1] font-semibold text-foreground" : "font-medium text-muted hover:bg-foreground/[0.05] hover:text-foreground"
                }`}
              >
                <Icon className="h-3.5 w-3.5" strokeWidth={on ? 2.5 : 2} aria-hidden />
                {s.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
