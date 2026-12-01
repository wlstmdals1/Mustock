"use client";

// 차트 모양·보조지표 설정을 브라우저에 기억한다. 작품을 옮겨 다녀도 같은 차트로 보인다.
// useSyncExternalStore 로 읽어 서버 렌더(기본값)와 하이드레이션이 어긋나지 않는다.

import { useCallback, useSyncExternalStore } from "react";
import { DEFAULT_INDICATORS, type ChartKind, type Indicators } from "./chart";

export interface ChartPrefs {
  kind: ChartKind;
  indicators: Indicators;
}

const KEY = "mustock.chart";
const EVENT = "mustock:chart-prefs";
// 처음 보는 사람 기본값: 선 차트 + 이동평균선 끔 (캔들·이평선은 차트 메뉴에서 켠다 — 고른 값은 기억한다)
export const DEFAULT_CHART_PREFS: ChartPrefs = { kind: "line", indicators: { ...DEFAULT_INDICATORS, ma: false } };
const DEFAULT = DEFAULT_CHART_PREFS;

let cachedRaw: string | null = null;
let cached: ChartPrefs = DEFAULT;

function read(): ChartPrefs {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {}
  if (raw === cachedRaw) return cached;
  cachedRaw = raw;
  try {
    const v = raw ? (JSON.parse(raw) as Partial<ChartPrefs>) : {};
    cached = {
      kind: v.kind ?? DEFAULT.kind,
      indicators: { ...DEFAULT.indicators, ...v.indicators },
    };
  } catch {
    cached = DEFAULT;
  }
  return cached;
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange); // 다른 탭에서 바꾼 경우
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function useChartPrefs(): [ChartPrefs, (patch: Partial<ChartPrefs>) => void] {
  const prefs = useSyncExternalStore(subscribe, read, () => DEFAULT);
  const update = useCallback((patch: Partial<ChartPrefs>) => {
    const cur = read();
    const next = { ...cur, ...patch, indicators: { ...cur.indicators, ...patch.indicators } };
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {}
    window.dispatchEvent(new Event(EVENT));
  }, []);
  return [prefs, update];
}
