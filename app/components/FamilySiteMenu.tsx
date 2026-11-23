"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronUp } from "lucide-react";

// 패밀리 사이트: 누르면 버튼 위로 목록이 펼쳐진다 (푸터 맨 아래라 아래로 펼치면 화면을 벗어난다)
// 이름은 각 사이트가 스스로 붙인 이름(페이지 제목·og:site_name)을 짧게
const SITES: { href: string; label: string }[] = [
  { href: "https://oneclickai.co.kr", label: "원클릭에이아이" },
  { href: "https://detourai.co.kr", label: "DETOUR AI" },
  { href: "https://itcert-study.kr", label: "Study License" },
  { href: "https://refrirecipe.kr", label: "냉장고 퍼먹기" },
  { href: "https://meowbow.co.kr", label: "랜선펫파크" },
  { href: "https://zombisurvival.com", label: "Z-DAY" },
  { href: "https://pianote.kr", label: "Pianote" },
  { href: "https://internetmuseum.kr", label: "사라진 인터넷 박물관" },
  { href: "https://msgcase.kr", label: "메시지 탐정" },
  { href: "https://giftfinder.kr", label: "GiftFinder" },
  { href: "https://capsulepop.co.kr", label: "캡슐팝" },
  { href: "https://whereto.co.kr", label: "WHERE TO?" },
  { href: "https://www.salarytinythief.com/", label: "월급 좀도둑" },
  { href: "https://www.seeunext.co.kr/", label: "화장실지도" },
  { href: "https://bcourse.co.kr", label: "B - Course" },
  { href: "https://www.goblin-suriver.kr/", label: "팬더스" },
  { href: "https://tripdart.kr", label: "국내여행 어디로 갈까?" },
  { href: "https://lasttrain.kr", label: "빅캣" },
  { href: "https://nutrivida.kr", label: "뉴트리비다" },
  { href: "https://1q2w3e4r5t.com", label: "우리 강아지 행복하개?" },
  { href: "https://www.carryaout.co.kr/", label: "오늘 저녁 뭐 먹지" },
];

export function FamilySiteMenu() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent) {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="true"
        className="hit-44 flex h-9 items-center gap-1.5 rounded-full border border-foreground/15 px-4 text-xs font-semibold hover:bg-foreground/[0.06]"
      >
        패밀리 사이트
        <ChevronUp className={`h-3.5 w-3.5 transition-transform ${open ? "" : "rotate-180"}`} aria-hidden />
      </button>

      {open && (
        <ul
          role="menu"
          aria-label="패밀리 사이트"
          className="absolute bottom-full left-0 z-30 mb-2 max-h-72 w-56 overflow-y-auto rounded-2xl border border-foreground/10 bg-background p-1.5"
        >
          {SITES.map((s) => (
            <li key={s.href} role="none">
              <a
                role="menuitem"
                href={s.href}
                target="_blank"
                rel="noopener noreferrer"
                className="block truncate rounded-lg px-3 py-2 text-sm text-muted hover:bg-foreground/[0.06] hover:text-foreground"
              >
                {s.label}
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
