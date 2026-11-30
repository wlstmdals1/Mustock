"use client";

import {
  createContext,
  startTransition,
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
import { CATEGORIES, daysToListing, LISTINGS, SEED_CASH, type Listing, type TradeFlow } from "./data";
import { firebaseConfigured, firestore, PORTFOLIOS } from "./firebase";
import { FLOW_FADE_HOURS, kstDayStart, withNews } from "./impact";
import {
  advance,
  HEAT_ALPHA,
  MAX_HISTORY,
  MAX_TRADES,
  priceNow,
  simulateToday,
  TICK_MS,
  type SimInputs,
  type SimState,
} from "./sim";
import { subscribeRecentNotices, type Notice } from "./notices";
import {
  cancelOrder as cancelInLedger,
  checkIn as checkInLedger,
  placePrediction,
  settlePredictions as settleInLedger,
  unlockBadges as unlockInLedger,
  type Checkin,
  type Prediction,
  addAlert,
  allotSubscription,
  cancelSubscription,
  checkAlerts,
  matchOrders,
  removeAlert,
  type PriceAlert,
  payDividends,
  reconcileHoldings,
  subscribe,
  type Dividend,
  type Subscription,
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
import { loadIpoDemand, putIpo, removeIpo } from "./ipo";
import { DIVIDEND_DAYS, dividendOf } from "./dividends";
import { applyGame, claimMissions as claimMissionsInLedger, creditSets, markNews, mergeLevelUp, seedGame, type Game, type LevelUp } from "./game";
import { addCards, cardsFromFills, cardsFromStatus, seedCards, type Card, type NewCard } from "./cards";
import { spendable, spendOnWreath as spendOnWreathInLedger, type SentWreath, type WreathTier } from "./wreath-core";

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
  lastSettled: Order[]; // 이번 접속에서 상장 폐지로 정산한 회수 (알림용)
  subs: Subscription[]; // 공모주 청약 (최신순)
  lastAllotted: Subscription[]; // 이번 접속에서 배정받은 공모주 (알림용)
  dividends: Dividend[]; // 받은 흥행 배당 (최신순)
  lastDividends: Dividend[]; // 이번 접속에서 받은 흥행 배당 (알림용)
  alerts: PriceAlert[]; // 목표가 알림 (최신순)
  lastFired: PriceAlert[]; // 이번 접속에서 목표가에 닿은 알림 (알림용)
  notices: Notice[]; // 작품을 고른 최근 관리자 공시 (알림함용)
  bonus: number; // 받은 보상 합계 (출석·흥행 예측) — 원금으로 본다
  spent: number; // 응원 화환에 쓴 돈 합계 — 수익률 계산 때 번 돈으로 친다
  sentWreaths: SentWreath[]; // 보낸 화환 (최신순)
  spendOnWreath: (w: { listingId: string; tier: WreathTier }, canSpend: number) => { ok: true } | { ok: false; error: string }; // 화환 값만큼 현금에서
  checkin: Checkin | undefined;
  badges: Record<string, number>; // 달성한 업적 → 시각
  predictions: Prediction[]; // 흥행 예측 (최신순)
  lastBadges: string[]; // 이번 접속에서 새로 달성한 업적 (알림용)
  lastPredictions: Prediction[]; // 이번 접속에서 채점된 흥행 예측 (알림용)
  game: Game; // 관객 레벨 · 오늘의 미션 (game.ts)
  lastLevelUp: LevelUp | null; // 이번 접속에서 오른 레벨 (레벨 업 창)
  claimMissions: (predictOpen: boolean) => { ok: true } | { ok: false; error: string };
  markNewsRead: () => void; // 작품 소식 기사를 열었을 때 (예측 문제가 없는 날의 미션)
  cards: Record<string, Card>; // 포스터 카드 (cards.ts)
  lastCards: NewCard[]; // 이번 접속에서 새로 받은 카드 (카드 창)
  chooseTitle: (title: string) => void; // 랭킹에 보일 대표 칭호
  checkIn: () => { ok: true; reward: number; streak: number } | { ok: false; error: string };
  predict: (p: Omit<Prediction, "at" | "result" | "answer" | "settledAt">, deadline: number) => TradeResult;
  settlePredictions: (resultOf: (qid: string) => { winner: string; answer: string } | undefined) => void;
  unlockBadges: (ids: string[]) => void;
  addPriceAlert: (listingId: string, price: number) => TradeResult;
  removePriceAlert: (id: string) => void;
  subscribeIpo: (listingId: string, qty: number) => TradeResult;
  cancelIpo: (listingId: string) => void;
  ready: boolean; // 내 포트폴리오 불러오기 완료 여부 (로그인 전에는 바로 true)
  live: boolean; // 실데이터 라이브 모드 여부
  listingsLoaded: boolean; // 종목 로드 시도 완료 여부
  listingsFailed: boolean; // 시도는 끝났는데 실제 작품 목록을 한 번도 못 받음 (화면에는 아직 예시 작품뿐)
  reloadListings: () => Promise<void>; // 작품 목록을 지금 다시 받는다 (관리자가 직접 상장·상장 폐지한 뒤)
  fundamentals: Record<string, Fundamental>;
  liveFlows: Record<string, TradeFlow[]>; // 서버 목록 이후 실시간으로 받은 회원 체결 (작품의 orderFlow 와 합쳐 본다)
  sellable: (id: string) => number;
  placeOrder: (req: OrderRequest) => TradeResult;
  cancelOrder: (orderId: string) => void;
}

const MarketContext = createContext<MarketState | null>(null);

const SAVE_DELAY_MS = 800;
const LEGACY_STORAGE_KEY = "stage.portfolio.v1"; // 예전 버전(브라우저 저장)의 포트폴리오
const POLL_MS = 1000; // 1초마다 새 틱(4초 간격, 모든 화면 공통 시각)이 왔는지 본다
const CATCH_UP_MAX = 900; // 이보다 많은 틱(1시간)이 밀렸으면(탭이 오래 잠들어 있었으면) 오늘 시세를 처음부터 다시 계산
const SLICE_MS = 12; // 시세를 다시 계산할 때 이만큼마다 화면에 그릴 틈을 준다
const MAX_MINUTES = 2 * 24 * 60; // 분봉은 최근 이틀치까지


// 이번 틱을 1분 봉에 더한다 (같은 분이면 고가·저가·종가·거래대금 갱신, 새 분이면 새 봉).
// 배열에 바로 붙인다 — 작품마다 수천 개라 틱마다 복사하지 않는다 (분봉을 읽는 series.ts 는 배열 자체를 비교하지 않는다).
// 봉 객체는 새로 만들어 넣는다
function addToMinute(bars: MinuteBar[], at: number, price: number, turnover: number): void {
  const t = Math.floor(at / 60000) * 60000;
  const last = bars[bars.length - 1];
  if (last?.t === t) {
    bars[bars.length - 1] = {
      ...last,
      high: Math.max(last.high, price),
      low: Math.min(last.low, price),
      close: price,
      volume: last.volume + turnover,
    };
    return;
  }
  const open = last?.close ?? price;
  bars.push({ t, open, high: Math.max(open, price), low: Math.min(open, price), close: price, volume: turnover });
}
const ZERO_GAME: Game = { xp: 0, level: 1 };
const EMPTY_CARDS: Record<string, Card> = {};
const EMPTY_WREATHS: SentWreath[] = [];
const EMPTY_LEDGER: Ledger = { cash: SEED_CASH, holdings: {}, orders: [], game: { xp: 0, level: 1 } };
// 이 탭(접속)을 가리키는 id: 계좌를 저장할 때 적어 두고, 다른 탭·기기가 저장한 기록과 구별한다 (보안용이 아니라 구별용)
const SESSION = `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
const EMPTY_BADGES: Record<string, number> = {};
const EMPTY_PREDICTIONS: Prediction[] = [];

function readLegacyLedger(): Ledger | null {
  try {
    const raw = localStorage.getItem(LEGACY_STORAGE_KEY);
    return raw ? parseLedger(JSON.parse(raw), SEED_CASH) : null;
  } catch {
    return null;
  }
}

// 처음 그리는 시세: 서버·브라우저가 같은 값 (시각에 따라 달라지는 실제 시세는 화면이 뜬 뒤 sim.ts 로 계산한다)
function flatLives(listings: Listing[]): Record<string, Live> {
  const out: Record<string, Live> = {};
  for (const l of listings) {
    out[l.id] = { price: l.basePrice, prevClose: l.prevClose, history: [l.basePrice], volume: 0, volumeQty: 0, heat: 0, trades: [], minutes: [] };
  }
  return out;
}

function pushTrade(trades: Trade[], t: Trade): Trade[] {
  const next = trades.concat(t);
  return next.length > MAX_TRADES ? next.slice(-MAX_TRADES) : next;
}

function pushHistory(history: number[], price: number): number[] {
  const next = history.concat(price);
  return next.length > MAX_HISTORY ? next.slice(-MAX_HISTORY) : next;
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

// 다른 회원의 체결: 체결 내역·거래대금에 넣는다 (가치는 회원 거래 효과로 다시 계산한다)
function withOtherFill(lives: Record<string, Live>, id: string, t: TradeFlow): Record<string, Live> {
  const cur = lives[id];
  if (!cur) return lives;
  const amount = cur.price * t.qty;
  return {
    ...lives,
    [id]: {
      ...cur,
      volume: cur.volume + amount,
      volumeQty: cur.volumeQty + t.qty,
      heat: cur.heat + amount * HEAT_ALPHA,
      trades: pushTrade(cur.trades, { price: cur.price, qty: t.qty, at: t.at }),
    },
  };
}

export function MarketProvider({ children }: { children: ReactNode }) {
  const [listings, setListings] = useState<Listing[]>(LISTINGS);
  const [lives, setLives] = useState<Record<string, Live>>(() => flatLives(LISTINGS));
  const [ledger, setLedger] = useState<Ledger>(EMPTY_LEDGER);
  const [lastFill, setLastFill] = useState<Order | null>(null);
  const [lastSettled, setLastSettled] = useState<Order[]>([]); // 방금 상장 폐지로 정산한 회수
  const [lastAllotted, setLastAllotted] = useState<Subscription[]>([]); // 방금 배정받은 공모주
  const [lastDividends, setLastDividends] = useState<Dividend[]>([]); // 방금 받은 흥행 배당
  const [lastFired, setLastFired] = useState<PriceAlert[]>([]); // 방금 목표가에 닿은 알림
  const [notices, setNotices] = useState<Notice[]>([]); // 작품을 고른 최근 관리자 공시
  const [lastBadges, setLastBadges] = useState<string[]>([]); // 방금 달성한 업적
  const [lastPredictions, setLastPredictions] = useState<Prediction[]>([]); // 방금 채점된 흥행 예측
  const [lastLevelUp, setLastLevelUp] = useState<LevelUp | null>(null); // 방금 오른 레벨
  const [lastCards, setLastCards] = useState<NewCard[]>([]); // 방금 받은 포스터 카드
  const [granted, setGranted] = useState(0); // 관리자가 더 준 투자금 (수익률 계산 때 원금으로 본다)
  const [ready, setReady] = useState(false);
  const [live, setLive] = useState(false);
  const [listingsLoaded, setListingsLoaded] = useState(false);
  const [listingsReal, setListingsReal] = useState(false);

  // 주문 검증·틱 루프가 즉시 최신 값을 읽도록 ref 를 진실의 원천으로 두고,
  // 바꿀 때는 ref 를 먼저 갱신한 뒤 상태로 반영한다 (연속 클릭에도 잔고 초과 불가).
  const livesRef = useRef(lives);
  const ledgerRef = useRef(ledger);
  const listingsRef = useRef(listings);
  const loadedUid = useRef<string | null>(null); // 지금 ledger 가 어느 계정 것인지 (포트폴리오 부분에서 정한다)
  const guestRef = useRef(false); // 지금 계정이 게스트인지 (공개 거래·청약 기록을 남기지 않는다)

  // 시세 화면 갱신은 낮은 우선순위로: 4초마다 차트·표를 다시 그리는 동안에도 클릭·스크롤·입력이 먼저 처리되고,
  // React 가 그리기를 잘게 나눠서 화면이 멈추지 않는다 (주문·잔고 계산은 ref 의 최신 시세로 바로 한다)
  const commitLives = useCallback((next: Record<string, Live>) => {
    livesRef.current = next;
    startTransition(() => setLives(next));
  }, []);
  const commitLedger = useCallback((next: Ledger) => {
    ledgerRef.current = next;
    setLedger(next);
  }, []);
  // 이 화면에서 한 일(체결·출석·예측 적중·업적)로 바뀐 원장: 경험치를 붙이고 레벨이 오르면 알린다 (game.ts).
  // 다른 기기에서 받아 온 원장은 commitLedger 로 그대로 (거기서 이미 붙였다)
  // 새로 체결된 주문으로 받는 포스터 카드도 여기서 (투자 → 일반·프리미어, 최종 막 정산 → 커튼콜, cards.ts)
  const commitPlay = useCallback(
    (next: Ledger) => {
      const prev = ledgerRef.current;
      const r = applyGame(prev, next);
      const c = addCards(r.ledger, cardsFromFills(prev, r.ledger, (id) => listingsRef.current.find((x) => x.id === id)));
      const s = creditSets(c.ledger); // 세트 완성 경험치
      commitLedger(s.ledger);
      const up = mergeLevelUp(r.levelUp, s.levelUp);
      if (up) setLastLevelUp(up);
      if (c.fresh.length) setLastCards(c.fresh);
    },
    [commitLedger]
  );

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

  // 시세 계산 (sim.ts): 작품마다 마지막으로 계산한 틱. 계산은 늘 서버에서 받은 그대로의 작품(raw)으로 한다
  const simRef = useRef<Record<string, SimState>>({});
  const dayRef = useRef(0); // 지금 시세가 어느 날(한국 시간 0시) 것인지
  const rawOf = useCallback((id: string) => (rawListingsRef.current ?? LISTINGS).find((l) => l.id === id), []);
  const simInputs = useCallback(
    (): SimInputs => ({ notices: noticesRef.current, flows: (id) => liveFlowsRef.current[id] ?? [] }),
    []
  );

  // 오늘 0시부터 지금까지 시세를 다시 계산한다 (처음, 1시간마다 새 목록, 날이 바뀔 때, 탭이 오래 잠들었다 깨어날 때)
  // 작품마다 하루치 틱(수만 번)을 다시 돌려서 무겁다 →
  //   - 같은 날, 서버에서 받은 작품 정보가 그대로인 작품은 지금 시세를 그대로 쓴다 (force 면 모두 다시)
  //   - 계산은 SLICE_MS 마다 끊어서 화면이 멈추지 않게 하고, 다 끝나면 한 번에 바꾼다
  //   - 계산 도중 새로 시작하면 앞의 계산은 버린다
  const applySeqRef = useRef(0);
  const applyingRef = useRef(false); // 다시 계산하는 중 (틱 루프는 쉬고 기다린다)
  const rawSigRef = useRef<Record<string, string>>({}); // 지금 시세를 만든 작품 정보
  const applyListings = useCallback(
    async (raw: Listing[], force = false) => {
      const seq = ++applySeqRef.current;
      applyingRef.current = true;
      const now = Date.now();
      // 효과가 끝난 실시간 체결은 버린다
      const cutoff = now - FLOW_FADE_HOURS * 3600000;
      liveFlowsRef.current = Object.fromEntries(
        Object.entries(liveFlowsRef.current).map(([id, list]) => [id, list.filter((t) => t.at >= cutoff)])
      );
      setLiveFlows(liveFlowsRef.current);
      for (const l of raw) for (const t of l.orderFlow ?? []) seenFlowsRef.current.add(t.id);
      // 작품 정보(어제 마감가·흐름)에는 공시·뉴스·회원 거래 효과를 반영해 둔다
      const adjusted = raw.map((l) => withNews(l, noticesRef.current, now, liveFlowsRef.current[l.id]));
      const inputs = simInputs();
      const lives: Record<string, Live> = {};
      const sims: Record<string, SimState> = {};
      const sigs: Record<string, string> = {};
      const kept: string[] = [];
      const sameDay = dayRef.current === kstDayStart(now);
      let sliceStart = performance.now();
      for (let i = 0; i < raw.length; i++) {
        const l = raw[i];
        sigs[l.id] = JSON.stringify(l);
        if (!force && sameDay && simRef.current[l.id] && livesRef.current[l.id] && rawSigRef.current[l.id] === sigs[l.id]) {
          kept.push(l.id); // 바꿀 때의 최신 시세를 쓴다 (계산하는 동안 틱이 지나갔을 수 있다)
          continue;
        }
        const s = simulateToday(l, adjusted[i].prevClose, inputs, now);
        lives[l.id] = s.live;
        sims[l.id] = s.state;
        if (performance.now() - sliceStart > SLICE_MS) {
          await new Promise((r) => setTimeout(r, 0)); // 화면이 그릴 틈
          if (seq !== applySeqRef.current) return; // 더 새 계산이 시작됐다
          sliceStart = performance.now();
        }
      }
      if (seq !== applySeqRef.current) return;
      for (const id of kept) {
        lives[id] = livesRef.current[id];
        sims[id] = simRef.current[id];
      }
      applyingRef.current = false;
      rawSigRef.current = sigs;
      simRef.current = sims;
      dayRef.current = kstDayStart(now);
      appliedNoticesRef.current = new Set(noticesRef.current.map((n) => n.id));
      appliedAtRef.current = now;
      listingsRef.current = adjusted;
      livesRef.current = lives;
      // 목록과 시세는 한 번에 바꾼다 (시세만 낮은 우선순위로 미루면 '새 목록 + 옛 시세'인 화면이 한순간 그려져
      // 작품 화면이 '찾을 수 없어요', 홈 순위표가 빈 화면으로 깜빡인다). 한 시간에 한 번이라 미룰 필요도 없다
      setListings(adjusted);
      setLives(lives);
    },
    [simInputs]
  );

  // 공시·회원 거래가 막 들어왔을 때: 다음 틱을 기다리지 않고 지금 가치를 다시 계산한다
  const reprice = useCallback(
    (lives: Record<string, Live>, id: string): Record<string, Live> => {
      const l = rawOf(id);
      const st = simRef.current[id];
      const cur = lives[id];
      if (!l || !st || !cur || daysToListing(l) !== undefined) return lives;
      const now = Date.now();
      const price = priceNow(l, st, simInputs(), now);
      if (price === cur.price) return lives;
      const minutes = cur.minutes ?? [];
      addToMinute(minutes, now, price, 0);
      return { ...lives, [id]: { ...cur, price, history: pushHistory(cur.history, price), minutes } };
    },
    [rawOf, simInputs]
  );

  // 화면이 뜬 뒤 샘플 작품으로 먼저 시세를 계산한다 (실데이터가 오면 바꾼다)
  useEffect(() => {
    if (!rawListingsRef.current) applyListings(LISTINGS);
  }, [applyListings]);

  // 관리자 공시 (실시간): 새로 올라온 공시는 그 자리에서 가치를 움직이고,
  // 처음 받아 온 지난 공시들은 작품 시세를 다시 만들 때 같이 반영한다
  useEffect(() => {
    if (!firebaseConfigured) return;
    return subscribeRecentNotices((notices) => {
      noticesRef.current = notices;
      setNotices(notices);
      const raw = rawListingsRef.current;
      const fresh = notices.filter((n) => !appliedNoticesRef.current.has(n.id));
      if (!raw || fresh.length === 0) return; // 실데이터를 받을 때 같이 반영된다
      if (fresh.some((n) => n.at < appliedAtRef.current)) {
        applyListings(raw, true);
        return;
      }
      // 공시가 기준 가치에 들어갔으니 그 작품 가치만 다시 계산
      let next = livesRef.current;
      for (const n of fresh) {
        appliedNoticesRef.current.add(n.id);
        next = reprice(next, n.listingId);
      }
      commitLives(next);
    });
  }, [applyListings, commitLives, reprice]);

  // 회원 체결 (실시간): 다른 회원이 사거나 팔면 그 자리에서 가치가 움직인다.
  // 서버 목록은 최대 1시간 저장 + 그 안의 거래 기록은 30분 저장이라 2시간 전 체결부터 받고, 서버에 이미 있던 체결은 건너뛴다
  useEffect(() => {
    return subscribeTrades(Date.now() - 2 * 3600000, (listingId, t) => {
      if (!registerFlow(listingId, t)) return;
      if (!rawListingsRef.current) return; // 실데이터를 받을 때 같이 반영된다
      commitLives(reprice(withOtherFill(livesRef.current, listingId, t), listingId));
    });
  }, [registerFlow, commitLives, reprice]);

  // 내 체결: 거래 기록을 남기고, 사고판 수량만큼 가치를 움직인다
  // 게스트(익명 계정)는 공개 거래 기록을 남길 수 없다 (firestore.rules — 계정을 무한히 만들어 시세를 움직이지 못하게).
  // 그래서 게스트 화면에서도 내 체결로 가치를 움직이지 않는다 (다른 화면과 가격이 달라지지 않게)
  const myFlow = useCallback(
    (lives: Record<string, Live>, o: Order): Record<string, Live> => {
      const uid = loadedUid.current;
      const t = uid && !guestRef.current ? recordTrade(uid, o) : null;
      if (!t || !registerFlow(o.listingId, t)) return lives;
      return reprice(lives, o.listingId);
    },
    [registerFlow, reprice]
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
  const loadRef = useRef<() => Promise<void>>(async () => {});
  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const res = await fetch("/api/listings", { cache: "no-store" });
        if (!res.ok) return;
        const json = (await res.json()) as {
          live: boolean;
          listings: Listing[];
        };
        if (!alive || !json.listings?.length) return;
        rawListingsRef.current = json.listings;
        // 시세 계산이 끝난 뒤에 '받음'으로 (먼저 표시하면 계산하는 동안 받은 작품을 아직 없는 작품으로 본다)
        await applyListings(json.listings);
        setLive(Boolean(json.live));
        setListingsReal(true);
      } catch {
      } finally {
        if (alive) setListingsLoaded(true);
      }
    }
    loadRef.current = load;
    load();
    const t = setInterval(load, 60 * 60 * 1000); // 1시간마다 재확인
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [applyListings]);
  const loadListings = useCallback(() => loadRef.current(), []);

  // 포트폴리오: 로그인한 계정(게스트 포함)마다 Firestore 의 portfolios/{uid} 문서에 저장한다.
  // 로그인 전에는 저장하지 않는 빈 포트폴리오. 불러오기에 실패하면 서버의 기록을 덮어쓰지 않도록 저장도 멈춘다.
  const { user, ready: authReady } = useAuth();
  const uid = user?.id ?? null;
  useEffect(() => {
    guestRef.current = user?.provider === "guest";
  }, [user]);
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
      { ledger: JSON.parse(p.json), updatedAt: serverTimestamp(), updatedBy: SESSION },
      { mergeFields: ["ledger", "updatedAt", "updatedBy"] }
    ).catch(() => {
      savedJson.current = null; // 다음 변경 때 다시 저장
    });
  }, []);

  // 처음 한 번 불러오고, 이후에는 다른 곳이 바꾼 기록(관리자의 초기화·투자금 지급, 같은 계정의 다른 탭·기기)을 받아서 바로 반영한다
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
        // 연결 전에 캐시가 주는 '문서 없음'은 믿지 않는다 (새 회원으로 착각해 빈 계좌를 저장하면 서버의 진짜 계좌를 덮어쓴다)
        if (snap.metadata.fromCache && !snap.exists()) return;
        const data = snap.data();
        if (first) {
          first = false;
          let next = data ? parseLedger(data.ledger, SEED_CASH) : EMPTY_LEDGER;
          // 레벨이 생기기 전부터 쓰던 계좌: 남은 기록으로 경험치를 한 번 채운다 (보상·알림 없이)
          if (!next.game) next = { ...next, game: seedGame(next) };
          if (!next.cards) next = { ...next, cards: seedCards(next) }; // 포스터 카드도 남은 체결 기록으로 (알림 없이)
          if (!data) {
            // 예전 버전이 이 브라우저에 저장해 둔 포트폴리오가 있으면 처음 로그인한 계정으로 옮긴다
            const local = readLegacyLedger();
            if (local) {
              try {
                await setDoc(ref, {
                  ledger: JSON.parse(JSON.stringify(local)),
                  updatedAt: serverTimestamp(),
                  updatedBy: SESSION,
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
        // 계좌 문서가 지워졌다 (관리자가 회원을 정리했거나 본인이 계정을 삭제했다) → 빈 계좌로.
        // 무시하면 화면에 남은 예전 계좌가 다음 변경 때 다시 저장돼 지운 계좌가 되살아난다
        if (!data) {
          pending.current = null;
          savedJson.current = JSON.stringify(EMPTY_LEDGER);
          commitLedger(EMPTY_LEDGER);
          setGranted(0);
          return;
        }
        // 관리자가 고쳤거나 같은 계정의 다른 탭·기기가 저장한 기록: 받아들인다
        // (받지 않으면 이 화면이 다음에 저장할 때 옛 계좌로 덮어써서 다른 곳에서 한 거래가 사라진다)
        if (data.updatedBy === SESSION) return;
        const admin = data.updatedBy === "admin";
        setGranted(typeof data.granted === "number" ? data.granted : 0);
        const next = parseLedger(data.ledger, SEED_CASH);
        const json = JSON.stringify(next);
        if (json === savedJson.current) return;
        // 이 화면에도 아직 저장하지 않은 변경이 있으면(0.8초 안에 양쪽에서 바꾼 경우) 관리자 기록만 이기고, 아니면 곧 이 화면 것이 저장된다.
        // 숨겨진 탭은 양보한다: 타이머가 늦춰져 저장이 1분까지 밀리는 동안 다른 탭의 거래를 옛 계좌로 덮어쓰지 않게
        // (숨겨진 탭의 자동 체결은 받은 계좌에서 다음 틱에 다시 계산된다)
        if (pending.current && !admin && !document.hidden) return;
        pending.current = null;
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

  // 시세: 모든 화면 공통인 4초 틱(시각 기준)마다 다음 가격을 계산하고, 지정가 주문을 자동 체결한다
  useEffect(() => {
    const timer = setInterval(() => {
      if (applyingRef.current) return; // 시세를 다시 계산하는 중 (끝나면 밀린 틱부터 이어 간다)
      const now = Date.now();
      const raw = rawListingsRef.current ?? LISTINGS;
      // 날이 바뀌면 오늘 0시부터 새로
      if (dayRef.current && kstDayStart(now) !== dayRef.current) {
        applyListings(raw, true);
        return;
      }
      const n1 = Math.floor(now / TICK_MS);
      const inputs = simInputs();
      const prev = livesRef.current;
      let next = prev;
      for (const l of raw) {
        const st = simRef.current[l.id];
        const cur = prev[l.id];
        if (!st || !cur || st.n >= n1 || daysToListing(l) !== undefined) continue;
        if (n1 - st.n > CATCH_UP_MAX) {
          applyListings(raw, true); // 탭이 아주 오래 잠들어 있었다: 처음부터 다시
          return;
        }
        // 밀린 틱(다른 탭에 있다 돌아오면 수백 개)을 이어 붙인다: 짧은 배열은 한 번만 복사해서 채우고 끝에서 자른다.
        // 분봉(이틀치, 작품마다 수천 개)은 틱마다 모든 작품을 복사하면 버려지는 메모리가 많아 화면이 끊기므로 같은 배열에 바로 붙인다
        // (분봉을 읽는 series.ts 는 시세(live)가 바뀔 때마다 새로 읽고 배열 자체를 비교하지 않는다)
        const history = cur.history.slice();
        const trades = cur.trades.slice();
        const minutes = cur.minutes ?? [];
        let { volume, volumeQty, heat, price } = cur;
        for (let n = st.n + 1; n <= n1; n++) {
          const t = advance(l, st, n, inputs);
          const turnover = t.price * t.qty;
          price = t.price;
          volume += turnover;
          volumeQty += t.qty;
          heat = heat * (1 - HEAT_ALPHA) + turnover * HEAT_ALPHA;
          history.push(t.price);
          trades.push({ price: t.price, qty: t.qty, at: t.at });
          addToMinute(minutes, t.at, t.price, turnover);
        }
        if (minutes.length > MAX_MINUTES) minutes.splice(0, minutes.length - MAX_MINUTES);
        if (next === prev) next = { ...prev };
        next[l.id] = {
          ...cur,
          price,
          volume,
          volumeQty,
          heat,
          history: history.length > MAX_HISTORY ? history.slice(-MAX_HISTORY) : history,
          trades: trades.length > MAX_TRADES ? trades.slice(-MAX_TRADES) : trades,
          minutes,
        };
      }
      if (next === prev) return; // 아직 새 틱이 아니다
      const { ledger: matched, fills } = matchOrders(ledgerRef.current, (id) => next[id]?.price);
      if (fills.length) {
        for (const f of fills) next = myFlow(withMyFill(next, f.listingId, f.fillPrice!, f.qty), f);
        commitPlay(matched);
        setLastFill(fills[fills.length - 1]);
      } else if (matched !== ledgerRef.current) {
        commitLedger(matched); // 지분이 사라져 취소된 매도 주문
      }
      // 목표가 알림 (내 계좌를 불러온 뒤에만)
      if (loadedUid.current) {
        const alerted = checkAlerts(ledgerRef.current, (id) => next[id]?.price);
        if (alerted.fired.length) {
          commitLedger(alerted.ledger);
          setLastFired(alerted.fired);
        }
      }
      commitLives(next);
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [applyListings, commitLedger, commitLives, commitPlay, myFlow, simInputs]);

  const placeOrder = useCallback(
    (req: OrderRequest): TradeResult => {
      const l = listingsRef.current.find((x) => x.id === req.listingId);
      const dday = l && daysToListing(l);
      if (dday !== undefined) return { ok: false, error: `${l?.category === "영화" ? "개봉" : "개막"} 전이라 아직 거래할 수 없어요 (D-${dday})` };
      const price = livesRef.current[req.listingId]?.price ?? 0;
      const r = placeInLedger(ledgerRef.current, { ...req, title: l?.title, poster: l?.poster }, price);
      if (!r.ok) return { ok: false, error: r.error };
      commitPlay(r.ledger);
      if (r.order.status === "filled") {
        // 실거래 기록도 남긴다 (사고판 수량만큼 가치가 움직이고, 거래가 활발하면 상장 폐지하지 않는다)
        commitLives(myFlow(withMyFill(livesRef.current, req.listingId, r.order.fillPrice!, r.order.qty), r.order));
      }
      return { ok: true, order: r.order };
    },
    [commitPlay, commitLives, myFlow]
  );

  const cancelOrder = useCallback(
    (orderId: string) => commitLedger(cancelInLedger(ledgerRef.current, orderId)),
    [commitLedger]
  );

  // 상장 폐지 정산: 실데이터 목록을 받을 때마다(1시간마다) 보유 작품을 맞춰 본다.
  // 목록에 있으면 마지막 가치를 적어 두고, 6시간 넘게 사라져 있으면 그 가치로 전량 회수 (orders.ts reconcileHoldings)
  // 단, 한 분야(영화·뮤지컬·연극)가 통째로 빠진 목록은 상장 폐지가 아니라 데이터 서버 장애(KOBIS·KOPIS 이용량 초과 등)로 보고
  // 맞춰 보지 않는다 — 사라진 시각도 적지 않으니 장애가 풀리면 아무 일 없던 것처럼 이어진다
  useEffect(() => {
    if (!ready || !live || !loadedUid.current || !rawListingsRef.current) return;
    const present = new Set(listings.map((l) => l.category));
    if (CATEGORIES.some((c) => !present.has(c))) return;
    const byId = new Map(listings.map((l) => [l.id, l]));
    const r = reconcileHoldings(ledgerRef.current, (id) => {
      const l = byId.get(id);
      const price = livesRef.current[id]?.price;
      return l && price ? { price, title: l.title, poster: l.poster } : undefined;
    });
    if (r.ledger === ledgerRef.current) return;
    commitPlay(r.ledger); // 최종 막 정산 → 커튼콜 카드
    if (r.settled.length) setLastSettled(r.settled);
  }, [ready, live, listings, commitPlay]);

  // 포스터 카드: 갖고 있는 작품이 상영·공연 종료되면 커튼콜, 실제 1위가 되면 골드 (실데이터 목록을 받을 때마다)
  useEffect(() => {
    if (!ready || !live || !loadedUid.current || !rawListingsRef.current) return;
    const r = addCards(ledgerRef.current, cardsFromStatus(ledgerRef.current, listings));
    if (!r.fresh.length) return;
    const s = creditSets(r.ledger); // 커튼콜로 세트 완성 → 경험치
    commitLedger(s.ledger);
    setLastCards(r.fresh);
    if (s.levelUp) setLastLevelUp(s.levelUp);
  }, [ready, live, listings, ledger.holdings, commitLedger]);

  // 흥행 배당: 최근 DIVIDEND_DAYS 일 안의 흥행 공시(누적 관객 돌파·1위 등극) 중 아직 안 받은 것을 받는다 (dividends.ts)
  useEffect(() => {
    if (!ready || !live || !loadedUid.current || !rawListingsRef.current) return;
    const since = Date.now() - DIVIDEND_DAYS * 86400000;
    const events = listings.flatMap((l) =>
      (l.disclosures ?? []).flatMap((d) => {
        const div = d.at >= since ? dividendOf(d) : undefined;
        return div ? [{ key: `${l.id}:${d.id}`, listingId: l.id, title: l.title, at: d.at, ...div }] : [];
      })
    );
    const r = payDividends(ledgerRef.current, events);
    if (!r.paid.length) return;
    commitLedger(r.ledger);
    setLastDividends(r.paid);
  }, [ready, live, listings, commitLedger]);

  // ── 공모주 청약 ──
  // 청약: 상장 전날까지 공모가(상장 예정가)로. 청약금은 묶어 두고, 수량은 공개 기록에도 남긴다 (경쟁률)
  const subscribeIpo = useCallback(
    (listingId: string, qty: number): TradeResult => {
      const l = listingsRef.current.find((x) => x.id === listingId);
      const uid = loadedUid.current;
      if (!l || daysToListing(l) === undefined) return { ok: false, error: "사전 예매 기간이 아니에요." };
      if (!uid) return { ok: false, error: "로그인하고 예매해 주세요." };
      const r = subscribe(ledgerRef.current, { listingId, title: l.title, poster: l.poster, qty, price: l.basePrice });
      if (!r.ok) return { ok: false, error: r.error };
      commitLedger(r.ledger);
      if (!guestRef.current) putIpo(uid, listingId, qty); // 게스트 청약은 공개 경쟁률에 넣지 않는다 (firestore.rules)
      return { ok: true };
    },
    [commitLedger]
  );

  const cancelIpo = useCallback(
    (listingId: string) => {
      commitLedger(cancelSubscription(ledgerRef.current, listingId));
      if (loadedUid.current && !guestRef.current) removeIpo(loadedUid.current, listingId);
    },
    [commitLedger]
  );

  // 상장일 배정: 청약한 작품이 상장되면 마감(상장일 0시) 전 청약 수량을 모아 경쟁률대로 배정한다
  const allottingRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!ready || !loadedUid.current || !rawListingsRef.current) return;
    for (const s of ledger.subs ?? []) {
      if (s.status !== "open" || allottingRef.current.has(s.listingId)) continue;
      const l = listings.find((x) => x.id === s.listingId);
      if (!l || daysToListing(l) !== undefined) continue; // 아직 상장 전 (사라진 작품은 상장 폐지 정산 쪽에서 환불)
      allottingRef.current.add(s.listingId);
      const now = Date.now();
      const listedAt = kstDayStart(now) + Math.min(0, l.info.openDay ?? 0) * 86400000;
      loadIpoDemand(s.listingId, listedAt).then((total) => {
        // 못 읽으면 내 청약만으로 (물량 안이면 전량 배정)
        const r = allotSubscription(ledgerRef.current, s.listingId, Math.max(total ?? 0, s.qty));
        allottingRef.current.delete(s.listingId);
        if (!r.sub) return;
        commitPlay(r.ledger); // 사전 예매 배정 → 프리미어 카드
        setLastAllotted((cur) => [...cur, r.sub!]);
      });
    }
  }, [ready, ledger.subs, listings, commitPlay]);

  // ── 목표가 알림 ──
  const addPriceAlert = useCallback(
    (listingId: string, price: number): TradeResult => {
      const l = listingsRef.current.find((x) => x.id === listingId);
      const current = livesRef.current[listingId]?.price;
      if (!l || !current) return { ok: false, error: "존재하지 않는 작품이에요." };
      if (!loadedUid.current) return { ok: false, error: "로그인하고 알림을 걸어 주세요." };
      const r = addAlert(ledgerRef.current, { listingId, title: l.title, price }, current);
      if (!r.ok) return { ok: false, error: r.error };
      commitLedger(r.ledger);
      return { ok: true };
    },
    [commitLedger]
  );

  const removePriceAlert = useCallback((id: string) => commitLedger(removeAlert(ledgerRef.current, id)), [commitLedger]);

  // ── 출석 체크 · 흥행 예측 · 업적 (보상은 원금으로 본다) ──
  const checkIn = useCallback(() => {
    if (!loadedUid.current) return { ok: false as const, error: "로그인하고 출석해 주세요." };
    const r = checkInLedger(ledgerRef.current);
    if (!r.ok) return r;
    commitPlay(r.ledger);
    return { ok: true as const, reward: r.reward, streak: r.streak };
  }, [commitPlay]);

  // 응원 화환: 화환 값만큼 현금에서 빼고 '응원에 쓴 돈'에 더한다 (화환 글은 부르는 쪽이 먼저 Firestore 에 쓴다)
  const spendOnWreath = useCallback(
    (w: { listingId: string; tier: WreathTier }, canSpend: number) => {
      if (!loadedUid.current) return { ok: false as const, error: "로그인하고 보내 주세요." };
      const l = listingsRef.current.find((x) => x.id === w.listingId);
      const r = spendOnWreathInLedger(ledgerRef.current, { ...w, title: l?.title, poster: l?.poster }, canSpend);
      if (!r.ok) return r;
      commitLedger(r.ledger);
      return { ok: true as const };
    },
    [commitLedger]
  );

  const chooseTitle = useCallback(
    (title: string) => {
      if (!loadedUid.current) return;
      const l = ledgerRef.current;
      commitLedger({ ...l, game: { ...(l.game ?? seedGame(l)), title } });
    },
    [commitLedger]
  );

  // 오늘의 미션 셋 다 → 보상 (하루 한 번)
  const markNewsRead = useCallback(() => {
    if (!loadedUid.current) return;
    const next = markNews(ledgerRef.current);
    if (next !== ledgerRef.current) commitLedger(next);
  }, [commitLedger]);

  const claimMissions = useCallback((predictOpen: boolean) => {
    if (!loadedUid.current) return { ok: false as const, error: "로그인하고 받아 주세요." };
    const r = claimMissionsInLedger(ledgerRef.current, Date.now(), predictOpen);
    if (!r.ok) return r;
    commitLedger(r.ledger);
    if (r.levelUp) setLastLevelUp(r.levelUp);
    return { ok: true as const };
  }, [commitLedger]);

  const predict = useCallback(
    (p: Omit<Prediction, "at" | "result" | "answer" | "settledAt">, deadline: number): TradeResult => {
      if (!loadedUid.current) return { ok: false, error: "로그인하고 예측해 주세요." };
      const r = placePrediction(ledgerRef.current, p, deadline);
      if (!r.ok) return r;
      commitLedger(r.ledger);
      return { ok: true };
    },
    [commitLedger]
  );

  const settlePredictions = useCallback(
    (resultOf: (qid: string) => { winner: string; answer: string } | undefined) => {
      if (!loadedUid.current) return;
      const r = settleInLedger(ledgerRef.current, resultOf);
      if (!r.settled.length) return;
      commitPlay(r.ledger);
      setLastPredictions(r.settled);
    },
    [commitPlay]
  );

  const unlockBadges = useCallback(
    (ids: string[]) => {
      if (!loadedUid.current) return;
      const next = unlockInLedger(ledgerRef.current, ids);
      if (next === ledgerRef.current) return;
      const fresh = ids.filter((id) => !ledgerRef.current.badges?.[id]);
      commitPlay(next);
      setLastBadges(fresh);
    },
    [commitPlay]
  );

  const sellable = useCallback((id: string) => sellableQty(ledger, id), [ledger]);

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
        lastSettled,
        subs: ledger.subs ?? [],
        lastAllotted,
        dividends: ledger.dividends ?? [],
        lastDividends,
        alerts: ledger.alerts ?? [],
        lastFired,
        notices,
        bonus: ledger.bonus ?? 0,
        spent: ledger.spent ?? 0,
        sentWreaths: ledger.wreaths ?? EMPTY_WREATHS,
        spendOnWreath,
        checkin: ledger.checkin,
        badges: ledger.badges ?? EMPTY_BADGES,
        predictions: ledger.predictions ?? EMPTY_PREDICTIONS,
        lastBadges,
        lastPredictions,
        game: ledger.game ?? ZERO_GAME,
        lastLevelUp,
        claimMissions,
        markNewsRead,
        cards: ledger.cards ?? EMPTY_CARDS,
        lastCards,
        chooseTitle,
        checkIn,
        predict,
        settlePredictions,
        unlockBadges,
        addPriceAlert,
        removePriceAlert,
        subscribeIpo,
        cancelIpo,
        ready,
        live,
        listingsLoaded,
        listingsFailed: listingsLoaded && !listingsReal,
        reloadListings: loadListings,
        fundamentals,
        liveFlows,
        sellable,
        placeOrder,
        cancelOrder,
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

// 처음 온 사람: 로그인 전이거나 아직 한 번도 주문하지 않았다. 작품 화면에서 투자하기·회수하기만 보이고
// 비교·알림·차트 모양과 지표·창 편집·자세한 거래는 첫 주문 뒤에 드러난다 (배울 것을 천천히)
export function useBeginner(): boolean {
  const { holdings, orders } = useMarket();
  const { user } = useAuth();
  return !user || (orders.length === 0 && Object.keys(holdings).length === 0);
}

// 총자산 계산 헬퍼 (지정가 매수로 묶인 돈도 내 자산)
export function usePortfolioTotals() {
  const { lives, cash, reserved, holdings, granted, bonus, spent } = useMarket();
  let stockValue = 0;
  let costBasis = 0;
  for (const [id, h] of Object.entries(holdings)) {
    // 목록에서 사라진(상장 폐지 정산을 기다리는) 작품은 마지막으로 본 가치로
    const price = lives[id]?.price ?? h.last ?? h.avg;
    stockValue += price * h.qty;
    costBasis += h.avg * h.qty;
  }
  const total = cash + reserved + stockValue;
  const principal = SEED_CASH + granted + bonus; // 관리자가 더 준 돈·출석·예측 보상은 수익이 아니라 원금
  // 응원 화환에 쓴 돈은 번 돈으로 친다 (화환을 보내도 수익률·랭킹이 깎이지 않게)
  const profit = total + spent - principal;
  const totalReturn = (profit / principal) * 100;
  const evalPL = stockValue - costBasis;
  return { cash, reserved, stockValue, total, totalReturn, profit, evalPL, spent, spendable: spendable(total, principal, cash) };
}
