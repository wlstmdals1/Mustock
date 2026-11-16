// 서버 전용: 영화 종목 목록 (키가 브라우저에 나가지 않는다)
// - 상영 중: KOBIS 어제 박스오피스 10위
// - 상영 종료: 최근 주간 박스오피스 10위 안에 들었던 영화. 흥행할수록 오래 남고, 기준을 넘기면 상장 폐지
//   (실거래가 활발하면 상장 폐지하지 않는다)
// - 개봉 예정: TMDB 한국 개봉 예정작 중 인기순
// - 명작: 아래 CLASSICS 고정 목록
// 작품 정보는 KOBIS(장르·감독·출연·등급·배급), 포스터·줄거리·평점은 TMDB.

import {
  kstToday,
  kstYmd,
  realListingId,
  type Category,
  type Disclosure,
  type MovieStatus,
  type Origin,
  type Rating,
  type TradeActivity,
  type WorkInfo,
} from "./data";
import {
  boxOfficeDisclosures,
  debutDisclosures,
  keptDisclosure,
  manualDisclosure,
  statusDisclosures,
  type DayChart,
} from "./disclosures";
import type { ManualAdd } from "./manual-server";
import { cachedText } from "./api-cache";

const KOBIS = "https://www.kobis.or.kr/kobisopenapi/webservice/rest";
const TMDB = "https://api.themoviedb.org/3";
const DAY = 86400;

export interface RealEntry {
  title: string;
  category: Category;
  source: "KOBIS" | "KOPIS" | "TMDB";
  status?: MovieStatus; // 공연도 같은 값 (화면에는 공연 중·공연 종료·개막 예정으로)
  info: string; // 한 줄 요약 (줄거리가 없을 때 시놉시스로도 쓴다)
  rank?: number; // 박스오피스 순위 (상영 중·공연 중)
  bestRank?: number; // 공연만: 상위권에 들었던 가장 높은 순위 (공연 종료·개막 예정의 가치 기준)
  weeksOff?: number; // 상영 종료: 마지막으로 주간 10위 안에 든 뒤 지난 주 수 (1 = 지난주)
  delistIn?: number; // 상장 폐지까지 남은 일수 (상영 종료·박스오피스에 아직 못 든 새 개봉작)
  tradeActive?: TradeActivity; // 상영·공연 종료 작품: 실거래가 활발해 상장 폐지를 미뤘다
  manual?: boolean; // 운영자가 직접 상장한 작품
  popularity?: number; // TMDB 에서 온 영화(개봉 예정·개봉 첫 주): TMDB 인기도
  origin?: Origin;
  openDay?: number;
  audience?: number;
  revenue?: number; // 억 원
  poster?: string;
  posters?: string[]; // 영화: TMDB 의 다른 포스터 (포스터 카드 등급마다 그림)
  synopsis?: string; // 줄거리 (없으면 info)
  detail?: Partial<WorkInfo>; // 장르·감독·출연·등급 등 실제 작품 정보
  disclosures?: Disclosure[]; // 실데이터 공시
}

// ── 날짜 ───────────────────────────────────────────────

// "2024-02-22" / "2024.02.22" / "20240222" → 오늘(KST) 기준 일수 차이 (음수 = 지난 날짜)
export function daysFromToday(date: string): number | undefined {
  const m = date.match(/(\d{4})[.-]?(\d{2})[.-]?(\d{2})/);
  if (!m) return undefined;
  const now = kstToday();
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const target = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Math.round((target - today) / 86400000);
}

const manText = (n: number) => `${Math.round(n / 10000).toLocaleString("ko-KR")}만`;

// 다음 월요일까지 남은 일수 (1~7). 주간 박스오피스가 월요일마다 한 주씩 넘어간다
function daysToMonday(): number {
  return (8 - kstToday().getUTCDay()) % 7 || 7;
}

// ── 기준 ───────────────────────────────────────────────

