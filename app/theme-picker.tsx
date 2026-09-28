"use client";

import { useLayoutEffect, useSyncExternalStore } from "react";
import {
  DEFAULT_THEME,
  STORAGE_KEY,
  THEMES,
  isThemeId,
  type ThemeId,
} from "./themes";

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  return () => observer.disconnect();
}

function getSnapshot() {
  return document.documentElement.getAttribute("data-theme") ?? DEFAULT_THEME;
}

function getServerSnapshot() {
  return DEFAULT_THEME;
}

function applyTheme(theme: ThemeId) {
  document.documentElement.setAttribute("data-theme", theme);
}

export function ThemePicker() {
  const current = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  // Re-apply after React clears it on the dev Strict Mode remount. No-op in production.
  useLayoutEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (isThemeId(saved)) applyTheme(saved);
    } catch {}
  }, []);

  function select(theme: ThemeId) {
    applyTheme(theme);
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {}
  }

  return (
    <div
      role="group"
      aria-label="테마 색상 선택"
      className="fixed top-4 right-4 z-10 flex gap-2 rounded-full border border-foreground/10 bg-background/80 p-2 shadow-sm backdrop-blur"
    >
      {THEMES.map((theme) => {
        const selected = current === theme.id;
        return (
          <button
            key={theme.id}
            type="button"
            title={theme.label}
            aria-label={theme.label}
            aria-pressed={selected}
            onClick={() => select(theme.id)}
            style={{ backgroundColor: theme.swatch }}
            className={`h-7 w-7 cursor-pointer rounded-full border border-black/15 transition-transform hover:scale-110 ${
              selected ? "ring-2 ring-foreground ring-offset-2 ring-offset-background" : ""
            }`}
          />
        );
      })}
    </div>
  );
}
