"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronUp } from "lucide-react";

// 패밀리 사이트: 누르면 버튼 위로 목록이 펼쳐진다 (푸터 맨 아래라 아래로 펼치면 화면을 벗어난다)
const SITES: { href: string; label: string }[] = [
  { href: "https://oneclickai.co.kr", label: "원클릭에이아이" },
  { href: "https://detourai.co.kr", label: "detourai.co.kr" },
  { href: "https://itcert-study.kr", label: "itcert-study.kr" },
  { href: "https://refrirecipe.kr", label: "refrirecipe.kr" },
  { href: "https://meowbow.co.kr", label: "meowbow.co.kr" },
  { href: "https://zombisurvival.com", label: "zombisurvival.com" },
  { href: "https://pianote.kr", label: "pianote.kr" },
  { href: "https://internetmuseum.kr", label: "internetmuseum.kr" },
  { href: "https://msgcase.kr", label: "msgcase.kr" },
  { href: "https://giftfinder.kr", label: "giftfinder.kr" },
  { href: "https://capsulepop.co.kr", label: "capsulepop.co.kr" },
  { href: "https://whereto.co.kr", label: "whereto.co.kr" },
  { href: "https://www.salarytinythief.com/", label: "salarytinythief.com" },
  { href: "https://www.seeunext.co.kr/", label: "seeunext.co.kr" },
  { href: "https://bcourse.co.kr", label: "bcourse.co.kr" },
  { href: "https://www.goblin-suriver.kr/", label: "goblin-suriver.kr" },
  { href: "https://tripdart.kr", label: "tripdart.kr" },
  { href: "https://lasttrain.kr", label: "lasttrain.kr" },
  { href: "https://nutrivida.kr", label: "nutrivida.kr" },
  { href: "https://1q2w3e4r5t.com", label: "1q2w3e4r5t.com" },
  { href: "https://www.carryaout.co.kr/", label: "carryaout.co.kr" },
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
        className="hit-44 flex h-9 items-center gap-1.5 rounded-full border border-foreground/15 px-4 text-xs font-semibold tracking-wide hover:bg-foreground/[0.06]"
      >
        FAMILY SITE
        <ChevronUp className={`h-3.5 w-3.5 transition-transform ${open ? "" : "rotate-180"}`} aria-hidden />
      </button>

      {open && (
        <ul
          role="menu"
          aria-label="패밀리 사이트"
          className="absolute bottom-full right-0 z-30 mb-2 max-h-72 w-56 overflow-y-auto rounded-2xl border border-foreground/10 bg-background p-1.5"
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