// 상영 종료 종목을 남기는 기준: 마지막으로 주간 10위 안에 든 뒤
//   4주까지는 모두, 8주까지는 누적 10만 명 이상, 26주까지는 100만 명 이상 (흥행작)
// 그보다 오래되면 상장 폐지
const KEEP_RULES = [
  { weeks: 4, audience: 0 },
  { weeks: 8, audience: 100_000 },
  { weeks: 26, audience: 1_000_000 },
];
const SCAN_WEEKS = Math.max(...KEEP_RULES.map((r) => r.weeks));

const UPCOMING_MAX = 6; // 개봉 예정 종목 수 (개봉일에 상장)
const UPCOMING_DAYS = 60; // 이 안에 개봉하는 작품만
// 개봉일에 상장한 영화가 박스오피스 10위에 들지 못해도 거래되는 기간 (못 들면 상장 폐지)
const DEBUT_DAYS = 7;
// 공시를 만들려고 비교하는 일별 박스오피스 일수 (어제 포함)
const HISTORY_DAYS = 8;

// 평점은 이 표 수 이상일 때만 보여 준다 (개봉 초 1~2표짜리 10점 같은 값 방지). 바꾸면 WorkSections 안내 문구도 같이
const MIN_VOTES = 10;

// 명작: 역대 흥행 영화 (누적 관객은 KOBIS 집계 기준)
const CLASSICS: { movieCd: string; title: string; openDt: string; audience: number }[] = [
  { movieCd: "20129370", title: "명량", openDt: "2014-07-30", audience: 17_615_000 },
  { movieCd: "20182530", title: "극한직업", openDt: "2019-01-23", audience: 16_264_000 },
  { movieCd: "20150976", title: "신과함께-죄와 벌", openDt: "2017-12-20", audience: 14_411_000 },
  { movieCd: "20137048", title: "국제시장", openDt: "2014-12-17", audience: 14_257_000 },
  { movieCd: "20184889", title: "어벤져스: 엔드게임", openDt: "2019-04-24", audience: 13_934_000 },
  { movieCd: "20197803", title: "겨울왕국 2", openDt: "2019-11-21", audience: 13_747_000 },
  { movieCd: "20148048", title: "베테랑", openDt: "2015-08-05", audience: 13_414_000 },
  { movieCd: "20212866", title: "서울의 봄", openDt: "2023-11-22", audience: 13_127_000 },
  { movieCd: "20234675", title: "파묘", openDt: "2024-02-22", audience: 11_913_000 },
  { movieCd: "20183782", title: "기생충", openDt: "2019-05-30", audience: 10_313_000 },
];

// ── KOBIS ──────────────────────────────────────────────

// KOBIS 는 동시에 3건까지만, 거절되면 잠깐 쉬었다 3번까지 (fetch-limit.ts).
// 하루 이용량을 넘기면 정상(200) 응답에 오류(faultInfo)를 담아 보내는데, 그런 응답은 저장하지 않는다 (api-cache.ts) —
// 오래 저장하는 주간 순위 등에 오류가 남지 않고, 저장돼 있던 예전 정상 응답을 그대로 쓴다
async function getJson(url: string, revalidate: number): Promise<unknown> {
  const text = await cachedText(url, revalidate);
  try {
    return text === null ? null : JSON.parse(text);
  } catch {
    return null;
  }
}

interface BoxOfficeRow {
  rank: string;
  movieCd: string;
  movieNm: string;
  openDt: string;
  audiAcc: string;
  salesAcc: string;
}

// 지난 날 집계는 바뀌지 않으니 revalidate 를 길게 줄 수 있다
// 못 받으면 null (결과가 없는 빈 목록과 구별 — 목록을 만드는 쪽이 일부만 받은 목록을 저장하지 않게, live.ts)
async function dailyBoxOffice(key: string, dt: string, korean = false, revalidate = 3600): Promise<BoxOfficeRow[] | null> {
  const url = `${KOBIS}/boxoffice/searchDailyBoxOfficeList.json?key=${key}&targetDt=${dt}${korean ? "&repNationCd=K" : ""}`;
  const json = (await getJson(url, revalidate)) as { boxOfficeResult?: { dailyBoxOfficeList?: BoxOfficeRow[] } } | null;
  return json?.boxOfficeResult?.dailyBoxOfficeList ?? null;
}

