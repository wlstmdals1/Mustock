// 서버 전용: 실제 작품 데이터를 종목으로 만든다.
// - 영화: live-movies.ts (상영 중 · 상영 종료 · 개봉 예정 · 명작)
// - 공연: live-shows.ts (공연 중 · 공연 종료 · 개막 예정, KOPIS 예매 순위)
// 키가 없거나 실패하면 빈 배열 → 라우트가 시드 종목으로 폴백.

import { daysToListing, genHistory, kstYmd, LISTINGS, realListingId, SIGMA, type Category, type Disclosure, type Listing } from "./data";
import { impactOf } from "./feed";
import { kstDayStart, SHOCK_FADE_HOURS } from "./impact";
import { newsFor } from "./naver-news";
import { fetchMovies, manualMovie, type RealEntry } from "./live-movies";
import { fetchShows, manualShow, showKeepDays } from "./live-shows";
import { sharedCache } from "./shared-cache";
import { PHASE_PRODUCTION_BUILD } from "next/constants";
import { loadManual, MANUAL_TAG } from "./manual-server";
import { loadTrades } from "./trades-server";
import { tradeDisclosures } from "./trade-news";

// 순위 → 초기가 (상위일수록 높게), 하한 20,000
function priceFromRank(rank: number): number {
  return Math.max(20000, 130000 - (rank - 1) * 8000);
}

// 순위 → 방향성 (상위 상승 압력, 하위 하락). 시세는 이 값으로 하루 동안 ±3% 안팎 움직인다 (sim.ts)
function rankToBias(rank: number): number {
  const c = Math.min(Math.max(rank, 1), 10);
  return (5.5 - c) * 0.0004;
}

// 누적 관객 → 가치 (10만 ≈ 3만 원, 100만 ≈ 5.6만 원, 1000만 ≈ 9만 원)
function priceFromAudience(audience: number): number {
  return Math.round((20000 + 35000 * Math.log10(audience / 100_000 + 1)) / 100) * 100;
}

interface Pricing {
  base: number;
  sigma: number; // 변동성
  bias: number; // 방향성 (1위 0.0018 ≈ 하루 +3%, sim.ts)
  booking: number; // 예매율 근사(%) — 거래량에도 쓰인다
  jitter: number; // 어제 마감 대비 최대 등락 폭
}

// 공연 예매 순위 → 초기가. 공연 중인 작품이 30편이 넘어서, 순위가 하나 내려갈 때마다 5%씩 낮춘다
// (1위 12만 원 · 10위 약 7.6만 원 · 30위 약 2.7만 원 — 뒤쪽 작품도 하한가에 몰리지 않게)
function priceFromShowRank(rank: number): number {
  return Math.max(20000, Math.round((120000 * 0.95 ** (rank - 1)) / 100) * 100);
}

// 공연: 영화와 같은 상태별 모델을 예매 순위로 (관객 수 집계가 없다)
function showPricing(e: RealEntry, sigma: number): Pricing {
  if (e.status === "상영 종료") {
    const fresh = (e.delistIn ?? 0) / showKeepDays(e.bestRank); // 막 내린 다음 날 1 → 상장 폐지 직전 0
    return {
      base: Math.round((priceFromShowRank(e.bestRank ?? 15) * (0.6 + 0.25 * fresh)) / 100) * 100,
      sigma: sigma * (0.35 + 0.65 * fresh),
      bias: -0.0003 * fresh,
      booking: 0.2 + 1.3 * fresh,
      jitter: 0.01 + 0.03 * fresh,
    };
  }
  if (e.status === "개봉 예정") {
    const rank = e.bestRank ?? 10;
    return { base: priceFromShowRank(rank), sigma: sigma * 1.6, bias: 0.0002, booking: Math.max(0.5, 8 - rank), jitter: 0.06 };
  }
  // 이번 주 예매 순위에 없는 공연 중 작품은 예전 최고 순위보다 한참 아래로
  const rank = e.rank ?? (e.bestRank ?? 15) + 10;
  return { base: priceFromShowRank(rank), sigma, bias: rankToBias(rank) * 0.5, booking: Math.max(0.3, 13 - rank * 0.6), jitter: 0.06 };
}

