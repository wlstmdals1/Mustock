"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";

const STORAGE_KEY = "theme";
type Mode = "dark" | "light";

// 폰 브라우저 주소창 색 = 페이지 배경색 (globals.css 의 --background 와 같게)
const BAR_COLOR: Record<Mode, string> = { dark: "#0a0a0a", light: "#ffffff" };

// <head> 스크립트: 첫 페인트 전에 저장된 모드를 적용해 깜빡임 방지.
// 주소창 색(theme-color)도 여기서 만든다 — 모드를 바꿀 때 같이 바꿔야 해서 직접 관리한다
export const themeInitScript = `(function(){var t="dark";try{var s=localStorage.getItem("${STORAGE_KEY}");if(s==="light"||s==="dark"){t=s;document.documentElement.setAttribute("data-theme",s)}}catch(e){}var m=document.createElement("meta");m.name="theme-color";m.content=t==="light"?"${BAR_COLOR.light}":"${BAR_COLOR.dark}";document.head.appendChild(m)})()`;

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
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", BAR_COLOR[next]);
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
      className="hit-44 flex h-8 w-8 items-center justify-center rounded-full border border-foreground/10 hover:bg-accent/10"
    >
      {/* 다른 머리글 버튼과 같은 선 아이콘 (이모지는 기기마다 모양·색이 달라 혼자 튄다) */}
      {mode === "dark" ? <Sun className="h-4 w-4" aria-hidden /> : <Moon className="h-4 w-4" aria-hidden />}
    </button>
  );
}
