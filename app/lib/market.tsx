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
import { doc, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore";
import { useAuth } from "./auth-context";
import { daysToListing, LISTINGS, mulberry32, SEED_CASH, type Listing, type TradeFlow } from "./data";
import { firebaseConfigured, firestore, PORTFOLIOS } from "./firebase";
import { FLOW_FADE_HOURS, flowShock, shockOf, withNews } from "./impact";
import { subscribeRecentNotices, type Notice } from "./notices";
import {
  cancelOrder as cancelInLedger,
  matchOrders,
  parseLedger,
  placeOrder as placeInLedger,
  reservedCash,
  sellableQty,
  type Holding,
  type Ledger,
  type Order,
  type OrderRequest,
} from "./orders";
import { recordTrade, subscribeTrades } from "./trades";

export type { Holding, Order, OrderRequest } from "./orders";

// 체결 한 건: 4초 틱마다 시장 참여자들의 체결 + 내 주문 체결
export interface Trade {
  price: number; // 체결가
  qty: number; // 체결량(주)
  at: number | null; // 체결 시각(ms). 처음 화면의 시드 체결은 시각 없이 4초 간격으로 본다
  mine?: boolean; // 내 주문 체결
}

export interface Live {
  price: number;
  prevClose: number;
  history: number[];
  volume: number; // 오늘 거래대금(원)
  volumeQty: number; // 오늘 거래량(주)
  heat: number; // 최근 거래 열기: 틱당 거래대금의 지수이동평균(원)
  trades: Trade[]; // 최근 체결 (오래된 것 → 최신)
  since?: number; // 이 시세 시뮬레이션을 시작한 시각(ms) — 그 전의 분봉은 모의로 채운다
  minutes?: MinuteBar[]; // since 뒤 실제 틱을 1분 단위로 묶은 봉 (틱이 없던 분은 빠져 있다)
}

export interface MinuteBar {
  t: number; // 그 분의 시작 시각(ms)
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number; // 거래대금(원)
}

export interface Fundamental {
  rank: number;
  source: NonNullable<Listing["source"]>;
  bias: number;
}

export interface TradeResult {
  ok: boolean;
  error?: string;
  order?: Order;
}

interface MarketState {
  listings: Listing[];
  lives: Record<string, Live>;
  cash: number; // 투자 가능 금액
  granted: number; // 관리자가 더 준 투자금 합계
  reserved: number; // 지정가 매수로 묶인 금액
  holdings: Record<string, Holding>;
  orders: Order[]; // 최신순
  lastFill: Order | null; // 마지막으로 자동 체결된 지정가 주문
  ready: boolean; // 내 포트폴리오 불러오기 완료 여부 (로그인 전에는 바로 true)
  live: boolean; // 실데이터 라이브 모드 여부
  listingsLoaded: boolean; // 종목 로드 시도 완료 여부
  fundamentals: Record<string, Fundamental>;
  liveFlows: Record<string, TradeFlow[]>; // 서버 목록 이후 실시간으로 받은 회원 체결 (작품의 orderFlow 와 합쳐 본다)
  sellable: (id: string) => number;
  placeOrder: (req: OrderRequest) => TradeResult;
  cancelOrder: (orderId: string) => void;
  reset: () => void;
}

const MarketContext = createContext<MarketState | null>(null);

const SAVE_DELAY_MS = 800;
const LEGACY_STORAGE_KEY = "stage.portfolio.v1"; // 예전 버전(브라우저 저장)의 포트폴리오
const TICK_MS = 4000;
const MAX_HISTORY = 90;
const MAX_TRADES = 60; // 실시간 시세에 보여줄 최근 체결 수
const MAX_MINUTES = 2 * 24 * 60; // 분봉은 최근 이틀치까지

// 이번 틱을 1분 봉에 더한다 (같은 분이면 고가·저가·종가·거래대금 갱신, 새 분이면 새 봉)
function addToMinute(bars: MinuteBar[], at: number, price: number, turnover: number): MinuteBar[] {
  const t = Math.floor(at / 60000) * 60000;
  const last = bars[bars.length - 1];
  if (last?.t === t) {
    return bars.slice(0, -1).concat({
      ...last,
      high: Math.max(last.high, price),
      low: Math.min(last.low, price),
      close: price,
      volume: last.volume + turnover,
    });
  }
  const open = last?.close ?? price;
  const next = bars.concat({ t, open, high: Math.max(open, price), low: Math.min(open, price), close: price, volume: turnover });
  return next.length > MAX_MINUTES ? next.slice(-MAX_MINUTES) : next;
}
const EMPTY_LEDGER: Ledger = { cash: SEED_CASH, holdings: {}, orders: [] };

function readLegacyLedger(): Ledger | null {
  try {
    const raw = localStorage.getItem(LEGACY_STORAGE_KEY);
    return raw ? parseLedger(JSON.parse(raw), SEED_CASH) : null;
  } catch {
    return null;
  }
}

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

// 처음 화면의 체결 내역: 시드 가격 이력의 마지막 틱들 (수량도 id 기반 시드라 서버와 같다)
function seedTrades(l: Listing): Trade[] {
  const rnd = mulberry32([...l.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 13));
  return l.history.slice(-MAX_TRADES).map((price) => ({
    price,
    qty: Math.max(1, Math.round(popularity(l) * 3 * (0.4 + rnd()))),
    at: null,
  }));
}

function buildLives(listings: Listing[]): Record<string, Live> {
  const out: Record<string, Live> = {};
  const now = Date.now();
  for (const l of listings) {
    const listed = daysToListing(l) === undefined; // 상장 전에는 거래가 없다
    const volume = listed ? seedVolume(l) : 0;
    out[l.id] = {
      price: l.basePrice,
      prevClose: l.prevClose,
      history: l.history.slice(),
      volume,
      volumeQty: Math.round(volume / l.basePrice),
      heat: volume / 300,
      trades: listed ? seedTrades(l) : [],
      since: now,
      minutes: [],
    };
  }
  return out;
}

function pushTrade(trades: Trade[], t: Trade): Trade[] {
  const next = trades.concat(t);
  return next.length > MAX_TRADES ? next.slice(-MAX_TRADES) : next;
}

// 한 틱 동안 시장 참여자들의 거래 수량: 인기 작품일수록, 가격이 크게 움직일수록 많다.
// 가끔(4%) 캐스팅·SNS 화제 같은 이벤트로 거래가 몰린다.
function tickQty(l: Listing, ret: number): number {
  const buzz = Math.random() < 0.04 ? 5 + Math.random() * 10 : 1;
  return Math.round(popularity(l) * 3 * (0.4 + Math.random()) * (1 + Math.abs(ret) * 120) * buzz);
}

const HEAT_ALPHA = 0.2; // 최근 약 5틱(20초)에 무게

// 근사 정규분포 (합산법)
function gauss(): number {
  return (Math.random() + Math.random() + Math.random() + Math.random() - 2) / 2;
}

function nextPrice(l: Listing, price: number, bias: number): number {
  const drift = gauss() * l.sigma * 0.6;
  let event = 0;
  if (Math.random() < 0.02) {
    event = (Math.random() - 0.45) * 0.04; // 가끔 캐스팅·관람평 이슈로 ±2% 안팎 점프
  }
  // bias = 실제 흥행 순위가 만든 일일 방향성(라이브 모드에서만)
  let np = price * (1 + drift + event + bias);
  const floor = l.basePrice * 0.2;
  if (np < floor) np = floor;
  return Math.round(np);
}

// 내 주문 체결을 거래대금·거래량·체결 내역에 반영
function withMyFill(lives: Record<string, Live>, id: string, price: number, qty: number): Record<string, Live> {
  const cur = lives[id];
  if (!cur) return lives;
  const amount = price * qty;
  return {
    ...lives,
    [id]: {
      ...cur,
      volume: cur.volume + amount,
      volumeQty: cur.volumeQty + qty,
      heat: cur.heat + amount * HEAT_ALPHA,
      trades: pushTrade(cur.trades, { price, qty, at: Date.now(), mine: true }),
    },
  };
}

// 공시·회원 거래 충격으로 지금 가치를 그 자리에서 움직인다
function withShock(lives: Record<string, Live>, id: string, shock: number): Record<string, Live> {
  const cur = lives[id];
  if (!cur || shock === 0) return lives;
  const price = Math.round(cur.price * (1 + shock));
  return {
    ...lives,
    [id]: { ...cur, price, history: cur.history.concat(price), minutes: addToMinute(cur.minutes ?? [], Date.now(), price, 0) },
  };
}

// 다른 회원의 체결: 체결 내역·거래대금에 넣고, 사고판 수량만큼 가치를 움직인다
function withOtherFill(lives: Record<string, Live>, l: Listing, t: TradeFlow): Record<string, Live> {
  const cur = lives[l.id];
  if (!cur) return lives;
  const amount = cur.price * t.qty;
  const filled = {
    ...lives,
    [l.id]: {
      ...cur,
      volume: cur.volume + amount,
      volumeQty: cur.volumeQty + t.qty,
      heat: cur.heat + amount * HEAT_ALPHA,
      trades: pushTrade(cur.trades, { price: cur.price, qty: t.qty, at: t.at }),
    },
  };
  return withShock(filled, l.id, flowShock(t, l.sharesTotal));
}

export function MarketProvider({ children }: { children: ReactNode }) {
  const [listings, setListings] = useState<Listing[]>(LISTINGS);
  const [lives, setLives] = useState<Record<string, Live>>(() => buildLives(LISTINGS));
  const [ledger, setLedger] = useState<Ledger>(EMPTY_LEDGER);
  const [lastFill, setLastFill] = useState<Order | null>(null);
  const [granted, setGranted] = useState(0); // 관리자가 더 준 투자금 (수익률 계산 때 원금으로 본다)
  const [ready, setReady] = useState(false);
  const [live, setLive] = useState(false);
  const [listingsLoaded, setListingsLoaded] = useState(false);

  // 주문 검증·틱 루프가 즉시 최신 값을 읽도록 ref 를 진실의 원천으로 두고,
  // 바꿀 때는 ref 를 먼저 갱신한 뒤 상태로 반영한다 (연속 클릭에도 잔고 초과 불가).
  const livesRef = useRef(lives);
  const ledgerRef = useRef(ledger);
  const listingsRef = useRef(listings);
  const biasRef = useRef<Record<string, number>>({});
  const loadedUid = useRef<string | null>(null); // 지금 ledger 가 어느 계정 것인지 (포트폴리오 부분에서 정한다)

  const commitLives = useCallback((next: Record<string, Live>) => {
    livesRef.current = next;
    setLives(next);
  }, []);
  const commitLedger = useCallback((next: Ledger) => {
    ledgerRef.current = next;
    setLedger(next);
  }, []);

  // 공시 효과: 서버에서 받은 작품(raw)에 자동 공시·관리자 공시의 충격을 반영해 시세를 새로 만든다 (impact.ts)
  const rawListingsRef = useRef<Listing[] | null>(null); // 실데이터를 받기 전에는 null (시드 작품엔 공시가 없다)
  const noticesRef = useRef<Notice[]>([]); // 작품을 고른 최근 관리자 공시
  const appliedNoticesRef = useRef<Set<string>>(new Set()); // 지금 시세에 반영한 관리자 공시
  const appliedAtRef = useRef(0); // 마지막으로 시세를 새로 만든 시각
  // 회원 체결: 서버 목록(30분 저장) 이후 실시간으로 받은 것. 시세를 새로 만들 때도 같이 반영한다
  const liveFlowsRef = useRef<Record<string, TradeFlow[]>>({});
  const [liveFlows, setLiveFlows] = useState<Record<string, TradeFlow[]>>({});
  const seenFlowsRef = useRef<Set<string>>(new Set()); // 이미 센 체결 (내 체결이 실시간으로 다시 와도 한 번만)

  // 처음 보는 체결이면 기록하고 true
  const registerFlow = useCallback((listingId: string, t: TradeFlow): boolean => {
    if (seenFlowsRef.current.has(t.id)) return false;
    seenFlowsRef.current.add(t.id);
    liveFlowsRef.current = { ...liveFlowsRef.current, [listingId]: [...(liveFlowsRef.current[listingId] ?? []), t] };
    setLiveFlows(liveFlowsRef.current);
    return true;
  }, []);

  const applyListings = useCallback(
    (raw: Listing[]) => {
      const now = Date.now();
      // 효과가 끝난 실시간 체결은 버린다
      const cutoff = now - FLOW_FADE_HOURS * 3600000;
      liveFlowsRef.current = Object.fromEntries(
        Object.entries(liveFlowsRef.current).map(([id, list]) => [id, list.filter((t) => t.at >= cutoff)])
      );
      setLiveFlows(liveFlowsRef.current);
      for (const l of raw) for (const t of l.orderFlow ?? []) seenFlowsRef.current.add(t.id);
      const adjusted = raw.map((l) => withNews(l, noticesRef.current, now, liveFlowsRef.current[l.id]));
      appliedNoticesRef.current = new Set(noticesRef.current.map((n) => n.id));
      appliedAtRef.current = now;
      listingsRef.current = adjusted;
      setListings(adjusted);
      commitLives(buildLives(adjusted));
    },
    [commitLives]
  );

  // 관리자 공시 (실시간): 새로 올라온 공시는 그 자리에서 가치를 움직이고,
  // 처음 받아 온 지난 공시들은 작품 시세를 다시 만들 때 같이 반영한다
  useEffect(() => {
    if (!firebaseConfigured) return;
    return subscribeRecentNotices((notices) => {
      noticesRef.current = notices;
      const raw = rawListingsRef.current;
      const fresh = notices.filter((n) => !appliedNoticesRef.current.has(n.id));
      if (!raw || fresh.length === 0) return; // 실데이터를 받을 때 같이 반영된다
      if (fresh.some((n) => n.at < appliedAtRef.current)) {
        applyListings(raw);
        return;
      }
      let next = livesRef.current;
      for (const n of fresh) {
        appliedNoticesRef.current.add(n.id);
        const l = listingsRef.current.find((x) => x.id === n.listingId);
        if (!l || daysToListing(l) !== undefined) continue;
        next = withShock(next, n.listingId, shockOf(n, "admin"));
      }
      commitLives(next);
    });
  }, [applyListings, commitLives]);

  // 회원 체결 (실시간): 다른 회원이 사거나 팔면 그 자리에서 가치가 움직인다.
  // 서버 목록이 30분 저장이라 그만큼 지난 체결부터 받고, 서버에 이미 있던 체결은 건너뛴다
  useEffect(() => {
    return subscribeTrades(Date.now() - 30 * 60000, (listingId, t) => {
      if (!registerFlow(listingId, t)) return;
      if (!rawListingsRef.current) return; // 실데이터를 받을 때 같이 반영된다
      const l = listingsRef.current.find((x) => x.id === listingId);
      if (!l || daysToListing(l) !== undefined) return;
      commitLives(withOtherFill(livesRef.current, l, t));
    });
  }, [registerFlow, commitLives]);

  // 내 체결: 거래 기록을 남기고, 사고판 수량만큼 가치를 움직인다
  const myFlow = useCallback(
    (lives: Record<string, Live>, o: Order): Record<string, Live> => {
      const uid = loadedUid.current;
      const l = listingsRef.current.find((x) => x.id === o.listingId);
      const t = uid ? recordTrade(uid, o) : null;
      if (!t || !l || !registerFlow(o.listingId, t)) return lives;
      return withShock(lives, o.listingId, flowShock(t, l.sharesTotal));
    },
    [registerFlow]
  );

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
        rawListingsRef.current = json.listings;
        applyListings(json.listings);
        setLive(Boolean(json.live));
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
  }, [applyListings]);

  // 포트폴리오: 로그인한 계정(게스트 포함)마다 Firestore 의 portfolios/{uid} 문서에 저장한다.
  // 로그인 전에는 저장하지 않는 빈 포트폴리오. 불러오기에 실패하면 서버의 기록을 덮어쓰지 않도록 저장도 멈춘다.
  const { user, ready: authReady } = useAuth();
  const uid = user?.id ?? null;
  const savedJson = useRef<string | null>(null); // 마지막으로 저장(또는 불러온) 내용 — 같으면 다시 쓰지 않는다
  const pending = useRef<{ uid: string; json: string } | null>(null);

  const flush = useCallback(() => {
    const p = pending.current;
    if (!p) return;
    pending.current = null;
    savedJson.current = p.json;
    // ledger 등 내 필드만 바꾼다 (관리자가 남긴 granted 는 그대로)
    setDoc(
      doc(firestore(), PORTFOLIOS, p.uid),
      { ledger: JSON.parse(p.json), updatedAt: serverTimestamp(), updatedBy: "self" },
      { mergeFields: ["ledger", "updatedAt", "updatedBy"] }
    ).catch(() => {
      savedJson.current = null; // 다음 변경 때 다시 저장
    });
  }, []);

  // 처음 한 번 불러오고, 이후에는 관리자가 고친 기록(초기화·투자금 지급)만 받아서 바로 반영한다
  useEffect(() => {
    if (!authReady) return;
    flush(); // 계정이 바뀌기 전 계정의 저장 안 된 변경
    let alive = true;
    let first = true;
    loadedUid.current = null;
    savedJson.current = null;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 계정이 바뀌면 그 계정의 포트폴리오를 새로 불러온다
    commitLedger(EMPTY_LEDGER);
    setLastFill(null);
    setGranted(0);
    setReady(!uid);
    if (!uid) return;
    const ref = doc(firestore(), PORTFOLIOS, uid);
    const unsubscribe = onSnapshot(
      ref,
      async (snap) => {
        if (snap.metadata.hasPendingWrites) return; // 이 화면이 방금 쓴 내용
        const data = snap.data();
        if (first) {
          first = false;
          let next = data ? parseLedger(data.ledger, SEED_CASH) : EMPTY_LEDGER;
          if (!data) {
            // 예전 버전이 이 브라우저에 저장해 둔 포트폴리오가 있으면 처음 로그인한 계정으로 옮긴다
            const local = readLegacyLedger();
            if (local) {
              try {
                await setDoc(ref, {
                  ledger: JSON.parse(JSON.stringify(local)),
                  updatedAt: serverTimestamp(),
                  updatedBy: "self",
                });
                localStorage.removeItem(LEGACY_STORAGE_KEY);
                next = local;
              } catch {}
            }
          }
          if (!alive) return;
          loadedUid.current = uid;
          savedJson.current = JSON.stringify(next);
          commitLedger(next);
          setGranted(typeof data?.granted === "number" ? data.granted : 0);
          setReady(true);
          return;
        }
        if (data?.updatedBy !== "admin") return;
        setGranted(typeof data.granted === "number" ? data.granted : 0);
        const next = parseLedger(data.ledger, SEED_CASH);
        const json = JSON.stringify(next);
        if (json === savedJson.current) return;
        pending.current = null; // 관리자가 고친 기록이 우선
        savedJson.current = json;
        commitLedger(next);
      },
      (e) => {
        console.warn("포트폴리오를 불러오지 못했어요", e);
        if (alive && first) setReady(true);
      }
    );
    return () => {
      alive = false;
      unsubscribe();
    };
  }, [authReady, uid, commitLedger, flush]);

  // 저장: 주문·체결이 몰려도 잠깐 모았다가 한 번에 (탭을 닫을 때는 바로)
  useEffect(() => {
    if (!ready || !uid || loadedUid.current !== uid) return;
    const json = JSON.stringify(ledger); // undefined 필드가 빠져서 Firestore 에 그대로 넣을 수 있다
    if (json === savedJson.current) return;
    pending.current = { uid, json };
    const t = setTimeout(flush, SAVE_DELAY_MS);
    return () => clearTimeout(t);
  }, [ledger, ready, uid, flush]);

  useEffect(() => {
    window.addEventListener("pagehide", flush);
    return () => window.removeEventListener("pagehide", flush);
  }, [flush]);

  // 라이브 시세 시뮬레이션 + 지정가 주문 자동 체결
  useEffect(() => {
    const timer = setInterval(() => {
      const prev = livesRef.current;
      let next: Record<string, Live> = {};
      for (const l of listingsRef.current) {
        const cur = prev[l.id];
        if (!cur) continue;
        if (daysToListing(l) !== undefined) {
          next[l.id] = cur; // 상장 전: 가격 고정
          continue;
        }
        const bias = biasRef.current[l.id] ?? 0;
        const price = nextPrice(l, cur.price, bias);
        const history = cur.history.concat(price);
        if (history.length > MAX_HISTORY) history.shift();
        const qty = tickQty(l, price / cur.price - 1);
        const turnover = price * qty;
        next[l.id] = {
          ...cur,
          price,
          prevClose: cur.prevClose,
          history,
          volume: cur.volume + turnover,
          volumeQty: cur.volumeQty + qty,
          heat: cur.heat * (1 - HEAT_ALPHA) + turnover * HEAT_ALPHA,
          trades: pushTrade(cur.trades, { price, qty, at: Date.now() }),
          minutes: addToMinute(cur.minutes ?? [], Date.now(), price, turnover),
        };
      }
      const { ledger: matched, fills } = matchOrders(ledgerRef.current, (id) => next[id]?.price);
      if (fills.length) {
        for (const f of fills) next = myFlow(withMyFill(next, f.listingId, f.fillPrice!, f.qty), f);
        commitLedger(matched);
        setLastFill(fills[fills.length - 1]);
      } else if (matched !== ledgerRef.current) {
        commitLedger(matched); // 지분이 사라져 취소된 매도 주문
      }
      commitLives(next);
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [commitLedger, commitLives, myFlow]);

  const placeOrder = useCallback(
    (req: OrderRequest): TradeResult => {
      const l = listingsRef.current.find((x) => x.id === req.listingId);
      const dday = l && daysToListing(l);
      if (dday !== undefined) return { ok: false, error: `상장 전이라 아직 거래할 수 없어요 (상장 D-${dday})` };
      const price = livesRef.current[req.listingId]?.price ?? 0;
      const r = placeInLedger(ledgerRef.current, req, price);
      if (!r.ok) return { ok: false, error: r.error };
      commitLedger(r.ledger);
      if (r.order.status === "filled") {
        // 실거래 기록도 남긴다 (사고판 수량만큼 가치가 움직이고, 거래가 활발하면 상장 폐지하지 않는다)
        commitLives(myFlow(withMyFill(livesRef.current, req.listingId, r.order.fillPrice!, r.order.qty), r.order));
      }
      return { ok: true, order: r.order };
    },
    [commitLedger, commitLives, myFlow]
  );

  const cancelOrder = useCallback(
    (orderId: string) => commitLedger(cancelInLedger(ledgerRef.current, orderId)),
    [commitLedger]
  );

  const sellable = useCallback((id: string) => sellableQty(ledger, id), [ledger]);

  // 연습 초기화: 처음 투자금으로 돌아가므로 관리자가 줬던 투자금 기록도 지운다
  const reset = useCallback(() => {
    commitLedger(EMPTY_LEDGER);
    setLastFill(null);
    setGranted(0);
    if (uid && loadedUid.current === uid)
      setDoc(doc(firestore(), PORTFOLIOS, uid), { granted: 0 }, { merge: true }).catch(() => {});
  }, [commitLedger, uid]);

  return (
    <MarketContext.Provider
      value={{
        listings,
        lives,
        cash: ledger.cash,
        granted,
        reserved: reservedCash(ledger),
        holdings: ledger.holdings,
        orders: ledger.orders,
        lastFill,
        ready,
        live,
        listingsLoaded,
        fundamentals,
        liveFlows,
        sellable,
        placeOrder,
        cancelOrder,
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

// 총자산 계산 헬퍼 (지정가 매수로 묶인 돈도 내 자산)
export function usePortfolioTotals() {
  const { lives, cash, reserved, holdings, granted } = useMarket();
  let stockValue = 0;
  let costBasis = 0;
  for (const [id, h] of Object.entries(holdings)) {
    const live = lives[id];
    if (!live) continue;
    stockValue += live.price * h.qty;
    costBasis += h.avg * h.qty;
  }
  const total = cash + reserved + stockValue;
  const principal = SEED_CASH + granted; // 관리자가 더 준 돈은 수익이 아니라 원금
  const totalReturn = ((total - principal) / principal) * 100;
  const evalPL = stockValue - costBasis;
  return { cash, reserved, stockValue, total, totalReturn, evalPL };
}