// 상태별 가격 모델:
//   상영 중  = 순위가 방향을 정하는 성장주
//   상영 종료 = 막 내려간 직후엔 출렁이다가 8주에 걸쳐 차분해진다
//   명작     = 거의 안 움직이는 우량주
//   개봉 예정 = 기대감으로 크게 출렁이는 테마주
function pricing(e: RealEntry): Pricing {
  const sigma = SIGMA[e.category];
  if (e.source === "KOPIS") return showPricing(e, sigma);
  if (e.status === "상영 종료") {
    const fresh = Math.max(0, 1 - ((e.weeksOff ?? 1) - 1) / 8); // 지난주 1 → 9주 전 0
    return {
      base: Math.round((priceFromAudience(e.audience ?? 0) * (1 + 0.15 * fresh)) / 100) * 100,
      sigma: sigma * (0.35 + 0.65 * fresh),
      bias: -0.0003 * fresh,
      booking: 0.2 + 1.3 * fresh,
      jitter: 0.01 + 0.03 * fresh,
    };
  }
  if (e.status === "명작") {
    return { base: priceFromAudience(e.audience ?? 0), sigma: sigma * 0.35, bias: 0, booking: 0.1, jitter: 0.01 };
  }
  // 개봉 예정 · 개봉 첫 주(박스오피스 집계 전): 순위 대신 TMDB 인기도
  if (e.source === "TMDB") {
    const pop = Math.min(e.popularity ?? 0, 300);
    return {
      base: Math.round((25000 + pop * 100) / 100) * 100,
      sigma: sigma * 1.6,
      bias: 0.0002,
      booking: 0.3 + pop / 100,
      jitter: 0.06,
    };
  }
  const rank = e.rank ?? 10;
  // 예매율 대신 순위로 인기도를 근사 (1위 ≈ 12%)
  return { base: priceFromRank(rank), sigma, bias: rankToBias(rank), booking: Math.max(0.5, 13 - rank * 1.2), jitter: 0.06 };
}

const TICKER_PREFIX: Record<string, string> = {
  "상영 중": "M",
  "상영 종료": "E",
  "명작": "C",
  "개봉 예정": "U",
};
// 공연은 분야·상태마다 따로: 뮤지컬 P·Q·R, 연극 D·F·G (공연 중·공연 종료·개막 예정)
const SHOW_TICKER_PREFIX: Record<string, Record<string, string>> = {
  뮤지컬: { "상영 중": "P", "상영 종료": "Q", "개봉 예정": "R" },
  연극: { "상영 중": "D", "상영 종료": "F", "개봉 예정": "G" },
};

// seq = 같은 상태 안에서의 순번 (종목 코드용)
function toListing(e: RealEntry, seq: number): Listing {
  const id = realListingId(e.category, e.source, e.title);
  const seed = Math.abs(
    [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7)
  );
  const p = pricing(e);
  // 상장 전(개봉 예정)에는 거래가 없으니 가격이 움직인 기록도 없다 → 상장 예정가로 평평하게
  const preListed = e.status === "개봉 예정";
  const jitter = preListed ? 0 : ((seed % 100) / 100 - 0.5) * p.jitter;
  const movie = e.category === "영화";
  const prefix = movie ? TICKER_PREFIX[e.status ?? "상영 중"] : SHOW_TICKER_PREFIX[e.category][e.status ?? "상영 중"];
  // 대학로·오픈런 연극 = 재관람 관객이 지키는 마니아 연극
  const mania = e.category === "연극" && e.detail?.genres?.some((g) => g === "대학로" || g === "오픈런");
  return {
    id,
    // 공연은 순위 없이 이어지는 작품(공연 종료 등)이 섞여 있어 순번으로
    ticker: `${prefix}${String(movie ? (e.rank ?? seq) : seq).padStart(2, "0")}`,
    title: e.title,
    category: e.category,
    basePrice: p.base,
    prevClose: Math.round(p.base * (1 - jitter)),
    sharesTotal: 100000,
    sigma: p.sigma,
    synopsis: e.synopsis ?? e.info,
    history: preListed ? Array(60).fill(p.base) : genHistory(seed, p.base, p.sigma),
    info: {
      origin: e.origin,
      genres: [],
      cast: [],
      openDay: e.openDay,
      audience: e.audience,
      revenue: e.revenue,
      ...e.detail,
      booking: p.booking,
      tags: [
        ...((e.rank !== undefined && e.rank <= 3) || (e.status === "개봉 예정" && seq <= 2) ? (["화제"] as const) : []),
        ...(mania ? (["마니아"] as const) : []),
      ],
      news: [e.info],
    },
    rank: e.rank,
    source: e.source,
    ...(e.code && { code: e.code }),
    status: e.status,
    delistIn: e.delistIn,
    tradeActive: e.tradeActive,
    manual: e.manual,
    disclosures: e.disclosures,
    bias: preListed ? 0 : p.bias,
    poster: e.poster,
    ...(e.posters?.length && { posters: e.posters }),
  };
}

