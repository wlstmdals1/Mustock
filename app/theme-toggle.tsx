"use client";

import { useSyncExternalStore } from "react";

const STORAGE_KEY = "theme";
type Mode = "dark" | "light";

// <head> 스크립트: 첫 페인트 전에 저장된 모드를 적용해 깜빡임 방지
export const themeInitScript = `(function(){try{var t=localStorage.getItem("${STORAGE_KEY}");if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`;

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  return () => observer.disconnect();
}

function getSnapshot(): Mode {
  return document.documentElement.getAttribute("data-theme") === "light"
    ? "light"
    : "dark";
}

function getServerSnapshot(): Mode {
  return "dark";
}

export function ThemeToggle() {
  const mode = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const next: Mode = mode === "dark" ? "light" : "dark";

  function toggle() {
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {}
  }

  return (
    <button
      type="button"
      onClick={toggle}
      title={next === "light" ? "화이트 모드로" : "다크 모드로"}
      aria-label={next === "light" ? "화이트 모드로 전환" : "다크 모드로 전환"}
      className="flex h-8 w-8 items-center justify-center rounded-full border border-foreground/10 hover:bg-accent/10"
    >
      <span aria-hidden>{mode === "dark" ? "☀️" : "🌙"}</span>
    </button>
  );
}