// weeksAgo 주 전 (월~일) 주간 박스오피스. 지난 주 기록은 바뀌지 않으니 길게 캐시. 못 받으면 null
async function weeklyBoxOffice(key: string, weeksAgo: number): Promise<BoxOfficeRow[] | null> {
  const url = `${KOBIS}/boxoffice/searchWeeklyBoxOfficeList.json?key=${key}&targetDt=${kstYmd(7 * weeksAgo)}&weekGb=0`;
  const json = (await getJson(url, weeksAgo === 1 ? DAY : 7 * DAY)) as {
    boxOfficeResult?: { weeklyBoxOfficeList?: BoxOfficeRow[] };
  } | null;
  return json?.boxOfficeResult?.weeklyBoxOfficeList ?? null;
}

// KOBIS 관람등급 이름 → 사이트 등급
function toRating(grade: string | undefined): Rating | undefined {
  if (!grade) return undefined;
  if (grade.includes("전체") || grade.toLowerCase() === "all") return "전체";
  if (grade.includes("12")) return "12세";
  if (grade.includes("15")) return "15세";
  if (grade.includes("청소년") || grade.includes("18") || grade.includes("19") || grade.includes("제한")) return "19세";
  return undefined;
}

interface KobisMovieInfo {
  movieNm?: string;
  openDt?: string;
  showTm?: string;
  nations?: { nationNm: string }[];
  genres?: { genreNm: string }[];
  directors?: { peopleNm: string }[];
  actors?: { peopleNm: string }[];
  audits?: { watchGradeNm: string }[];
  companys?: { companyNm: string; companyPartNm: string }[];
}

async function kobisInfo(key: string, movieCd: string): Promise<KobisMovieInfo | undefined> {
  const json = (await getJson(`${KOBIS}/movie/searchMovieInfo.json?key=${key}&movieCd=${movieCd}`, DAY)) as {
    movieInfoResult?: { movieInfo?: KobisMovieInfo };
  } | null;
  return json?.movieInfoResult?.movieInfo;
}

// KOBIS 영화 상세: 장르·감독·출연·관람등급·배급사·상영시간·국가
async function kobisDetail(key: string, movieCd: string): Promise<Partial<WorkInfo>> {
  const m = await kobisInfo(key, movieCd);
  if (!m) return {};
  const company = (part: string) => m.companys?.find((c) => c.companyPartNm === part)?.companyNm;
  return {
    origin: m.nations?.length ? (m.nations.some((n) => n.nationNm === "한국") ? "국내" : "해외") : undefined,
    genres: m.genres?.map((g) => g.genreNm) ?? [],
    director: m.directors?.map((d) => d.peopleNm).join(", ") || undefined,
    cast: m.actors?.slice(0, 8).map((a) => a.peopleNm) ?? [],
    rating: toRating(m.audits?.[0]?.watchGradeNm),
    producer: company("배급사") ?? company("제작사"),
    runtime: Number(m.showTm) || undefined,
  };
}

// ── TMDB ───────────────────────────────────────────────

const tmdbPoster = (path: string) => `https://image.tmdb.org/t/p/w185${path}`;
const tmdbScore = (avg?: number, votes?: number) =>
  (votes ?? 0) >= MIN_VOTES && avg ? Math.round(avg * 10) / 10 : undefined;

interface TmdbMovie {
  id?: number;
  poster?: string;
  overview?: string;
  score?: number;
}

// 재개봉판 이름("… 앙코르", "… 리마스터링")은 TMDB 에 원래 제목으로 있다
const RERELEASE = /\s*(앙코르|재개봉|리마스터링|리마스터|확장판|감독판|디렉터스 컷)\s*$/;