// 분야(영화·뮤지컬·연극)마다 순위를 다 받은 목록을 따로 1시간 저장한다. 다시 만들다 못 받으면(던지면) Next 가 저장된 것을 계속 준다
// → 한 분야를 못 받아도(KOBIS 하루 이용량 초과, KOPIS 장애) 그 분야의 마지막 목록이 남고 다른 분야를 막지 않는다.
// 예전에는 전체 목록 하나만 저장해서, 저장 위치가 바뀐 뒤 영화를 못 받는 동안 정상 목록이 한 번도 저장되지 못해
// 영화·연극이 통째로 빠진 목록(뮤지컬만)이 나갔다
const CATEGORIES: Category[] = ["영화", "뮤지컬", "연극"];
class IncompleteEntries extends Error {
  constructor(readonly entries: RealEntry[]) {
    super("분야 순위 일부를 받지 못했어요");
  }
}
const cachedEntries = sharedCache(
  async (category: Category): Promise<RealEntry[]> => {
    const dt = kstYmd(1); // 박스오피스는 전일 집계
    // 실거래가 활발한 종목은 상영·공연 종료여도 상장 폐지하지 않는다
    const { activity } = await loadTrades();
    const r = category === "영화" ? await fetchMovies(dt, activity) : await fetchShows(dt, activity, category);
    if (!r.complete || r.entries.length === 0) {
      console.warn(`[listings] ${category} 순위 일부를 받지 못함 · 받은 작품 ${r.entries.length}편 (저장 안 함)`);
      throw new IncompleteEntries(r.entries);
    }
    return r.entries;
  },
  ["live-entries"],
  { revalidate: 3600, tags: [MANUAL_TAG] }
);

