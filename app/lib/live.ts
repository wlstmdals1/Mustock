// 서버 전용: 실제 작품 데이터를 종목으로 만든다.
// - 영화: live-movies.ts (상영 중 · 상영 종료 · 개봉 예정 · 명작)
// - KOPIS: 공연 박스오피스 (XML) → 뮤지컬/연극만 채택
// 키가 없거나 실패하면 빈 배열 → 라우트가 시드 종목으로 폴백.

import { genHistory, hashId, LISTINGS, SIGMA, type Category, type Listing } from "./data";
import { daysFromToday, fetchMovies, kstYmd, type RealEntry } from "./live-movies";

// 순위 → 초기가 (상위일수록 높게), 하한 20,000
function priceFromRank(rank: number): number {
  return Math.max(20000, 130000 - (rank - 1) * 8000);
}

// 순위 → 틱당 방향성 (상위 상승 압력, 하위 하락)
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
  bias: number; // 틱당 방향성
  booking: number; // 예매율 근사(%) — 거래량에도 쓰인다
  jitter: number; // 어제 마감 대비 최대 등락 폭
}

// 상태별 가격 모델:
//   상영 중  = 순위가 방향을 정하는 성장주
//   상영 종료 = 막 내려간 직후엔 출렁이다가 8주에 걸쳐 차분해진다
//   명작     = 거의 안 움직이는 우량주
//   개봉 예정 = 기대감으로 크게 출렁이는 테마주
function pricing(e: RealEntry): Pricing {
  const sigma = SIGMA[e.category];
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

function pick(block: string, tag: string): string | null {
  const m = block.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`));
  if (!m) return null;
  return m[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/, "$1").trim();
}

// KOPIS 포스터는 "/upload/..." 처럼 사이트 경로로 오기도 하고, http 로 오기도 한다 → https 절대 주소로
function kopisPoster(raw: string | null): string | undefined {
  if (!raw) return undefined;
  if (raw.startsWith("/")) return `https://www.kopis.or.kr${raw}`;
  return raw.replace(/^http:\/\//, "https://");
}

function kopisCategory(cate: string): Category | null {
  if (cate.includes("뮤지컬")) return "뮤지컬";
  if (cate.includes("연극")) return "연극";
  return null;
}

async function fetchKopis(dt: string): Promise<RealEntry[]> {
  const key = process.env.KOPIS_API_KEY;
  if (!key) return [];
  try {
    const url = `https://www.kopis.or.kr/openApi/restful/boxoffice?service=${key}&ststype=day&date=${dt}`;
    const res = await fetch(url, { next: { revalidate: 3600 } });
    if (!res.ok) return [];
    const xml = await res.text();
    const blocks = xml.match(/<boxof>[\s\S]*?<\/boxof>/g) ?? [];
    const out: RealEntry[] = [];
    for (const b of blocks) {
      const title = pick(b, "prfnm");
      const rnum = pick(b, "rnum");
      const cate = pick(b, "cate") ?? "";
      const area = pick(b, "area") ?? "";
      const period = pick(b, "prfpd") ?? ""; // "2024.01.01~2024.03.31"
      const category = kopisCategory(cate);
      if (title && rnum && category) {
        out.push({
          title,
          rank: Number(rnum),
          category,
          source: "KOPIS",
          info: `${cate} 박스오피스 ${rnum}위${area ? ` · ${area}` : ""}`,
          openDay: daysFromToday(period),
          poster: kopisPoster(pick(b, "poster")),
        });
      }
    }
    return out;
  } catch {
    return [];
  }
}

// seq = 같은 상태 안에서의 순번 (종목 코드용)
function toListing(e: RealEntry, seq: number): Listing {
  // 영화는 출처와 상관없이 같은 제목이면 같은 종목 (개봉 예정 → 상영 중 → 상영 종료로 이어진다)
  const id = hashId((e.category === "영화" ? "KOBIS" : e.source) + "|" + e.title.replace(/\s+/g, ""));
  const seed = Math.abs(
    [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7)
  );
  const p = pricing(e);
  // 상장 전(개봉 예정)에는 거래가 없으니 가격이 움직인 기록도 없다 → 상장 예정가로 평평하게
  const preListed = e.status === "개봉 예정";
  const jitter = preListed ? 0 : ((seed % 100) / 100 - 0.5) * p.jitter;
  const prefix = e.category === "영화" ? TICKER_PREFIX[e.status ?? "상영 중"] : "P";
  return {
    id,
    ticker: `${prefix}${String(e.rank ?? seq).padStart(2, "0")}`,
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
      tags: (e.rank !== undefined && e.rank <= 3) || (e.status === "개봉 예정" && seq <= 2) ? ["화제"] : [],
      news: [e.info],
    },
    rank: e.rank,
    source: e.source,
    status: e.status,
    delistIn: e.delistIn,
    disclosures: e.disclosures,
    bias: preListed ? 0 : p.bias,
    poster: e.poster,
  };
}

export async function getLiveListings(): Promise<Listing[]> {
  const dt = kstYmd(1); // 박스오피스는 전일 집계
  const [movies, kopis] = await Promise.all([fetchMovies(dt), fetchKopis(dt)]);
  const real = [...movies, ...kopis];
  if (real.length === 0) return [];
  // 중복 제목 제거, 상태별 순번 매기기
  const seen = new Set<string>();
  const seqs = new Map<string, number>();
  const out: Listing[] = [];
  for (const e of real) {
    const group = e.status ?? e.source;
    const seq = (seqs.get(group) ?? 0) + 1;
    const l = toListing(e, seq);
    if (seen.has(l.id)) continue;
    seen.add(l.id);
    seqs.set(group, seq);
    out.push(l);
  }
  return out;
}

// 지금 사이트에 보이는 작품: 실데이터가 있으면 실데이터, 없으면 시드 작품
export async function currentListings(): Promise<{ live: boolean; listings: Listing[] }> {
  const live = await getLiveListings();
  return live.length > 0 ? { live: true, listings: live } : { live: false, listings: LISTINGS };
}