// 한글 제목 + 개봉 연도로 영화 찾기 → 포스터·줄거리·관람객 평점
// 연도로 못 찾으면 연도 없이 한 번 더. 못 찾으면 빈 값 → 화면은 첫 글자·한 줄 요약으로 표시
async function tmdbMovie(key: string | undefined, title: string, openDt?: string): Promise<TmdbMovie> {
  if (!key) return {};
  const year = openDt?.slice(0, 4);
  const base = `${TMDB}/search/movie?api_key=${key}&language=ko-KR&region=KR&query=${encodeURIComponent(title.replace(RERELEASE, ""))}`;
  for (const url of year ? [`${base}&primary_release_year=${year}`, base] : [base]) {
    const json = (await getJson(url, DAY)) as {
      results?: { id?: number; poster_path?: string | null; overview?: string; vote_average?: number; vote_count?: number }[];
    } | null;
    if (!json) return {};
    const hit = json.results?.find((m) => m.poster_path);
    if (hit?.poster_path) {
      return {
        id: hit.id,
        poster: tmdbPoster(hit.poster_path),
        overview: hit.overview?.trim() || undefined,
        score: tmdbScore(hit.vote_average, hit.vote_count),
      };
    }
  }
  return {};
}

// 같은 영화의 다른 포스터 (한국어 → 글자 없는 것 → 영어, 평점 순) — 포스터 카드 S석·R석·VIP석 그림. 포스터는 거의 안 바뀌어 1주 저장
const WEEK = 7 * DAY;
type TmdbImages = { posters?: { file_path: string; iso_639_1?: string | null; vote_average?: number }[] };
function altPosters(images: TmdbImages | null | undefined, main?: string): string[] {
  const seen = new Set(main ? [main] : []);
  const out: string[] = [];
  const lang = (l?: string | null) => (l === "ko" ? 0 : l ? 2 : 1); // 한국어 → 글자 없는 것 → 영어
  for (const p of [...(images?.posters ?? [])].sort((a, b) => lang(a.iso_639_1) - lang(b.iso_639_1) || (b.vote_average ?? 0) - (a.vote_average ?? 0))) {
    const url = tmdbPoster(p.file_path);
    if (seen.has(url)) continue;
    seen.add(url);
    out.push(url);
    if (out.length === 3) break;
  }
  return out;
}
async function tmdbPosters(key: string | undefined, id: number | undefined, main?: string): Promise<string[]> {
  if (!key || !id) return [];
  const json = (await getJson(`${TMDB}/movie/${id}/images?api_key=${key}&include_image_language=ko,null,en`, WEEK)) as TmdbImages | null;
  return altPosters(json, main);
}

