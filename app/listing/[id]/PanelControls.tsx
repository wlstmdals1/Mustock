"use client";

import { useEffect, useRef, useState } from "react";
import { Plus, X } from "lucide-react";
import { CLOSABLE_PANELS, usePanelPrefs, type PanelKey } from "@/app/lib/panel-prefs";

// 창 제목 옆 버튼: ✕ 는 이 창을 닫고, + 는 닫혀 있는 창을 다시 연다 (머리글의 '패널 편집'과 같은 설정)
// 차트는 늘 보이는 창이라 + 만 있다.
// 평소에는 숨겨 두고 창(group/panel)에 마우스를 올리거나 키보드로 들어오면 보인다. 마우스가 없는 화면(폰)은 늘 보인다
export function PanelControls({
  panel,
  align = "left",
  className = "",
}: {
  panel: PanelKey;
  align?: "left" | "right";
  className?: string;
}) {
  const [prefs, toggle] = usePanelPrefs();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const self = CLOSABLE_PANELS.find((p) => p.key === panel);
  const closed = CLOSABLE_PANELS.filter((p) => !prefs[p.key]);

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
    <div
      ref={ref}
      className={`relative flex shrink-0 items-center transition-opacity ${
        open
          ? "opacity-100"
          : "opacity-0 group-hover/panel:opacity-100 group-focus-within/panel:opacity-100 [@media(hover:none)]:opacity-100"
      } ${className}`}
    >
      {self && (
        <button
          type="button"
          onClick={() => toggle(panel, false)}
          aria-label={`${self.label} 창 닫기`}
          title={`${self.label} 창 닫기`}
          className="flex h-7 w-7 items-center justify-center rounded-lg text-muted hover:bg-foreground/[0.07] hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      )}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        disabled={closed.length === 0}
        aria-expanded={open}
        aria-label="창 추가"
        title={closed.length === 0 ? "모든 창이 열려 있어요" : "창 추가"}
        className="flex h-7 w-7 items-center justify-center rounded-lg text-muted hover:bg-foreground/[0.07] hover:text-foreground disabled:opacity-30"
      >
        <Plus className="h-4 w-4" />
      </button>
      {open && (
        <div
          className={`absolute top-9 z-30 w-44 rounded-2xl border border-foreground/10 bg-background p-1.5 text-left shadow-xl ${
            align === "right" ? "right-0" : "left-0"
          }`}
        >
          <p className="px-2.5 pb-1 pt-0.5 text-xs font-normal text-muted">추가할 창</p>
          <ul>
            {closed.map((p) => (
              <li key={p.key}>
                <button
                  type="button"
                  onClick={() => {
                    toggle(p.key, true);
                    setOpen(false);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm font-medium hover:bg-foreground/[0.05]"
                >
                  <Plus className="h-3.5 w-3.5 text-muted" />
                  {p.label}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
