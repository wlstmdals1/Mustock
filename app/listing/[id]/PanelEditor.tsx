"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, LayoutGrid } from "lucide-react";
import { CLOSABLE_PANELS, usePanelPrefs } from "@/app/lib/panel-prefs";

// 넓은 본문에서 자세한 창(대기 주문·거래 기록·주문 내역)을 한 번에 켜고 끄는 버튼.
// 켠 뒤에도 '간단히 보기'로 남는다 (예전엔 사라져서 끄는 길이 글자 없는 패널 편집 아이콘뿐이었다).
// 한 화면 배치라 차트 아래에 두면 화면 밖으로 밀려서, 메뉴 줄의 패널 편집 옆에 둔다 (폰은 차트 아래 버튼)
export function ShowDetails() {
  const [prefs, toggle] = usePanelPrefs();
  const on = prefs.quotes || prefs.book || prefs.orders;
  return (
    <button
      type="button"
      onClick={() => {
        toggle("quotes", !on);
        toggle("book", !on);
        toggle("orders", !on);
        if (!on) toggle("order", true);
      }}
      aria-pressed={on}
      className="hidden shrink-0 items-center rounded-full border border-foreground/15 px-3 py-1.5 text-sm font-medium hover:bg-accent/[0.06] @page-lg:flex"
    >
      {on ? "간단히 보기" : "자세한 거래 보기"}
    </button>
  );
}

// 패널 편집: 차트·호가 화면에 보일 창을 켜고 끈다 (브라우저에 기억). 차트는 늘 보인다
export function PanelEditor() {
  const [prefs, toggle, reset] = usePanelPrefs();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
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
        aria-label="패널 편집"
        title="패널 편집"
        className="flex shrink-0 items-center gap-1.5 rounded-full border border-foreground/15 px-2.5 py-1.5 text-sm font-medium hover:bg-accent/[0.06] @min-[34rem]:px-3"
      >
        <LayoutGrid className="h-4 w-4" />
        {/* 머리글이 한 줄에 들어오도록 아주 넓은 화면에서만 글자까지 */}
        <span className="hidden @page-3xl:inline">패널 편집</span>
        {/* 폰에서는 메뉴 탭 자리를 넓히려고 아이콘만 */}
        <ChevronDown className={`hidden h-3.5 w-3.5 transition-transform @min-[34rem]:block ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="absolute right-0 top-11 z-30 w-60 rounded-2xl border border-foreground/10 bg-background p-1.5 shadow-xl">
          <p className="px-2.5 pb-1.5 pt-1 text-xs text-muted">차트 옆에 보일 창을 고르세요. 끈 창의 자리는 다른 창이 채워요.</p>
          <ul>
            {CLOSABLE_PANELS.map((p) => {
              const on = prefs[p.key];
              return (
                <li key={p.key}>
                  <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-sm hover:bg-foreground/[0.04]">
                    <span className="font-medium">{p.label}</span>
                    <input
                      type="checkbox"
                      role="switch"
                      checked={on}
                      onChange={(e) => toggle(p.key, e.target.checked)}
                      className="peer sr-only"
                    />
                    <span
                      aria-hidden
                      className={`relative h-5 w-9 shrink-0 rounded-full transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-foreground/40 ${
                        on ? "bg-red-600" : "bg-foreground/20"
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-[left] ${on ? "left-[18px]" : "left-0.5"}`}
                      />
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
          <button
            type="button"
            onClick={reset}
            className="mt-1 w-full rounded-xl border-t border-foreground/10 px-2.5 py-2 text-left text-xs text-muted hover:text-foreground"
          >
            기본 배치로 되돌리기
          </button>
        </div>
      )}
    </div>
  );
}
