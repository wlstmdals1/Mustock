"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { LISTINGS, SEED_CASH, type Listing } from "./data";

export interface Live {
  price: number;
  prevClose: number;
  history: number[];
}

export interface Holding {
  qty: number;
  avg: number;
}

export interface Fundamental {
  rank: number;
  source: "KOBIS" | "KOPIS";
  bias: number;
}

export interface TradeResult {
  ok: boolean;
  error?: string;
}

interface MarketState {
  lives: Record<string, Live>;
  cash: number;
  holdings: Record<string, Holding>;
  ready: boolean; // localStorage 로드 완료 여부
  fundamentals: Record<string, Fundamental>; // 실데이터로 방향이 정해진 종목
  buy: (id: string, qty: number) => TradeResult;
  sell: (id: string, qty: number) => TradeResult;
  reset: () => void;
}

const MarketContext = createContext<MarketState | null>(null);

const STORAGE_KEY = "stage.portfolio.v1";
const TICK_MS = 4000;
const MAX_HISTORY = 90;

function initialLives(): Record<string, Live> {
  const out: Record<string, Live> = {};
  for (const l of LISTINGS) {
    out[l.id] = {
      price: l.basePrice,
      prevClose: l.prevClose,
      history: l.history.slice(),
    };
  }
  return out;
}

// 근사 정규분포 (합산법)
function gauss(): number {
  return (Math.random() + Math.random() + Math.random() + Math.random() - 2) / 2;
}

function nextPrice(l: Listing, price: number, bias: number): number {
  const drift = gauss() * l.sigma;
  // 낮은 확률의 이벤트 스파이크
  let event = 0;
  if (Math.random() < 0.03) {
    event = (Math.random() - 0.45) * 0.14;
  }
  // bias = 실제 흥행 순위가 만든 일일 방향성(있을 때만)
  let np = price * (1 + drift + event + bias);
  const floor = l.basePrice * 0.2;
  if (np < floor) np = floor;
  return Math.round(np);
}

export function MarketProvider({ children }: { children: ReactNode }) {
  const [lives, setLives] = useState<Record<string, Live>>(initialLives);
  const [cash, setCash] = useState<number>(SEED_CASH);
  const [holdings, setHoldings] = useState<Record<string, Holding>>({});
  const [ready, setReady] = useState(false);
  const [fundamentals, setFundamentals] = useState<Record<string, Fundamental>>(
    {}
  );

  // 현재가를 즉시 읽기 위한 ref (매수/매도 시)
  const livesRef = useRef(lives);
  livesRef.current = lives;

  // 틱 루프에서 즉시 읽기 위한 실데이터 방향성 ref
  const biasRef = useRef<Record<string, number>>({});

  // localStorage 에서 포트폴리오 복원 (마운트 후 → 하이드레이션 안전)
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as {
          cash: number;
          holdings: Record<string, Holding>;
        };
        if (typeof saved.cash === "number") setCash(saved.cash);
        if (saved.holdings && typeof saved.holdings === "object")
          setHoldings(saved.holdings);
      }
    } catch {}
    setReady(true);
  }, []);

  // 포트폴리오 저장
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ cash, holdings }));
    } catch {}
  }, [cash, holdings, ready]);

  // 실제 흥행 데이터(KOBIS/KOPIS) 로드 → 방향성(bias) 반영
  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const res = await fetch("/api/fundamentals");
        if (!res.ok) return;
        const json = (await res.json()) as {
          fundamentals: Record<string, Fundamental>;
        };
        if (!alive) return;
        const f = json.fundamentals ?? {};
        setFundamentals(f);
        const biases: Record<string, number> = {};
        for (const [id, v] of Object.entries(f)) biases[id] = v.bias;
        biasRef.current = biases;
      } catch {}
    }
    load();
    const t = setInterval(load, 30 * 60 * 1000); // 30분마다 재확인
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  // 라이브 시세 시뮬레이션
  useEffect(() => {
    const timer = setInterval(() => {
      setLives((prev) => {
        const next: Record<string, Live> = {};
        for (const l of LISTINGS) {
          const cur = prev[l.id];
          const bias = biasRef.current[l.id] ?? 0;
          const price = nextPrice(l, cur.price, bias);
          const history = cur.history.concat(price);
          if (history.length > MAX_HISTORY) history.shift();
          next[l.id] = { price, prevClose: cur.prevClose, history };
        }
        return next;
      });
    }, TICK_MS);
    return () => clearInterval(timer);
  }, []);

  const buy = useCallback(
    (id: string, qty: number): TradeResult => {
      if (!Number.isInteger(qty) || qty < 1)
        return { ok: false, error: "수량은 1주 이상의 정수여야 합니다." };
      const live = livesRef.current[id];
      if (!live) return { ok: false, error: "존재하지 않는 종목입니다." };
      const cost = live.price * qty;
      let result: TradeResult = { ok: true };
      setCash((c) => {
        if (c < cost) {
          result = { ok: false, error: "잔고가 부족합니다." };
          return c;
        }
        return c - cost;
      });
      if (!result.ok) return result;
      setHoldings((h) => {
        const cur = h[id];
        if (!cur) return { ...h, [id]: { qty, avg: live.price } };
        const newQty = cur.qty + qty;
        const newAvg = Math.round((cur.qty * cur.avg + qty * live.price) / newQty);
        return { ...h, [id]: { qty: newQty, avg: newAvg } };
      });
      return { ok: true };
    },
    []
  );

  const sell = useCallback((id: string, qty: number): TradeResult => {
    if (!Number.isInteger(qty) || qty < 1)
      return { ok: false, error: "수량은 1주 이상의 정수여야 합니다." };
    const live = livesRef.current[id];
    if (!live) return { ok: false, error: "존재하지 않는 종목입니다." };
    let result: TradeResult = { ok: true };
    setHoldings((h) => {
      const cur = h[id];
      if (!cur || cur.qty < qty) {
        result = { ok: false, error: "보유 수량이 부족합니다." };
        return h;
      }
      const remain = cur.qty - qty;
      const nextH = { ...h };
      if (remain === 0) delete nextH[id];
      else nextH[id] = { qty: remain, avg: cur.avg };
      return nextH;
    });
    if (!result.ok) return result;
    setCash((c) => c + live.price * qty);
    return { ok: true };
  }, []);

  const reset = useCallback(() => {
    setCash(SEED_CASH);
    setHoldings({});
  }, []);

  return (
    <MarketContext.Provider
      value={{ lives, cash, holdings, ready, fundamentals, buy, sell, reset }}
    >
      {children}
    </MarketContext.Provider>
  );
}

export function useMarket(): MarketState {
  const ctx = useContext(MarketContext);
  if (!ctx) throw new Error("useMarket must be used within MarketProvider");
  return ctx;
}

// 총자산 계산 헬퍼
export function usePortfolioTotals() {
  const { lives, cash, holdings } = useMarket();
  let stockValue = 0;
  let costBasis = 0;
  for (const [id, h] of Object.entries(holdings)) {
    const live = lives[id];
    if (!live) continue;
    stockValue += live.price * h.qty;
    costBasis += h.avg * h.qty;
  }
  const total = cash + stockValue;
  const totalReturn = ((total - SEED_CASH) / SEED_CASH) * 100;
  const evalPL = stockValue - costBasis;
  return { cash, stockValue, total, totalReturn, evalPL };
}
