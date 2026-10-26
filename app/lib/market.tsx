"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { LISTINGS, mulberry32, SEED_CASH, type Listing } from "./data";

export interface Live {
  price: number;
  prevClose: number;
  history: number[];
  volume: number; // 오늘 거래대금(원)
  heat: number; // 최근 거래 열기: 틱당 거래대금의 지수이동평균(원)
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
  listings: Listing[];
  lives: Record<string, Live>;
  cash: number;
  holdings: Record<string, Holding>;
  ready: boolean; // localStorage 로드 완료 여부
  live: boolean; // 실데이터 라이브 모드 여부
  listingsLoaded: boolean; // 종목 로드 시도 완료 여부
  fundamentals: Record<string, Fundamental>;
  buy: (id: string, qty: number) => TradeResult;
  sell: (id: string, qty: number) => TradeResult;
  reset: () => void;
}

const MarketContext = createContext<MarketState | null>(null);

const STORAGE_KEY = "stage.portfolio.v1";
const TICK_MS = 4000;
const MAX_HISTORY = 90;

// 인기도: 예매율(%)이 높을수록 거래가 많다
function popularity(l: Listing): number {
  return (l.info.booking ?? 1) + 1;
}

// 장 시작 후 이미 쌓인 거래대금 (서버/클라이언트 동일하도록 id 기반 시드)
function seedVolume(l: Listing): number {
  const seed = [...l.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7);
  const r = mulberry32(seed)();
  return Math.round(l.basePrice * popularity(l) * 300 * (0.6 + r * 0.8));
}

function buildLives(listings: Listing[]): Record<string, Live> {
  const out: Record<string, Live> = {};
  for (const l of listings) {
    out[l.id] = {
      price: l.basePrice,
      prevClose: l.prevClose,
      history: l.history.slice(),
      volume: seedVolume(l),
      heat: seedVolume(l) / 300,
    };
  }
  return out;
}

// 한 틱 동안 시장 참여자들의 거래 수량: 인기 작품일수록, 가격이 크게 움직일수록 많다.
// 가끔(4%) 캐스팅·SNS 화제 같은 이벤트로 거래가 몰린다.
function tickQty(l: Listing, ret: number): number {
  const buzz = Math.random() < 0.04 ? 5 + Math.random() * 10 : 1;
  return Math.round(popularity(l) * 3 * (0.4 + Math.random()) * (1 + Math.abs(ret) * 40) * buzz);
}

const HEAT_ALPHA = 0.2; // 최근 약 5틱(20초)에 무게

// 근사 정규분포 (합산법)
function gauss(): number {
  return (Math.random() + Math.random() + Math.random() + Math.random() - 2) / 2;
}

function nextPrice(l: Listing, price: number, bias: number): number {
  const drift = gauss() * l.sigma;
  let event = 0;
  if (Math.random() < 0.03) {
    event = (Math.random() - 0.45) * 0.14;
  }
  // bias = 실제 흥행 순위가 만든 일일 방향성(라이브 모드에서만)
  let np = price * (1 + drift + event + bias);
  const floor = l.basePrice * 0.2;
  if (np < floor) np = floor;
  return Math.round(np);
}

