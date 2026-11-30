"use client";

// 작품 화면(차트·호가)에서 어떤 창을 보일지 브라우저에 기억한다. 작품을 옮겨 다녀도 같은 배치로 보인다.
// useSyncExternalStore 로 읽어 서버 렌더(기본값: 모두 보임)와 하이드레이션이 어긋나지 않는다.

import { useCallback, useSyncExternalStore } from "react";

export const PANELS = [
  { key: "chart", label: "차트" },
  { key: "quotes", label: "거래 기록" },
  { key: "book", label: "대기 주문" },
  { key: "order", label: "주문" },
  { key: "orders", label: "주문 내역" },
] as const;

export type PanelKey = (typeof PANELS)[number]["key"];

// 차트는 늘 보이는 창 — 끌 수 있는 창은 나머지
export const CLOSABLE_PANELS = PANELS.filter((p) => p.key !== "chart");
export type PanelPrefs = Record<PanelKey, boolean>;

const KEY = "mustock.panels";
const EVENT = "mustock:panel-prefs";
// 처음에는 차트와 주문만 (대기 주문·거래 기록·주문 내역까지 한 화면에 깔면 작품이 아니라 증권사 화면처럼 보인다).
// 차트 아래 '자세한 거래 보기'를 누르면 셋을 켜고 기억한다 — 이미 배치를 바꾼 사람은 저장된 값 그대로
export const DEFAULT_PANELS: PanelPrefs = { chart: true, quotes: false, book: false, order: true, orders: false };

let cachedRaw: string | null = null;
let cached: PanelPrefs = DEFAULT_PANELS;

function read(): PanelPrefs {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {}
  if (raw === cachedRaw) return cached;
  cachedRaw = raw;
  try {
    const v = raw ? (JSON.parse(raw) as Partial<PanelPrefs>) : {};
    // 예전에 저장한 '투자한 작품'(holdings) 같은 없어진 창 이름은 버린다
    cached = { ...DEFAULT_PANELS, ...Object.fromEntries(Object.entries(v).filter(([k]) => k in DEFAULT_PANELS)), chart: true };
  } catch {
    cached = DEFAULT_PANELS;
  }
  return cached;
}

function write(next: PanelPrefs) {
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

// [보이는 창, 켜기·끄기, 기본값으로] — 차트는 끌 수 없다
export function usePanelPrefs(): [PanelPrefs, (key: PanelKey, on: boolean) => void, () => void] {
  const prefs = useSyncExternalStore(subscribe, read, () => DEFAULT_PANELS);
  const toggle = useCallback((key: PanelKey, on: boolean) => {
    if (key === "chart") return;
    write({ ...read(), [key]: on });
  }, []);
  const reset = useCallback(() => write(DEFAULT_PANELS), []);
  return [prefs, toggle, reset];
}