// complete: 작품을 고르는 순위를 모두 받았는지 (아니면 일부 작품이 빠졌을 수 있다)
async function getLiveListings(): Promise<{ listings: Listing[]; complete: boolean }> {
  // 최근 회원 체결은 가치에 반영 (impact.ts)
  // 운영자가 직접 상장한 작품은 뒤에 붙인다 (박스오피스로 이미 상장된 작품이면 그쪽이 남는다).
  // 운영자가 상장 폐지한 작품은 어느 쪽이든 뺀다
  const [{ activity, flows }, manual] = await Promise.all([loadTrades(), loadManual()]);
  // 받아 둔 것이 적은 분야부터 요청이 먼저 줄을 서게 연극을 뮤지컬보다 먼저 시작한다 (목록 순서는 CATEGORIES 그대로)
  const started = new Map(
    (["영화", "연극", "뮤지컬"] as Category[]).map((c) => [
      c,
      cachedEntries(c).then(
        (entries) => ({ entries, complete: true }),
        (e) => ({ entries: e instanceof IncompleteEntries ? e.entries : [], complete: false })
      ),
    ])
  );
  const [got, picked] = await Promise.all([
    Promise.all(CATEGORIES.map((c) => started.get(c)!)),
    Promise.all(manual.adds.map((m) => (m.source === "KOBIS" ? manualMovie(m) : manualShow(m, activity)))),
  ]);
  const found = got.flatMap((g) => g.entries);
  if (found.length === 0) return { listings: [], complete: false };
  const real = [...found, ...picked.filter((e): e is RealEntry => e !== null)];
  // 중복 제목 제거, 상태별 순번 매기기
  const seen = new Set<string>(manual.delisted);
  const seqs = new Map<string, number>();
  const out: Listing[] = [];
  for (const e of real) {
    const group = `${e.category}|${e.status ?? e.source}`;
    const seq = (seqs.get(group) ?? 0) + 1;
    const l = toListing(e, seq);
    if (seen.has(l.id)) continue;
    seen.add(l.id);
    seqs.set(group, seq);
    const flow = flows.get(l.id);
    if (flow) {
      l.orderFlow = flow;
      // 회원 거래 소식(큰손 매수·매도, 거래 급증)을 공시에 붙인다 — 가치에는 영향 없음 (trade-news.ts)
      const news = tradeDisclosures(flow, l.basePrice, Date.now());
      if (news.length) l.disclosures = [...(l.disclosures ?? []), ...news];
    }
    out.push(l);
  }
  await attachNewsImpacts(out);
  return { listings: out, complete: got.every((g) => g.complete) };
}

// 동시에 몇 개씩만 (네이버 API 에 한꺼번에 150번 보내지 않게)
const NEWS_CONCURRENCY = 6;

// 실제 뉴스 영향: 거래 중인 작품마다 최근 기사 중 제목에 작품명이 있고, 제목이 호재·악재로 분류된 것만 붙인다
// (기사 검색은 작품마다 1시간 저장)
async function attachNewsImpacts(listings: Listing[]): Promise<void> {
  const since = Date.now() - SHOCK_FADE_HOURS * 3600000;
  const queue = listings.filter((l) => daysToListing(l) === undefined);
  const worker = async () => {
    for (let l = queue.shift(); l; l = queue.shift()) {
      const hits = ((await newsFor(l)) ?? [])
        .filter((n) => n.headline && n.at >= since)
        .map((n): Disclosure => ({ id: `news-${n.id}`, at: n.at, title: n.title, impact: impactOf(n.title) }))
        .filter((d) => d.impact !== "중립");
      if (hits.length) l.newsImpacts = hits;
    }
  };
  await Promise.all(Array.from({ length: NEWS_CONCURRENCY }, worker));
}

// 순위를 일부 못 받아 작품이 빠졌을 수 있는 목록 (저장하지 않는다)
class IncompleteListings extends Error {
  constructor(readonly listings: Listing[]) {
    super("작품 목록 일부를 받지 못했어요");
  }
}

// 실데이터 목록은 1시간 저장해 두고 모든 화면이 같이 쓴다.
// 순위를 하나라도 못 받으면(KOBIS·KOPIS 장애·이용량 초과, KOBIS 가 어제 집계를 내기 전 새벽) 던져서 저장하지 않는다
// → 저장된 목록이 있으면 Next 가 그것을 계속 주고 다음 요청 때 다시 만든다 (일부 작품이 빠진 목록을 1시간 동안 보여 주지 않게).
// 관리자가 직접 상장·상장 폐지를 바꾸면 MANUAL_TAG 로 바로 비운다 (/api/admin/refresh)
const cachedLiveListings = sharedCache(
  async () => {
    const { listings, complete } = await getLiveListings();
    if (!complete || listings.length === 0) throw new IncompleteListings(listings);
    return { listings, at: Date.now() };
  },
  ["live-listings"],
  { revalidate: 3600, tags: [MANUAL_TAG] }
);

