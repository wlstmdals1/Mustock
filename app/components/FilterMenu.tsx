"use client";

import { useEffect, useRef, useState } from "react";
import { useKeepInView } from "@/app/lib/keep-in-view";
import { Check, ChevronDown, Search } from "lucide-react";

export interface FilterOption {
  value: string;
  label?: string;
  n?: number; // 해당 작품 수
}

// 토스 '주식 골라보기' 스타일의 다중 선택 드롭다운
export function FilterMenu({
  label,
  options,
  selected,
  onChange,
}: {
  label: string;
  options: FilterOption[];
  selected: string[];
  onChange: (next: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  useKeepInView(panel, open);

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

  const searchable = options.length > 10;
  const shown = q
    ? options.filter((o) => (o.label ?? o.value).toLowerCase().includes(q.toLowerCase()))
    : options;
  const active = selected.length > 0;

  function toggle(v: string) {
    onChange(selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v]);
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className={`flex h-9 items-center gap-1 rounded-full border px-3.5 text-sm transition-colors ${
          active
            ? "border-foreground bg-foreground text-background"
            : "border-foreground/15 hover:bg-accent/[0.06]"
        }`}
      >
        {label}
        {active && <span className="font-semibold">{selected.length}</span>}
        <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div ref={panel} className="absolute left-0 top-11 z-30 w-60 rounded-2xl border border-foreground/10 bg-background p-2 shadow-xl">
          {searchable && (
            <label className="mb-1 flex items-center gap-2 rounded-lg bg-foreground/[0.05] px-2.5 py-1.5 text-base sm:text-sm">
              <Search className="h-3.5 w-3.5 text-muted" />
              <input
                autoFocus
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={`${label} 검색`}
                className="w-full bg-transparent outline-none placeholder:text-muted"
              />
            </label>
          )}
          <ul className="max-h-64 overflow-y-auto">
            {shown.length === 0 && (
              <li className="px-2.5 py-2 text-sm text-muted">선택할 수 있는 항목이 없어요</li>
            )}
            {shown.map((o) => {
              const on = selected.includes(o.value);
              return (
                <li key={o.value}>
                  <button
                    type="button"
                    onClick={() => toggle(o.value)}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-accent/[0.06]"
                  >
                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                        on ? "border-foreground bg-foreground text-background" : "border-foreground/25"
                      }`}
                    >
                      {on && <Check className="h-3 w-3" strokeWidth={3} />}
                    </span>
                    <span className="flex-1 truncate">{o.label ?? o.value}</span>
                    {o.n !== undefined && <span className="text-xs text-muted">{o.n}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
          {active && (
            <button
              type="button"
              onClick={() => onChange([])}
              className="mt-1 w-full rounded-lg py-1.5 text-xs text-muted hover:bg-accent/[0.06] hover:text-foreground"
            >
              선택 해제
            </button>
          )}
        </div>
      )}
    </div>
  );
}