export function MarketProvider({ children }: { children: ReactNode }) {
  const [listings, setListings] = useState<Listing[]>(LISTINGS);
  const [lives, setLives] = useState<Record<string, Live>>(() =>
    buildLives(LISTINGS)
  );
  const [cash, setCash] = useState<number>(SEED_CASH);
  const [holdings, setHoldings] = useState<Record<string, Holding>>({});
  const [ready, setReady] = useState(false);
  const [live, setLive] = useState(false);
  const [listingsLoaded, setListingsLoaded] = useState(false);

  // 틱 루프에서 즉시 읽기 위한 ref
  const livesRef = useRef(lives);
  livesRef.current = lives;
  const listingsRef = useRef(listings);
  listingsRef.current = listings;
  const biasRef = useRef<Record<string, number>>({});

  // 실데이터로 방향이 정해진 종목 맵
  const fundamentals = useMemo(() => {
    const out: Record<string, Fundamental> = {};
    for (const l of listings) {
      if (l.source && typeof l.rank === "number") {
        out[l.id] = { rank: l.rank, source: l.source, bias: l.bias ?? 0 };
      }
    }
    return out;
  }, [listings]);

  // 라이브 종목 로드 (KOBIS/KOPIS → 없으면 시드 폴백)
  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const res = await fetch("/api/listings");
        if (!res.ok) return;
        const json = (await res.json()) as {
          live: boolean;
          listings: Listing[];
        };
        if (!alive || !json.listings?.length) return;
        setListings(json.listings);
        setLive(Boolean(json.live));
        setLives(buildLives(json.listings));
        const biases: Record<string, number> = {};
        for (const l of json.listings) if (l.bias) biases[l.id] = l.bias;
        biasRef.current = biases;
      } catch {
      } finally {
        if (alive) setListingsLoaded(true);
      }
    }
    load();
    const t = setInterval(load, 60 * 60 * 1000); // 1시간마다 재확인
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  // localStorage 에서 포트폴리오 복원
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

  // 라이브 시세 시뮬레이션
  useEffect(() => {
    const timer = setInterval(() => {
      setLives((prev) => {
        const next: Record<string, Live> = {};
        for (const l of listingsRef.current) {
          const cur = prev[l.id];
          if (!cur) continue;
          const bias = biasRef.current[l.id] ?? 0;
          const price = nextPrice(l, cur.price, bias);
          const history = cur.history.concat(price);
          if (history.length > MAX_HISTORY) history.shift();
          const turnover = price * tickQty(l, price / cur.price - 1);
          next[l.id] = {
            price,
            prevClose: cur.prevClose,
            history,
            volume: cur.volume + turnover,
            heat: cur.heat * (1 - HEAT_ALPHA) + turnover * HEAT_ALPHA,
          };
        }
        return next;
      });
    }, TICK_MS);
    return () => clearInterval(timer);
  }, []);

  const addVolume = useCallback((id: string, amount: number) => {
    setLives((prev) =>
      prev[id]
        ? {
            ...prev,
            [id]: {
              ...prev[id],
              volume: prev[id].volume + amount,
              heat: prev[id].heat + amount * HEAT_ALPHA,
            },
          }
        : prev
    );
  }, []);

  const buy = useCallback((id: string, qty: number): TradeResult => {
    if (!Number.isInteger(qty) || qty < 1)
      return { ok: false, error: "수량은 1주 이상의 정수여야 해요." };
    const live = livesRef.current[id];
    if (!live) return { ok: false, error: "존재하지 않는 작품이에요." };
    const cost = live.price * qty;
    let result: TradeResult = { ok: true };
    setCash((c) => {
      if (c < cost) {
        result = { ok: false, error: "투자 가능 금액이 부족해요." };
        return c;
      }
      return c - cost;
    });
    if (!result.ok) return result;
    addVolume(id, cost);
    setHoldings((h) => {
      const cur = h[id];
      if (!cur) return { ...h, [id]: { qty, avg: live.price } };
      const newQty = cur.qty + qty;
      const newAvg = Math.round((cur.qty * cur.avg + qty * live.price) / newQty);
      return { ...h, [id]: { qty: newQty, avg: newAvg } };
    });
    return { ok: true };
  }, [addVolume]);

  const sell = useCallback((id: string, qty: number): TradeResult => {
    if (!Number.isInteger(qty) || qty < 1)
      return { ok: false, error: "수량은 1주 이상의 정수여야 해요." };
    const live = livesRef.current[id];
    if (!live) return { ok: false, error: "존재하지 않는 작품이에요." };
    let result: TradeResult = { ok: true };
    setHoldings((h) => {
      const cur = h[id];
      if (!cur || cur.qty < qty) {
        result = { ok: false, error: "가지고 있는 지분이 부족해요." };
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
    addVolume(id, live.price * qty);
    return { ok: true };
  }, [addVolume]);

  const reset = useCallback(() => {
    setCash(SEED_CASH);
    setHoldings({});
  }, []);

  return (
    <MarketContext.Provider
      value={{
        listings,
        lives,
        cash,
        holdings,
        ready,
        live,
        listingsLoaded,
        fundamentals,
        buy,
        sell,
        reset,
      }}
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
