"use client";

// 관심 작품·최근 본 작품을 브라우저에 기억한다 (홈 대시보드·사이드 탭·작품 머리글이 함께 쓴다).
// useSyncExternalStore 로 읽어 서버 렌더(빈 값)와 하이드레이션이 어긋나지 않는다.

import { useCallback, useSyncExternalStore } from "react";

const WATCH_KEY = "mustock.watch";
const RECENT_KEY = "mustock.recent";
const EVENT = "mustock:lists";
const RECENT_MAX = 20;

const cache = new Map<string, { raw: string | null; value: string[] | null }>();

// 저장된 id 목록 (한 번도 저장한 적 없으면 null)
function read(key: string): string[] | null {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(key);
  } catch {}
  const hit = cache.get(key);
  if (hit && hit.raw === raw) return hit.value;
  let value: string[] | null = null;
  try {
    const v = raw ? JSON.parse(raw) : null;
    value = Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : null;
  } catch {}
  cache.set(key, { raw, value });
  return value;
}

function write(key: string, ids: string[]) {
  try {
    localStorage.setItem(key, JSON.stringify(ids));
  } catch {}
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange); // 다른 탭에서 바꾼 경우
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

// ── 관심 작품 ─────────────────────────────────────────

// [직접 ♡ 누른 관심 작품 (처음엔 빈 목록), 통째로 바꾸기]
export function useWatchlist(): [string[], (ids: string[]) => void] {
  const picked = useSyncExternalStore(subscribe, () => read(WATCH_KEY), () => null);
  const set = useCallback((ids: string[]) => write(WATCH_KEY, ids), []);
  return [picked ?? EMPTY, set];
}

const EMPTY: string[] = [];

// ── 최근 본 작품 ──────────────────────────────────────

export function useRecent(): [string[], () => void] {
  const ids = useSyncExternalStore(subscribe, () => read(RECENT_KEY), () => null);
  const clear = useCallback(() => write(RECENT_KEY, []), []);
  return [ids ?? [], clear];
}

// 작품 페이지를 열 때마다 맨 앞으로
export function pushRecent(id: string) {
  const cur = read(RECENT_KEY) ?? [];
  if (cur[0] === id) return;
  write(RECENT_KEY, [id, ...cur.filter((x) => x !== id)].slice(0, RECENT_MAX));
}
