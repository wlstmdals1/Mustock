"use client";

// 가격을 원/달러 중 무엇으로 보여 줄지 브라우저에 기억한다 (머리글의 [$ | 원] 버튼).
// 주문·체결은 언제나 원으로 처리되고, 달러는 고정 모의 환율로 바꿔 보여 주기만 한다.
// useSyncExternalStore 로 읽어 서버 렌더(원)와 하이드레이션이 어긋나지 않는다.

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { compactWon, groupDigits, won } from "./format";

export type Currency = "KRW" | "USD";

export const USD_KRW = 1380; // 모의 환율: 1달러 = 1,380원

const KEY = "mustock.currency";
const EVENT = "mustock:currency";

function read(): Currency {
  try {
    return localStorage.getItem(KEY) === "USD" ? "USD" : "KRW";
  } catch {
    return "KRW";
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange); // 다른 탭에서 바꾼 경우
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function useCurrency(): [Currency, (c: Currency) => void] {
  const cur = useSyncExternalStore(subscribe, read, () => "KRW" as const);
  const set = useCallback((c: Currency) => {
    try {
      localStorage.setItem(KEY, c);
    } catch {}
    window.dispatchEvent(new Event(EVENT));
  }, []);
  return [cur, set];
}

// 원 금액 → 달러 숫자 (소수 둘째 자리, 천 단위 쉼표)
export function usdNum(krw: number): string {
  const [int, dec] = Math.abs(krw / USD_KRW).toFixed(2).split(".");
  return `${krw < 0 ? "-" : ""}${int.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${dec}`;
}

export function usd(krw: number): string {
  const n = usdNum(krw);
  return n.startsWith("-") ? `-$${n.slice(1)}` : `$${n}`;
}

// 큰 금액 줄여 쓰기: $1.2B / $870.0M / $12.5K
function compactUsd(krw: number): string {
  const v = krw / USD_KRW;
  if (v >= 1e9) return `$${(v / 1e9).toFixed(2)}B`;
  if (v >= 1e6) return `$${(v / 1e6).toFixed(1)}M`;
  if (v >= 1e3) return `$${(v / 1e3).toFixed(1)}K`;
  return usd(krw);
}

// 고른 통화로 원 금액을 보여 주는 포맷터 모음
export interface Money {
  cur: Currency;
  num: (krw: number) => string; // 단위 없는 숫자 (호가·시세 표)
  amount: (krw: number) => string; // 단위 포함 (120,000원 / $86.96)
  signed: (krw: number) => string; // 부호 + 단위 (+1,200원 / +$0.87)
  compact: (krw: number) => string; // 큰 금액 줄여 쓰기 (2.1억원 / $152.2K)
}

export function useMoney(): Money {
  const [cur] = useCurrency();
  return useMemo<Money>(
    () =>
      cur === "USD"
        ? {
            cur,
            num: usdNum,
            amount: usd,
            signed: (n) => `${n > 0 ? "+" : ""}${usd(n)}`,
            compact: compactUsd,
          }
        : {
            cur,
            num: groupDigits,
            amount: won,
            signed: (n) => `${n > 0 ? "+" : ""}${groupDigits(n)}원`,
            compact: (n) => (n >= 1e4 ? `${compactWon(n)}원` : won(n)),
          },
    [cur]
  );
}