// TMDB 한국 개봉 예정작 → 인기순 상위. 상세(장르·감독·출연·등급)까지
// 개봉 전에는 '상장 예정'(거래 불가), 개봉일에 상장. KOBIS 집계는 하루 늦게 나오므로
// 개봉 첫 주(DEBUT_DAYS)는 TMDB 정보로 거래하고, 그 안에 박스오피스 10위에 못 들면 상장 폐지
async function upcoming(key: string | undefined): Promise<RealEntry[]> {
  if (!key) return [];
  const json = (await getJson(`${TMDB}/movie/upcoming?api_key=${key}&language=ko-KR&region=KR`, DAY)) as {
    results?: { id: number; title: string; release_date: string; popularity: number; poster_path?: string | null }[];
  } | null;
  const films = (json?.results ?? [])
    .map((m) => ({ ...m, openDay: daysFromToday(m.release_date) ?? Infinity }))
    .filter((m) => m.poster_path)
    .sort((a, b) => b.popularity - a.popularity);
  const picks = [
    ...films.filter((m) => m.openDay > 0 && m.openDay <= UPCOMING_DAYS).slice(0, UPCOMING_MAX),
    ...films.filter((m) => m.openDay <= 0 && m.openDay > -DEBUT_DAYS).slice(0, UPCOMING_MAX),
  ];

  return Promise.all(
    picks.map(async (m): Promise<RealEntry> => {
      const d = (await getJson(
        `${TMDB}/movie/${m.id}?api_key=${key}&language=ko-KR&append_to_response=credits,release_dates,images&include_image_language=ko,null,en`,
        DAY
      )) as {
        overview?: string;
        runtime?: number;
        vote_average?: number;
        vote_count?: number;
        genres?: { name: string }[];
        production_countries?: { iso_3166_1: string }[];
        production_companies?: { name: string }[];
        credits?: { cast?: { name: string }[]; crew?: { job: string; name: string }[] };
        release_dates?: { results?: { iso_3166_1: string; release_dates: { certification: string }[] }[] };
        images?: TmdbImages;
      } | null;
      const cert = d?.release_dates?.results
        ?.find((r) => r.iso_3166_1 === "KR")
        ?.release_dates.find((x) => x.certification)?.certification;
      const [, mm, dd] = m.release_date.split("-").map(Number);
      const opened = m.openDay <= 0;
      return {
        title: m.title,
        category: "영화",
        source: "TMDB",
        status: opened ? "상영 중" : "개봉 예정",
        info: opened ? `${mm}월 ${dd}일 개봉 · 박스오피스 집계 전` : `${mm}월 ${dd}일 개봉 예정`,
        delistIn: opened ? DEBUT_DAYS + m.openDay : undefined,
        disclosures: debutDisclosures(m.release_date, m.openDay, opened ? DEBUT_DAYS + m.openDay : undefined),
        popularity: m.popularity,
        origin: d?.production_countries?.some((c) => c.iso_3166_1 === "KR") ? "국내" : "해외",
        openDay: m.openDay,
        poster: m.poster_path ? tmdbPoster(m.poster_path) : undefined,
        posters: altPosters(d?.images, m.poster_path ? tmdbPoster(m.poster_path) : undefined),
        synopsis: d?.overview?.trim() || undefined,
        detail: {
          genres: d?.genres?.map((g) => g.name) ?? [],
          director: d?.credits?.crew?.filter((c) => c.job === "Director").map((c) => c.name).join(", ") || undefined,
          cast: d?.credits?.cast?.slice(0, 8).map((c) => c.name) ?? [],
          rating: toRating(cert),
          producer: d?.production_companies?.[0]?.name,
          runtime: d?.runtime || undefined,
          score: tmdbScore(d?.vote_average, d?.vote_count),
        },
      };
    })
  );
}

// ── 종목 목록 ──────────────────────────────────────────

interface KobisFilm {
  movieCd: string;
  title: string;
  openDt: string;
  status: MovieStatus;
  info: string;
  rank?: number;
  weeksOff?: number;
  delistIn?: number;
  tradeActive?: TradeActivity;
  origin?: Origin;
  audience?: number;
  revenue?: number;
}