// 정상 목록이 이만큼 오래됐다 = 그동안 다시 만들 때마다 순위 하나가 계속 실패했다 (예: KOPIS 가 지역 코드를 바꿈)
// → 며칠 전 목록에 멈춰 있지 않게, 일부만 받은 목록이라도 따로 1시간 저장해서 쓴다
const STALE_AFTER_MS = 6 * 3600_000;
const cachedPartialListings = sharedCache(
  async () => {
    const { listings } = await getLiveListings();
    if (listings.length === 0) throw new IncompleteListings(listings);
    return { listings, at: Date.now() };
  },
  ["live-listings-partial-v2"], // 저장 모양이 { listings, at } 로 바뀌어 예전 저장분과 섞이지 않게
  { revalidate: 3600, tags: [MANUAL_TAG] }
);

// 실데이터 키가 있는지 (없으면 처음부터 시드 작품으로 운영)
export const liveConfigured = Boolean(process.env.KOBIS_API_KEY || process.env.KOPIS_API_KEY);

// 저장된 목록이 없는데 외부 API 가 실패하는 동안, 목록 만들기(요청 수백 건 · 수십 초)를 요청마다 새로 시작하지 않게 (서버 인스턴스마다):
//   - 이미 만드는 중이면 그것을 같이 기다린다
//   - 실패했으면 RETRY_AFTER_MS 동안은 그 결과를 그대로 쓴다
const RETRY_AFTER_MS = 60_000;
type Current = { live: boolean; listings: Listing[] };

// 저장된 목록의 개봉·개막일(openDay)은 만든 날 기준이라, 한국 시간 자정이 지났으면 지난 날수만큼 당긴다
// (오늘 개봉하는 작품이 저장된 목록 때문에 'D-1' 로 잠겨 거래가 막히지 않게)
function shiftOpenDay(listings: Listing[], at: number): Listing[] {
  const days = Math.round((kstDayStart(Date.now()) - kstDayStart(at)) / 86_400_000);
  if (days <= 0) return listings;
  return listings.map((l) => (typeof l.info.openDay === "number" ? { ...l, info: { ...l.info, openDay: l.info.openDay - days } } : l));
}
let building: Promise<Current> | null = null;
let lastFailure: { at: number; result: Current } | null = null;

// 지금 사이트에 보이는 작품: 실데이터가 있으면 실데이터, 없으면 시드 작품.
// 배포(빌드) 중에는 외부 API 를 부르지 않는다 — 빌드 때 요청 수백 건이 한꺼번에 나가 거절당하고 시드 목록이 저장된 적이 있다
export async function currentListings(): Promise<Current> {
  if (!liveConfigured || process.env.NEXT_PHASE === PHASE_PRODUCTION_BUILD) return { live: false, listings: LISTINGS };
  if (lastFailure && Date.now() - lastFailure.at < RETRY_AFTER_MS) return lastFailure.result;
  building ??= (async (): Promise<Current> => {
    let stale: Listing[] = [];
    try {
      const { listings, at } = await cachedLiveListings();
      if (Date.now() - at < STALE_AFTER_MS) {
        lastFailure = null;
        return { live: true, listings: shiftOpenDay(listings, at) };
      }
      stale = shiftOpenDay(listings, at);
      // 일부만 받은 목록에 분야(영화·뮤지컬·연극)가 통째로 없으면 그 분야는 마지막 정상 목록 것을 그대로 쓴다
      // (한 분야의 순위를 계속 못 받아서 연극이 사이트에서 통째로 사라진 적이 있다)
      const saved = await cachedPartialListings();
      const partial = shiftOpenDay(saved.listings, saved.at);
      const have = new Set(partial.map((l) => l.category));
      lastFailure = null;
      return { live: true, listings: [...partial, ...stale.filter((l) => !have.has(l.category))] };
    } catch (e) {
      // 저장된 정상 목록이 없거나 너무 오래됐는데 새로 만들지 못했을 때만 여기로 온다.
      // 일부라도 받았으면 그것(저장하지 않는다), 아니면 오래된 정상 목록, 그것도 없으면 시드 작품
      const partial = e instanceof IncompleteListings ? e.listings : [];
      const listings = partial.length ? partial : stale;
      const result = listings.length ? { live: true, listings } : { live: false, listings: LISTINGS };
      lastFailure = { at: Date.now(), result };
      return result;
    } finally {
      building = null;
    }
  })();
  return building;
}
