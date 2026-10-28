// 서버 전용: 현재 박스오피스 상위작을 실시간으로 종목화한다.
// - KOBIS: 영화 일별 박스오피스 (JSON)
// - KOPIS: 공연 박스오피스 (XML) → 뮤지컬/연극만 채택
// 키가 없거나 실패하면 빈 배열 → 라우트가 시드 종목으로 폴백.

import {
  genHistory,
  hashId,
  LISTINGS,
  SIGMA,
  type Category,
  type Listing,
  type Origin,
  type Rating,
  type WorkInfo,
} from "./data";

// 어제 날짜 (KST, 박스오피스는 전일 집계)
function targetDate(): string {
  const now = new Date(Date.now() + 9 * 3600 * 1000);
  now.setUTCDate(now.getUTCDate() - 1);
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  return `${y}${m}${d}`;
}

// "2024-02-22" / "2024.02.22" → 오늘(KST) 기준 일수 차이 (음수 = 지난 날짜)
function daysFromToday(date: string): number | undefined {
  const m = date.match(/(\d{4})[.-](\d{2})[.-](\d{2})/);
  if (!m) return undefined;
  const now = new Date(Date.now() + 9 * 3600 * 1000);
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const target = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Math.round((target - today) / 86400000);
}

// 순위 → 초기가 (상위일수록 높게), 하한 20,000
function priceFromRank(rank: number): number {
  return Math.max(20000, 130000 - (rank - 1) * 8000);
}

// 순위 → 틱당 방향성 (상위 상승 압력, 하위 하락)
function rankToBias(rank: number): number {
  const c = Math.min(Math.max(rank, 1), 10);
  return (5.5 - c) * 0.0004;
}

function pick(block: string, tag: string): string | null {
  const m = block.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`));
  if (!m) return null;
  return m[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/, "$1").trim();
}

interface RealEntry {
  title: string;
  rank: number;
  category: Category;
  source: "KOBIS" | "KOPIS";
  info: string;
  origin?: Origin;
  openDay?: number;
  audience?: number;
  revenue?: number; // 억 원
  poster?: string;
  synopsis?: string; // 줄거리 (없으면 순위 문구)
  detail?: Partial<WorkInfo>; // 장르·감독·출연·등급 등 실제 작품 정보
}

// 평점은 이 표 수 이상일 때만 보여 준다 (개봉 초 1~2표짜리 10점 같은 값 방지). 바꾸면 WorkSections 안내 문구도 같이
const MIN_VOTES = 10;

interface TmdbMovie {
  poster?: string;
  overview?: string;
  score?: number;
}

// TMDB: 한글 제목 + 개봉 연도로 영화 찾기 → 포스터·줄거리·관람객 평점 (서버에서만 → 키가 브라우저에 안 나감)
// 연도로 못 찾으면 연도 없이 한 번 더. 못 찾으면 빈 값 → 화면은 첫 글자·순위 문구로 표시
async function tmdbMovie(title: string, openDt?: string): Promise<TmdbMovie> {
  const key = process.env.TMDB_API_KEY;
  if (!key) return {};
  const year = openDt?.slice(0, 4);
  const base = `https://api.themoviedb.org/3/search/movie?api_key=${key}&language=ko-KR&region=KR&query=${encodeURIComponent(title)}`;
  try {
    for (const url of year ? [`${base}&primary_release_year=${year}`, base] : [base]) {
      // 작품 정보는 거의 안 바뀌니 하루 캐시
      const res = await fetch(url, { next: { revalidate: 86400 } });
      if (!res.ok) return {};
      const json = await res.json();
      const hit = (json?.results ?? []).find((m: { poster_path?: string | null }) => m.poster_path) as
        | { poster_path: string; overview?: string; vote_average?: number; vote_count?: number }
        | undefined;
      if (hit) {
        return {
          poster: `https://image.tmdb.org/t/p/w185${hit.poster_path}`,
          overview: hit.overview?.trim() || undefined,
          score:
            (hit.vote_count ?? 0) >= MIN_VOTES && hit.vote_average
              ? Math.round(hit.vote_average * 10) / 10
              : undefined,
        };
      }
    }
  } catch {
    // 없어도 되는 정보
  }
  return {};
}

// KOBIS 관람등급 이름 → 사이트 등급
function toRating(grade: string | undefined): Rating | undefined {
  if (!grade) return undefined;
  if (grade.includes("전체")) return "전체";
  if (grade.includes("12")) return "12세";
  if (grade.includes("15")) return "15세";
  if (grade.includes("청소년") || grade.includes("18") || grade.includes("제한")) return "19세";
  return undefined;
}

// KOBIS 영화 상세: 장르·감독·출연·관람등급·배급사·상영시간
async function kobisDetail(key: string, movieCd: string): Promise<Partial<WorkInfo>> {
  try {
    const res = await fetch(
      `https://www.kobis.or.kr/kobisopenapi/webservice/rest/movie/searchMovieInfo.json?key=${key}&movieCd=${movieCd}`,
      { next: { revalidate: 86400 } }
    );
    if (!res.ok) return {};
    const m = (await res.json())?.movieInfoResult?.movieInfo as
      | {
          showTm?: string;
          genres?: { genreNm: string }[];
          directors?: { peopleNm: string }[];
          actors?: { peopleNm: string }[];
          audits?: { watchGradeNm: string }[];
          companys?: { companyNm: string; companyPartNm: string }[];
        }
      | undefined;
    if (!m) return {};
    const company = (part: string) => m.companys?.find((c) => c.companyPartNm === part)?.companyNm;
    return {
      genres: m.genres?.map((g) => g.genreNm) ?? [],
      director: m.directors?.map((d) => d.peopleNm).join(", ") || undefined,
      cast: m.actors?.slice(0, 8).map((a) => a.peopleNm) ?? [],
      rating: toRating(m.audits?.[0]?.watchGradeNm),
      producer: company("배급사") ?? company("제작사"),
      runtime: Number(m.showTm) || undefined,
    };
  } catch {
    return {};
  }
}