// 상영 중 → 상영 종료 → 명작 → 개봉 예정 순서 (같은 영화가 겹치면 앞의 것이 남는다)
// activity: 실거래가 활발한 종목 (상영 종료 영화는 기준이 지나도 상장 폐지하지 않는다, 최대 SCAN_WEEKS 주)
// complete: 영화를 고르는 순위를 모두 받았는지 — 아니면 일부 영화가 빠진 목록이라 저장하지 않는다 (live.ts)
export async function fetchMovies(
  dt: string,
  activity = new Map<string, TradeActivity>()
): Promise<{ entries: RealEntry[]; complete: boolean }> {
  const key = process.env.KOBIS_API_KEY;
  if (!key) return { entries: [], complete: true };
  const tmdbKey = process.env.TMDB_API_KEY;

  // 전체 순위 + 한국 영화만 따로 받아 국내/해외를 구분한다
  const [daily, korean, weekList, coming, pastList] = await Promise.all([
    dailyBoxOffice(key, dt),
    dailyBoxOffice(key, dt, true),
    Promise.all(Array.from({ length: SCAN_WEEKS }, (_, i) => weeklyBoxOffice(key, i + 1))),
    upcoming(tmdbKey),
    // 공시용: 그제부터 며칠 전까지의 일별 순위
    Promise.all(Array.from({ length: HISTORY_DAYS - 1 }, (_, i) => dailyBoxOffice(key, kstYmd(i + 2), false, 7 * DAY))),
  ]);
  // 어제 순위가 비어 있으면 못 받은 것과 같다 (이용량 초과, 또는 KOBIS 가 아직 어제 집계를 내지 않은 새벽)
  if (!daily?.length) return { entries: [], complete: false };
  // 국내·해외 구분과 상영 종료 영화를 고르는 순위도 다 받아야 완전한 목록이다 (공시용 지난 일별 순위는 공시만 빠진다)
  const complete = korean !== null && weekList.every((w) => w !== null);
  const weeks = weekList.map((w) => w ?? []);
  const koreanCds = new Set((korean ?? []).map((m) => m.movieCd));
  const history: DayChart[] = [
    ...pastList.map((rows, i) => ({ ymd: kstYmd(i + 2), rows: rows ?? [] })).reverse(),
    { ymd: dt, rows: daily },
  ];

  const films: KobisFilm[] = daily.map((m) => {
    const acc = Number(m.audiAcc || 0);
    const sales = Number(m.salesAcc || 0);
    return {
      movieCd: m.movieCd,
      title: m.movieNm.trim(),
      openDt: m.openDt,
      status: "상영 중",
      info: acc ? `박스오피스 ${m.rank}위 · 누적 ${manText(acc)} 관객` : `박스오피스 ${m.rank}위`,
      rank: Number(m.rank),
      origin: koreanCds.has(m.movieCd) ? "국내" : "해외",
      audience: acc || undefined,
      revenue: sales ? Math.round(sales / 1e8) : undefined,
    };
  });

  // 지난 주들의 주간 10위 → 영화별 가장 최근에 든 주 (누적 관객도 그 주가 가장 많다)
  const charted = new Map<string, BoxOfficeRow & { weeksOff: number }>();
  weeks.forEach((rows, i) => {
    for (const r of rows) if (!charted.has(r.movieCd)) charted.set(r.movieCd, { ...r, weeksOff: i + 1 });
  });
  const showing = new Set(films.map((f) => f.movieCd));
  const tradeOf = (r: BoxOfficeRow) => activity.get(realListingId("영화", "KOBIS", r.movieNm.trim()));
  const ended = [...charted.values()]
    .filter((r) => !showing.has(r.movieCd))
    .filter((r) => tradeOf(r) || KEEP_RULES.some((k) => r.weeksOff <= k.weeks && Number(r.audiAcc) >= k.audience))
    .sort((a, b) => Number(b.audiAcc) - Number(a.audiAcc));
  for (const r of ended) {
    const acc = Number(r.audiAcc || 0);
    const sales = Number(r.salesAcc || 0);
    // 이 관객 수로 버틸 수 있는 가장 긴 기간이 지나는 월요일에 상장 폐지 (다시 10위 안에 들면 연장)
    // 실거래가 활발하면 상장 폐지 일정이 없다
    const keepWeeks = Math.max(...KEEP_RULES.filter((k) => acc >= k.audience).map((k) => k.weeks));
    const tradeActive = tradeOf(r);
    films.push({
      movieCd: r.movieCd,
      title: r.movieNm.trim(),
      openDt: r.openDt,
      status: "상영 종료",
      info: `상영 종료 · 누적 ${manText(acc)} 관객`,
      weeksOff: r.weeksOff,
      tradeActive,
      delistIn: tradeActive ? undefined : (keepWeeks - r.weeksOff) * 7 + daysToMonday(),
      audience: acc || undefined,
      revenue: sales ? Math.round(sales / 1e8) : undefined,
    });
  }

  const listedCds = new Set(films.map((f) => f.movieCd));
  for (const c of CLASSICS) {
    if (listedCds.has(c.movieCd)) continue;
    films.push({
      movieCd: c.movieCd,
      title: c.title,
      openDt: c.openDt,
      status: "명작",
      info: `역대 흥행 · 누적 ${manText(c.audience)} 관객`,
      audience: c.audience,
    });
  }

  // 작품 정보·포스터: 하루 캐시라 KOBIS·TMDB 를 하루 한 번 정도만 부른다
  const [details, tmdb] = await Promise.all([
    Promise.all(films.map((f) => kobisDetail(key, f.movieCd))),
    Promise.all(films.map((f) => tmdbMovie(tmdbKey, f.title, f.openDt))),
  ]);
  const posters = await Promise.all(tmdb.map((t) => tmdbPosters(tmdbKey, t.id, t.poster)));

  const kobisEntries = films.map((f, i): RealEntry => ({
    title: f.title,
    category: "영화",
    source: "KOBIS",
    status: f.status,
    info: f.info,
    rank: f.rank,
    weeksOff: f.weeksOff,
    delistIn: f.delistIn,
    tradeActive: f.tradeActive,
    origin: f.origin,
    openDay: f.openDt ? daysFromToday(f.openDt) : undefined,
    audience: f.audience,
    revenue: f.revenue,
    poster: tmdb[i].poster,
    posters: posters[i],
    synopsis: tmdb[i].overview,
    detail: { ...details[i], ...(f.origin && { origin: f.origin }), score: tmdb[i].score },
    disclosures: [
      ...boxOfficeDisclosures(f.movieCd, history),
      ...statusDisclosures(f),
      ...(f.tradeActive ? [keptDisclosure(f.tradeActive)] : []),
    ],
  }));

  // TMDB 영화가 KOBIS 에 이미 있으면 (박스오피스에 들었으면) KOBIS 쪽만 남긴다
  const titles = new Set(kobisEntries.map((e) => e.title.replace(/\s+/g, "")));
  return { entries: [...kobisEntries, ...coming.filter((e) => !titles.has(e.title.replace(/\s+/g, "")))], complete };
}

