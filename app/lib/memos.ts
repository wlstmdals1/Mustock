"use client";

// 작품별 메모를 브라우저에 기억한다 (모의투자 원장처럼 이 브라우저에만 저장).
// useSyncExternalStore 로 읽어 서버 렌더(메모 없음)와 하이드레이션이 어긋나지 않는다.

import { useCallback, useSyncExternalStore } from "react";

export interface Memo {
  text: string;
  updatedAt: number;
}

export const MEMO_MAX = 1000; // 메모 최대 글자 수

const KEY = "mustock.memos";
const EVENT = "mustock:memos";

let cachedRaw: string | null = null;
let cached: Record<string, Memo> = {};

function readAll(): Record<string, Memo> {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {}
  if (raw === cachedRaw) return cached;
  cachedRaw = raw;
  try {
    const v = raw ? JSON.parse(raw) : {};
    cached = v && typeof v === "object" ? (v as Record<string, Memo>) : {};
  } catch {
    cached = {};
  }
  return cached;
}

function writeAll(next: Record<string, Memo>) {
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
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

// [이 작품의 메모, 저장(빈 글이면 삭제), 삭제]
export function useStockMemo(listingId: string): [Memo | null, (text: string) => void, () => void] {
  const memo = useSyncExternalStore(
    subscribe,
    () => readAll()[listingId] ?? null,
    () => null
  );
  const remove = useCallback(() => {
    writeAll(Object.fromEntries(Object.entries(readAll()).filter(([k]) => k !== listingId)));
  }, [listingId]);
  const save = useCallback(
    (text: string) => {
      const t = text.trim().slice(0, MEMO_MAX);
      if (!t) return remove();
      writeAll({ ...readAll(), [listingId]: { text: t, updatedAt: Date.now() } });
    },
    [listingId, remove]
  );
  return [memo, save, remove];
}