// KOPIS 포스터는 "/upload/..." 처럼 사이트 경로로 오기도 하고, http 로 오기도 한다 → https 절대 주소로
function kopisPoster(raw: string | null): string | undefined {
  if (!raw) return undefined;
  if (raw.startsWith("/")) return `https://www.kopis.or.kr${raw}`;
  return raw.replace(/^http:\/\//, "https://");
}

async function fetchKobis(dt: string): Promise<RealEntry[]> {
  const key = process.env.KOBIS_API_KEY;
  if (!key) return [];
  try {
    const base = `https://www.kobis.or.kr/kobisopenapi/webservice/rest/boxoffice/searchDailyBoxOfficeList.json?key=${key}&targetDt=${dt}`;
    // 전체 순위 + 한국 영화만 따로 받아 국내/해외를 구분한다
    const [all, korean] = await Promise.all(
      [base, `${base}&repNationCd=K`].map(async (url) => {
        const res = await fetch(url, { next: { revalidate: 3600 } });
        if (!res.ok) return [];
        const json = await res.json();
        return (json?.boxOfficeResult?.dailyBoxOfficeList ?? []) as Array<{
          rank: string;
          movieCd: string;
          movieNm: string;
          openDt: string;
          audiAcc: string;
          salesAcc: string;
        }>;
      })
    );
    const koreanCds = new Set(korean.map((m) => m.movieCd));
    const [tmdb, details] = await Promise.all([
      Promise.all(all.map((m) => tmdbMovie(m.movieNm, m.openDt))),
      Promise.all(all.map((m) => kobisDetail(key, m.movieCd))),
    ]);
    return all.map((m, i) => {
      const acc = Number(m.audiAcc || 0);
      const sales = Number(m.salesAcc || 0);
      return {
        poster: tmdb[i].poster,
        synopsis: tmdb[i].overview,
        detail: { ...details[i], score: tmdb[i].score },
        title: m.movieNm,
        rank: Number(m.rank),
        category: "영화" as const,
        source: "KOBIS" as const,
        info: acc
          ? `박스오피스 ${m.rank}위 · 누적 ${Math.round(acc / 10000)}만 관객`
          : `박스오피스 ${m.rank}위`,
        origin: koreanCds.has(m.movieCd) ? "국내" : "해외",
        openDay: m.openDt ? daysFromToday(m.openDt) : undefined,
        audience: acc || undefined,
        revenue: sales ? Math.round(sales / 1e8) : undefined,
      };
    });
  } catch {
    return [];
  }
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

function toListing(e: RealEntry): Listing {
  const id = hashId(e.source + "|" + e.title.replace(/\s+/g, ""));
  const seed = Math.abs(
    [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7)
  );
  const base = priceFromRank(e.rank);
  const sigma = SIGMA[e.category];
  const jitter = ((seed % 100) / 100 - 0.5) * 0.06; // ±3%
  const prefix = e.source === "KOBIS" ? "M" : "P";
  return {
    id,
    ticker: `${prefix}${String(e.rank).padStart(2, "0")}`,
    title: e.title,
    category: e.category,
    basePrice: base,
    prevClose: Math.round(base * (1 - jitter)),
    sharesTotal: 100000,
    sigma,
    synopsis: e.synopsis ?? e.info,
    history: genHistory(seed, base, sigma),
    info: {
      origin: e.origin,
      genres: [],
      cast: [],
      openDay: e.openDay,
      audience: e.audience,
      revenue: e.revenue,
      ...e.detail,
      // 예매율 대신 순위로 인기도를 근사 (1위 ≈ 12%)
      booking: Math.max(0.5, 13 - e.rank * 1.2),
      tags: e.rank <= 3 ? ["화제"] : [],
      news: [e.info],
    },
    rank: e.rank,
    source: e.source,
    bias: rankToBias(e.rank),
    poster: e.poster,
  };
}

export async function getLiveListings(): Promise<Listing[]> {
  const dt = targetDate();
  const [kobis, kopis] = await Promise.all([fetchKobis(dt), fetchKopis(dt)]);
  const real = [...kobis, ...kopis];
  if (real.length === 0) return [];
  // 중복 제목 제거
  const seen = new Set<string>();
  const out: Listing[] = [];
  for (const e of real) {
    const l = toListing(e);
    if (seen.has(l.id)) continue;
    seen.add(l.id);
    out.push(l);
  }
  return out;
}

// 지금 사이트에 보이는 작품: 실데이터가 있으면 실데이터, 없으면 시드 작품
export async function currentListings(): Promise<{ live: boolean; listings: Listing[] }> {
  const live = await getLiveListings();
  return live.length > 0 ? { live: true, listings: live } : { live: false, listings: LISTINGS };
}