// ── 운영자 직접 상장 (manual-server.ts) ──────────────────

// 개봉한 지 이 안이면 상영 중, 더 오래됐으면 명작으로
const MANUAL_RECENT_DAYS = 90;

// 운영자가 고른 영화 하나를 종목으로: 개봉일로 상태를 정한다 (박스오피스 순위·누적 관객이 없어 가치는 낮게 시작)
// 개봉일이 정해지지 않은 영화는 상장할 수 없다
export async function manualMovie(m: ManualAdd): Promise<RealEntry | null> {
  const key = process.env.KOBIS_API_KEY;
  if (!key) return null;
  const [info, detail] = await Promise.all([kobisInfo(key, m.code), kobisDetail(key, m.code)]);
  const openDt = info?.openDt?.replace(/(\d{4})(\d{2})(\d{2})/, "$1-$2-$3");
  const openDay = openDt ? daysFromToday(openDt) : undefined;
  if (!openDt || openDay === undefined) return null;
  const tmdb = await tmdbMovie(process.env.TMDB_API_KEY, m.title, openDt);
  const posters = await tmdbPosters(process.env.TMDB_API_KEY, tmdb.id, tmdb.poster);
  const status: MovieStatus = openDay > 0 ? "개봉 예정" : openDay >= -MANUAL_RECENT_DAYS ? "상영 중" : "명작";
  const [y, mm, dd] = openDt.split("-").map(Number);
  return {
    title: m.title,
    category: "영화",
    source: "KOBIS",
    status,
    manual: true,
    info: status === "개봉 예정" ? `${mm}월 ${dd}일 개봉 예정 · 운영자 상장` : `${y}년 ${mm}월 개봉 · 운영자 상장`,
    origin: detail.origin,
    openDay,
    poster: tmdb.poster,
    posters,
    synopsis: tmdb.overview,
    detail: { ...detail, score: tmdb.score },
    disclosures: [manualDisclosure(m.at), ...(openDay > 0 ? debutDisclosures(openDt, openDay) : [])],
  };
}

export interface MovieHit {
  code: string; // movieCd
  title: string;
  listingId: string; // 상장하면 붙을 종목 id (이미 상장됐는지 비교용)
  openDt?: string; // "2026-11-20" (없으면 개봉일 미정 → 상장 불가)
  year: string;
  nation: string;
  genre: string;
  director: string;
  state: string; // 개봉 · 개봉예정 · 기타 …
}

// 관리자 검색: 영화 이름으로 (KOBIS 영화 목록)
export async function searchMovies(q: string): Promise<MovieHit[]> {
  const key = process.env.KOBIS_API_KEY;
  if (!key || !q.trim()) return [];
  const json = (await getJson(`${KOBIS}/movie/searchMovieList.json?key=${key}&itemPerPage=40&movieNm=${encodeURIComponent(q.trim())}`, 3600)) as {
    movieListResult?: {
      movieList?: {
        movieCd: string;
        movieNm: string;
        openDt: string;
        prdtYear: string;
        prdtStatNm: string;
        repNationNm: string;
        repGenreNm: string;
        directors?: { peopleNm: string }[];
      }[];
    };
  } | null;
  return (json?.movieListResult?.movieList ?? []).map((m) => ({
    code: m.movieCd,
    title: m.movieNm.trim(),
    listingId: realListingId("영화", "KOBIS", m.movieNm.trim()),
    openDt: m.openDt ? m.openDt.replace(/(\d{4})(\d{2})(\d{2})/, "$1-$2-$3") : undefined,
    year: m.prdtYear,
    nation: m.repNationNm,
    genre: m.repGenreNm,
    director: m.directors?.map((d) => d.peopleNm).join(", ") ?? "",
    state: m.prdtStatNm,
  }));
}

// ── 관람 일지 (diary) ──────────────────────────────────

export interface DiaryMovieHit {
  code: string; // movieCd
  title: string;
  openDt: string; // "2026-11-20"
  sub: string; // "2026 · 한국 · 드라마 · 감독 ○○"
}

// 관람 일지 작품 찾기: 개봉한(개봉일이 있는) 영화만, 최근 개봉순
export async function diarySearchMovies(q: string): Promise<DiaryMovieHit[]> {
  const hits = await searchMovies(q);
  return hits
    .filter((h): h is MovieHit & { openDt: string } => Boolean(h.openDt))
    .sort((a, b) => b.openDt.localeCompare(a.openDt))
    .slice(0, 20)
    .map((h) => ({
      code: h.code,
      title: h.title,
      openDt: h.openDt,
      sub: [h.openDt.slice(0, 4), h.nation, h.genre, h.director && `감독 ${h.director}`].filter(Boolean).join(" · "),
    }));
}

// 관람 일지에 남길 영화 정보: 출연진 전체(KOBIS) + 포스터(TMDB)
export async function diaryMovie(code: string): Promise<{ title: string; poster?: string; cast: string[]; runtime?: number } | null> {
  const key = process.env.KOBIS_API_KEY;
  if (!key || !/^\d{1,12}$/.test(code)) return null;
  const m = await kobisInfo(key, code);
  const title = m?.movieNm?.trim();
  if (!m || !title) return null;
  const openDt = m.openDt ? m.openDt.replace(/(\d{4})(\d{2})(\d{2})/, "$1-$2-$3") : undefined;
  const tmdb = await tmdbMovie(process.env.TMDB_API_KEY, title, openDt);
  return {
    title,
    poster: tmdb.poster,
    cast: [...new Set(m.actors?.map((a) => a.peopleNm.trim()).filter(Boolean) ?? [])].slice(0, 30),
    runtime: Number(m.showTm) || undefined,
  };
}

// 흥행 예측(predict-server.ts)용: 그날 박스오피스 순위 (지난 날은 바뀌지 않아 길게 저장)
export async function movieDayChart(ymd: string): Promise<{ title: string; rank: number }[]> {
  const key = process.env.KOBIS_API_KEY;
  if (!key) return [];
  const rows = (await dailyBoxOffice(key, ymd, false, ymd < kstYmd(1) ? 7 * DAY : 1800)) ?? [];
  return rows.map((r) => ({ title: r.movieNm.trim(), rank: Number(r.rank) })).sort((a, b) => a.rank - b.rank);
}
