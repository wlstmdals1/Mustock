// 서버 전용: KOPIS(공연예술통합전산망)로 공연 종목을 만든다. 영화(live-movies.ts)와 같은 구성:
// - 공연 중(상영 중): 최근 7일 예매 순위 상위 + 최근 13주 안에 상위권에 든 적 있는, 아직 공연 중인 작품
// - 공연 종료(상영 종료): 상위권에 들었던 작품이 막을 내리면 흥행(최고 예매 순위)에 따라 4~12주 거래하다 상장 폐지
//   (실거래가 활발하면 상장 폐지하지 않는다)
// - 개막 예정(개봉 예정): 예매 상위 기대작, 개막일에 상장 (그 전엔 거래 불가)
// - 명작은 없다: KOPIS 에 누적 관객 수가 없어 영화처럼 흥행 규모로 값을 매길 수 없다
// 지역 순회 공연("[서울]", "[대구]")은 제목 하나로 묶는다.
// 작품 정보(출연·제작·공연 시간·관람 연령·공연장)는 KOPIS 공연 상세.
// 화면에는 상태를 "공연 중 / 공연 종료 / 개막 예정"으로 보여 준다 (data.ts statusText)

import { kstToday, kstYmd, realListingId, type Category, type MovieStatus, type TradeActivity, type WorkInfo } from "./data";
import { boxOfficeDisclosures, keptDisclosure, manualDisclosure, showDisclosures, type DayChart } from "./disclosures";
import { daysFromToday, type RealEntry } from "./live-movies";
import type { ManualAdd } from "./manual-server";
import { cachedText } from "./api-cache";

const KOPIS = "https://kopis.or.kr/openApi/restful";
const DAY = 86400;

// 분야별 상장 수: 예매 상위 몇 위까지를 "상위권"으로 볼지, 개막 예정 몇 편을 미리 보여 줄지
// areas: 예매 순위를 받을 지역 ("" = 전국). KOPIS 는 한 번에 50위까지만 주므로, 뮤지컬은 주요 지역 순위를 이어 붙여
// 더 많은 작품을 찾는다 (전국 순위가 먼저, 그다음 지역 순위 — 같은 작품은 한 번만)
const SHOW_RULES: { category: Category; code: string; top: number; upcoming: number; areas: string[] }[] = [
  { category: "뮤지컬", code: "GGGA", top: 40, upcoming: 15, areas: ["", "11", "41", "26", "27", "28", "30"] }, // 전국·서울·경기·부산·대구·인천·대전
  { category: "연극", code: "AAAA", top: 10, upcoming: 4, areas: [""] },
];
// 막을 내린 뒤 공연 종료 종목으로 거래하는 기간: 상위권에서 가장 높았던 순위에 따라 (영화의 관객 수 기준처럼)
//   1~3위 12주, 4~10위 8주, 그 아래 4주. 바꾸면 ListingShell 의 상장 폐지 안내 문구도 같이
const SHOW_KEEP_RULES = [
  { bestRank: 3, weeks: 12 },
  { bestRank: 10, weeks: 8 },
  { bestRank: Infinity, weeks: 4 },
];
export function showKeepDays(bestRank = Infinity): number {
  return SHOW_KEEP_RULES.find((k) => bestRank <= k.bestRank)!.weeks * 7;
}
// 상위권에 든 적 있는지 돌아보는 주 수 (지난 월~일 주 단위)
//   RECENT_WEEKS: 공연 중·공연 종료 작품을 고르는 범위 (가장 긴 유지 기간 동안 막을 내린 작품까지)
//   SCAN_WEEKS: 실거래가 활발한 공연 종료 작품을 이어 가는 한계 (영화와 같은 26주)
const RECENT_WEEKS = Math.max(...SHOW_KEEP_RULES.map((k) => k.weeks)) + 1;
const SCAN_WEEKS = 26;
// 이 안에 개막하는 작품만 개막 예정으로
const UPCOMING_DAYS = 60;
// 공시를 만들려고 비교하는 일별 순위 일수 (어제 포함)
const HISTORY_DAYS = 8;
// 공연 예매 순위는 하루하루 출렁임이 커서, 이만큼 움직일 때만 순위 변동 공시
const SHOW_RANK_MOVE = 3;

interface BoxRow {
  id: string; // mt20id
  rank: number;
  title: string;
  period: string; // "2026.08.13~2027.03.01"
  venue: string;
  poster?: string;
}

function pick(block: string, tag: string): string | null {
  const m = block.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`));
  if (!m) return null;
  return (
    m[1]
      .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/, "$1")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&amp;/g, "&")
      .trim() || null
  );
}

// KOPIS 는 동시에 2건까지만, 거절되면 잠깐 쉬었다 3번까지 (fetch-limit.ts). 성공한 응답만 저장한다 (api-cache.ts).
// 못 받으면 null — 결과가 없는 것(<boxofs/>)과 구별해서, 목록을 만드는 쪽이 일부만 받은 목록을 저장하지 않게 한다 (live.ts).
// 여기서 또 다시 부르지 않는다: KOPIS 가 막았을 때 주소마다 요청이 몇 배로 늘어 차단이 길어진다
async function getXml(url: string, revalidate: number): Promise<string | null> {
  return cachedText(url, revalidate);
}

// KOPIS 포스터는 "/upload/..." 처럼 사이트 경로로 오기도 하고, http://www. 로 오기도 한다
// (www 주소는 리다이렉트되므로) https://kopis.or.kr 절대 주소로
function kopisImage(raw: string | null): string | undefined {
  if (!raw) return undefined;
  if (raw.startsWith("/")) return `https://kopis.or.kr${raw}`;
  return raw.replace(/^https?:\/\/(www\.)?kopis\.or\.kr/, "https://kopis.or.kr");
}

// "레베카 [서울]" → "레베카", "스위니토드 (SWEENEY TODD)" → "스위니토드"
export function cleanTitle(t: string): string {
  return t
    .replace(/\s*\[[^\]]*\]\s*$/, "")
    .replace(/\s*\([^가-힣]*\)\s*$/, "")
    .trim();
}

// 뮤지컬 분류에 섞여 오는 콘서트·음악회·축제 행사는 뺀다
const NOT_A_SHOW = /콘서트|음악회|갈라|페스티벌|축제|연극제/;

// 기간 순위 (stdate~eddate). 결과는 순위순. 못 받으면 null
async function boxOffice(key: string, code: string, from: string, to: string, revalidate: number, area = ""): Promise<BoxRow[] | null> {
  const where = area ? `&area=${area}` : "";
  const xml = await getXml(`${KOPIS}/boxoffice?service=${key}&stdate=${from}&eddate=${to}&catecode=${code}${where}`, revalidate);
  if (xml === null) return null;
  const blocks = xml.match(/<boxof>[\s\S]*?<\/boxof>/g) ?? [];
  return blocks.flatMap((b) => {
    const id = pick(b, "mt20id");
    const title = pick(b, "prfnm");
    const rank = Number(pick(b, "rnum"));
    if (!id || !title || !rank) return [];
    return [{ id, rank, title, period: pick(b, "prfpd") ?? "", venue: rankVenue(pick(b, "prfplcnm")), poster: kopisImage(pick(b, "poster")) }];
  });
}

// "2시간 30분" / "100분" → 분
function toMinutes(text: string | null): number | undefined {
  if (!text) return undefined;
  const h = Number(text.match(/(\d+)\s*시간/)?.[1] ?? 0);
  const m = Number(text.match(/(\d+)\s*분/)?.[1] ?? 0);
  return h * 60 + m || undefined;
}

// "만 7세 이상" → 영화 등급과 정확히 같은 경우만 등급으로 (나머지는 관람 연령 원문만)
function toRating(age: string | null): WorkInfo["rating"] {
  if (!age) return undefined;
  if (/전체/.test(age)) return "전체";
  if (/청소년\s*관람\s*불가|19세/.test(age)) return "19세";
  const n = Number(age.match(/(\d+)\s*세/)?.[1]);
  return n === 12 ? "12세" : n === 15 ? "15세" : undefined;
}

// "정선아, 정유지, 민경아 등" → ["정선아", "정유지", "민경아"]
const names = (text: string | null) =>
  (text ?? "")
    .replace(/\s*등\s*$/, "")
    .split(/\s*,\s*/)
    .filter(Boolean);

// 공연장 원문은 "시설 (관)" 이고 양쪽에 옛 이름·영문·지역이 괄호로 붙기도 한다
//   "샤롯데씨어터 (샤롯데씨어터)" → "샤롯데씨어터"
//   "블루스퀘어 (우리은행홀 (구. 인터파크홀, 구. 신한카드홀) )" → "블루스퀘어 우리은행홀"
//   "링크더스페이스(LINK THE SPACE) (1관)" → "링크더스페이스 1관"
const tidy = (s: string) =>
  s
    .replace(/\s*\(구[.\s][^()]*\)/g, "")
    .replace(/\s*\[[^\]]*\]/g, "")
    .replace(/\s*\([^가-힣()]*\)/g, "")
    .replace(/\s+/g, " ")
    .trim();

// 예매 순위 응답의 공연장은 "시설 관" 한 줄이라, 시설과 관 이름이 같으면 두 번 붙어 온다 ("롯데콘서트홀 롯데콘서트홀" → 한 번)
function rankVenue(raw: string | null): string {
  const w = tidy(raw ?? "").split(" ");
  const n = w.length / 2;
  return Number.isInteger(n) && n > 0 && w.slice(0, n).join(" ") === w.slice(n).join(" ") ? w.slice(0, n).join(" ") : w.join(" ");
}

function venueName(raw: string | null): string | undefined {
  if (!raw) return undefined;
  // 맨 끝 괄호 묶음(안에 괄호가 또 있어도)이 관 이름
  let name = raw;
  let hall = "";
  if (raw.endsWith(")")) {
    let depth = 0;
    for (let i = raw.length - 1; i >= 0; i--) {
      if (raw[i] === ")") depth++;
      else if (raw[i] === "(" && --depth === 0) {
        name = raw.slice(0, i);
        hall = raw.slice(i + 1, -1);
        break;
      }
    }
  }
  name = tidy(name);
  hall = tidy(hall);
  return !hall || hall === name ? name : `${name} ${hall}`;
}

// 공연 상세: 출연·연출·제작·공연 시간·관람 연령·줄거리·라이선스/창작 등
async function showDetail(
  key: string,
  id: string
): Promise<{ detail: Partial<WorkInfo>; synopsis?: string; poster?: string; from?: string; to?: string; title?: string; genre?: string; castAll?: string[] }> {
  // 상세는 못 받아도 포스터·출연진만 빠지고 작품은 그대로 상장되므로 실패로 치지 않는다
  const xml = await getXml(`${KOPIS}/pblprfr/${id}?service=${key}`, DAY);
  const db = xml?.match(/<db>[\s\S]*?<\/db>/)?.[0];
  if (!db) return { detail: {} };
  const flag = (tag: string) => pick(db, tag) === "Y";
  const genres = [
    flag("musicallicense") && "라이선스",
    flag("musicalcreate") && "창작",
    flag("visit") && "내한",
    flag("openrun") && "오픈런",
    flag("daehakro") && "대학로",
    flag("child") && "아동",
  ].filter((g): g is string => !!g);
  const age = pick(db, "prfage") ?? undefined;
  const from = pick(db, "prfpdfrom");
  const to = pick(db, "prfpdto");
  const castAll = [...new Set(names(pick(db, "prfcast")))];
  return {
    detail: {
      genres,
      director: names(pick(db, "prfcrew")).join(", ") || undefined,
      cast: castAll.slice(0, 8),
      producer: pick(db, "entrpsnmP") ?? pick(db, "entrpsnmA") ?? pick(db, "entrpsnm") ?? undefined,
      rating: toRating(age ?? null),
      age,
      runtime: toMinutes(pick(db, "prfruntime")),
      venue: venueName(pick(db, "fcltynm")),
      period: from && to ? `${from} ~ ${to}` : undefined,
    },
    synopsis: pick(db, "sty") ?? undefined,
    poster: kopisImage(pick(db, "poster")),
    from: from ?? undefined,
    to: to ?? undefined,
    title: pick(db, "prfnm") ?? undefined,
    genre: pick(db, "genrenm") ?? undefined,
    castAll, // 관람 일지: 출연진 전체 (회차마다 본 배우를 고른다)
  };
}

const keyOf = (title: string) => title.replace(/\s+/g, "");

// 공연 기간 → 오늘 기준 개막·폐막까지 일수 (음수 = 지난 날)
function span(r: BoxRow): { open?: number; close?: number; start: string; end: string } {
  const [start = "", end = ""] = r.period.split("~");
  return { open: daysFromToday(start), close: daysFromToday(end), start, end };
}

// 지난 월~일 주. i = 0 이 지난주 (같은 주는 같은 주소라 1주일 캐시가 된다)
function pastWeek(i: number): [string, string] {
  const dow = kstToday().getUTCDay() || 7; // 일요일 = 7
  return [kstYmd(dow + 7 * i + 6), kstYmd(dow + 7 * i)];
}

interface ShowPick {
  r: BoxRow;
  status: MovieStatus;
  rank?: number; // 지금 공연 중인 작품 중 예매 순위
  bestRank: number; // 상위권에 들었던 가장 높은 순위 (개막 예정은 기대 순위)
  closedAgo?: number; // 공연 종료: 막을 내린 지 며칠
  tradeActive?: TradeActivity; // 공연 종료: 실거래가 활발해 상장 폐지를 미뤘다
}

// activity: 실거래가 활발한 종목 (공연 종료 작품은 기준이 지나도 상장 폐지하지 않는다, 최대 SCAN_WEEKS 주)
// complete: 작품을 고르는 순위를 모두 받았는지 — 아니면 일부 작품이 빠진 목록이라 저장하지 않는다 (live.ts)
// only: 한 분야만 (live.ts 가 분야마다 따로 저장한다)
export async function fetchShows(
  dt: string,
  activity = new Map<string, TradeActivity>(),
  only?: Category
): Promise<{ entries: RealEntry[]; complete: boolean }> {
  const key = process.env.KOPIS_API_KEY;
  if (!key) return { entries: [], complete: true };

  const lists = await Promise.all(
    SHOW_RULES.filter((s) => !only || s.category === only).map(async (s) => {
      // 최근 7일 예매 순위: 전국 → 지역 순서로 이어 붙인다 (같은 작품은 아래에서 한 번만 센다).
      // 작품을 고르는 데 가장 중요해서 지난 주 순위 수십 건보다 먼저 보낸다 (접속이 끊기기 시작하면 뒤 요청부터 막힌다)
      const weekCharts = await Promise.all(s.areas.map((area) => boxOffice(key, s.code, kstYmd(7), dt, 3600, area)));
      const [weekList, dayList] = await Promise.all([
        Promise.all(Array.from({ length: SCAN_WEEKS }, (_, i) => boxOffice(key, s.code, ...pastWeek(i), 7 * DAY))),
        // 공시용 일별 순위: 어제는 1시간, 지난날은 하루 캐시
        Promise.all(
          Array.from({ length: HISTORY_DAYS }, (_, i) => kstYmd(i + 1)).map((d, i) =>
            boxOffice(key, s.code, d, d, i === 0 ? 3600 : DAY)
          )
        ),
      ]);
      // 작품을 고르는 순위(최근 7일·지난 주들)를 하나라도 못 받았으면 일부 작품이 빠진다. 일별 순위는 공시만 빠진다
      const missed = [...weekCharts, ...weekList].some((c) => c === null);
      const week = weekCharts.flatMap((c) => c ?? []);
      const weeks = weekList.map((c) => c ?? []);
      const days = dayList.map((c) => c ?? []);
      // 하루 순위는 10위까지만 "순위권"으로 본다 (영화와 같은 기준)
      const history: DayChart[] = days
        .map((rows, i) => ({
          ymd: kstYmd(i + 1),
          rows: rows.filter((r) => r.rank <= 10).map((r) => ({ movieCd: r.id, rank: String(r.rank), audiAcc: "0" })),
        }))
        .reverse();

      // 1) 최근 7일 예매 순위: 공연 중인 작품은 순위를 다시 매기고, 개막 전 작품은 따로
      const running = new Map<string, { r: BoxRow; rank: number }>();
      const upcoming: BoxRow[] = [];
      for (const row of week) {
        const r = { ...row, title: cleanTitle(row.title) };
        const { open, close } = span(r);
        if (NOT_A_SHOW.test(r.title) || open === undefined || close === undefined) continue;
        const k = keyOf(r.title);
        if (open <= 0 && close >= 0) {
          if (!running.has(k)) running.set(k, { r, rank: running.size + 1 });
        } else if (open > 0 && open <= UPCOMING_DAYS) {
          upcoming.push(r);
        }
      }

      // 2) 지난 몇 주 동안 주마다 상위권(그 주까지 개막한 작품 중 top)에 든 작품
      const charted = new Map<string, { r: BoxRow; bestRank: number; recent: boolean }>();
      weeks.forEach((rows, i) => {
        const weekEnd = daysFromToday(pastWeek(i)[1]) ?? 0;
        const seen = new Set<string>();
        for (const row of rows) {
          const r = { ...row, title: cleanTitle(row.title) };
          const { open, close } = span(r);
          const k = keyOf(r.title);
          if (NOT_A_SHOW.test(r.title) || open === undefined || open > weekEnd || seen.has(k)) continue;
          seen.add(k);
          if (seen.size > s.top) break;
          // 같은 작품의 여러 공연(지역·시즌) 중 가장 늦게 끝나는 공연을 남긴다
          const prev = charted.get(k);
          const keepPrev = prev && (span(prev.r).close ?? -Infinity) >= (close ?? -Infinity);
          charted.set(k, {
            r: keepPrev ? prev.r : r,
            bestRank: Math.min(prev?.bestRank ?? seen.size, seen.size),
            recent: (prev?.recent ?? false) || i < RECENT_WEEKS,
          });
        }
      });

      // 3) 상태: 지금 상위권이거나 최근 RECENT_WEEKS 주 안에 상위권에 든 작품은 공연이 끝날 때까지 공연 중,
      //    막을 내리면 흥행에 따라 4~12주(showKeepDays) 동안 공연 종료, 그 뒤 상장 폐지
      //    단, 실거래가 활발한 공연 종료 작품은 상장 폐지하지 않는다
      const picks: ShowPick[] = [];
      for (const [k, c] of running) {
        const before = charted.get(k);
        if (c.rank <= s.top || before?.recent) {
          picks.push({ r: c.r, status: "상영 중", rank: c.rank, bestRank: Math.min(c.rank, before?.bestRank ?? c.rank) });
        }
      }
      for (const [k, c] of charted) {
        if (running.has(k)) continue;
        const { open, close } = span(c.r);
        if (open === undefined || close === undefined || open > 0) continue;
        if (close >= 0) {
          if (c.recent) picks.push({ r: c.r, status: "상영 중", bestRank: c.bestRank }); // 이번 주 예매 집계에만 빠진 경우
          continue;
        }
        const tradeActive = activity.get(realListingId(s.category, "KOPIS", c.r.title));
        if (tradeActive || (c.recent && -close <= showKeepDays(c.bestRank))) {
          picks.push({ r: c.r, status: "상영 종료", bestRank: c.bestRank, closedAgo: -close, tradeActive });
        }
      }
      const listed = new Set(picks.map((p) => keyOf(p.r.title)));
      for (const r of upcoming) {
        const k = keyOf(r.title);
        if (listed.has(k)) continue;
        listed.add(k);
        const order = picks.filter((p) => p.status === "개봉 예정").length + 1;
        if (order > s.upcoming) break;
        picks.push({ r, status: "개봉 예정", bestRank: order });
      }
      return { missed, picks: picks.map((p) => ({ ...p, category: s.category, history })) };
    })
  );

  const entries = lists.flatMap((l) => l.picks);
  // 작품 정보: 하루 캐시라 KOPIS 를 하루 한 번 정도만 부른다
  const details = await Promise.all(entries.map((e) => showDetail(key, e.r.id)));

  const shows = entries.map((p, i): RealEntry => {
    const d = details[i];
    const { open, start, end } = span(p.r);
    const keepDays = showKeepDays(p.bestRank);
    // 실거래가 활발하면 상장 폐지 일정이 없다
    const delistIn = p.closedAgo !== undefined && !p.tradeActive ? keepDays - p.closedAgo + 1 : undefined;
    const venue = d.detail.venue ?? p.r.venue;
    // KOPIS 는 줄거리를 대개 비워 둔다 → 공연장·기간·형태로 한 줄 소개 (뮤지컬·연극 모두 받침이 있어 "이에요")
    const kind = d.detail.genres?.find((g) => g === "라이선스" || g === "창작" || g === "내한");
    const verb = p.status === "상영 종료" ? "공연한" : p.status === "개봉 예정" ? "공연할" : "공연하는";
    const about = `${venue}에서 ${start} ~ ${end} ${verb} ${kind ? `${kind} ` : ""}${p.category}이에요.`;
    const info =
      p.status === "상영 종료"
        ? `${end} 폐막 · 최고 예매 ${p.bestRank}위`
        : p.status === "개봉 예정"
          ? `${start} 개막 예정 · ${venue}`
          : p.rank
            ? `공연 중인 ${p.category} 예매 ${p.rank}위 · ${venue}`
            : `공연 중 · ${venue}`;
    return {
      title: p.r.title,
      category: p.category,
      source: "KOPIS",
      status: p.status,
      info,
      rank: p.rank,
      bestRank: p.bestRank,
      delistIn,
      tradeActive: p.tradeActive,
      openDay: open,
      poster: d.poster ?? p.r.poster,
      synopsis: d.synopsis ?? about,
      // 공연 기간은 상세(pblprfr)를 못 받았으면 순위 줄의 기간으로 (예전엔 상세를 받은 몇 편만 '공연 종료 D-n'·기간 막대가 보였다)
      detail: { ...d.detail, venue, period: d.detail.period ?? (start && end ? `${start.trim()} ~ ${end.trim()}` : undefined) },
      disclosures: [
        ...(p.status === "개봉 예정" ? [] : boxOfficeDisclosures(p.r.id, p.history, SHOW_RANK_MOVE, "예매 순위")),
        ...showDisclosures({ status: p.status, start, end, openDay: open, delistIn, keepDays }),
        ...(p.tradeActive ? [keptDisclosure(p.tradeActive)] : []),
      ],
    };
  });
  return { entries: shows, complete: !lists.some((l) => l.missed) };
}

// ── 운영자 직접 상장 (manual-server.ts) ──────────────────

// 운영자가 고른 공연 하나를 종목으로: 공연 기간으로 상태를 정한다 (예매 순위가 없어 가치는 순위권 아래쪽으로 시작)
//   막을 내린 뒤에는 순위권 밖 작품과 같은 기간(showKeepDays()) 동안 거래하다 상장 폐지 (실거래가 활발하면 유지)
export async function manualShow(m: ManualAdd, activity = new Map<string, TradeActivity>()): Promise<RealEntry | null> {
  const key = process.env.KOPIS_API_KEY;
  if (!key) return null;
  const d = await showDetail(key, m.code);
  if (!d.from || !d.to) return null;
  const open = daysFromToday(d.from);
  const close = daysFromToday(d.to);
  if (open === undefined || close === undefined) return null;
  const keepDays = showKeepDays();
  const tradeActive = close < 0 ? activity.get(realListingId(m.category, "KOPIS", m.title)) : undefined;
  if (close < 0 && !tradeActive && -close > keepDays) return null;
  const status: MovieStatus = open > 0 ? "개봉 예정" : close >= 0 ? "상영 중" : "상영 종료";
  const delistIn = status === "상영 종료" && !tradeActive ? keepDays + close + 1 : undefined;
  const venue = d.detail.venue ?? "";
  return {
    title: m.title,
    category: m.category,
    source: "KOPIS",
    status,
    manual: true,
    info:
      status === "상영 종료" ? `${d.to} 폐막 · 운영자 상장` : status === "개봉 예정" ? `${d.from} 개막 예정 · ${venue}` : `공연 중 · ${venue}`,
    delistIn,
    tradeActive,
    openDay: open,
    poster: d.poster,
    synopsis: d.synopsis ?? `${venue}에서 ${d.from} ~ ${d.to} 공연하는 ${m.category}이에요.`,
    detail: { ...d.detail, venue },
    disclosures: [
      manualDisclosure(m.at),
      ...showDisclosures({ status, start: d.from, end: d.to, openDay: open, delistIn, keepDays }),
      ...(tradeActive ? [keptDisclosure(tradeActive)] : []),
    ],
  };
}

export interface ShowHit {
  code: string; // mt20id
  title: string; // 종목 이름 (지역 표시 등을 뺀 것)
  rawTitle: string;
  category: Category;
  listingId: string; // 상장하면 붙을 종목 id (이미 상장됐는지 비교용)
  period: string;
  venue: string;
  area: string;
  state: string; // 공연예정 · 공연중 · 공연완료
  poster?: string;
}

// 관리자 검색: 공연명으로 앞뒤 1년 안의 뮤지컬·연극.
// 기간을 바꿔 부를 수 있다 (from·to = 며칠 전, kstYmd). 지난 기간은 결과가 거의 바뀌지 않아 더 오래 저장한다
export async function searchShows(q: string, from = 365, to = -365, revalidate = 3600): Promise<ShowHit[]> {
  const key = process.env.KOPIS_API_KEY;
  if (!key || !q.trim()) return [];
  const xml = await getXml(
    `${KOPIS}/pblprfr?service=${key}&stdate=${kstYmd(from)}&eddate=${kstYmd(to)}&cpage=1&rows=40&shprfnm=${encodeURIComponent(q.trim())}`,
    revalidate
  );
  const blocks = xml?.match(/<db>[\s\S]*?<\/db>/g) ?? [];
  return blocks.flatMap((b) => {
    const code = pick(b, "mt20id");
    const rawTitle = pick(b, "prfnm");
    const genre = pick(b, "genrenm");
    const category: Category | null = genre === "뮤지컬" ? "뮤지컬" : genre === "연극" ? "연극" : null;
    if (!code || !rawTitle || !category) return [];
    const title = cleanTitle(rawTitle);
    return [
      {
        code,
        title,
        rawTitle,
        category,
        listingId: realListingId(category, "KOPIS", title),
        period: `${pick(b, "prfpdfrom") ?? ""} ~ ${pick(b, "prfpdto") ?? ""}`,
        venue: pick(b, "fcltynm") ?? "",
        area: pick(b, "area") ?? "",
        state: pick(b, "prfstate") ?? "",
        poster: kopisImage(pick(b, "poster")),
      },
    ];
  });
}

// 흥행 예측(predict-server.ts)용: 그날 예매 순위 (지역 공연은 제목 하나로, 행사성 공연은 빼고 다시 순위를 매긴다)
export async function showDayChart(category: Category, ymd: string): Promise<{ title: string; rank: number }[]> {
  const key = process.env.KOPIS_API_KEY;
  const rule = SHOW_RULES.find((s) => s.category === category);
  if (!key || !rule) return [];
  const rows = (await boxOffice(key, rule.code, ymd, ymd, ymd < kstYmd(1) ? 7 * DAY : 1800)) ?? [];
  const seen = new Set<string>();
  const out: { title: string; rank: number }[] = [];
  for (const row of rows) {
    const title = cleanTitle(row.title);
    if (NOT_A_SHOW.test(title) || seen.has(keyOf(title))) continue;
    seen.add(keyOf(title));
    out.push({ title, rank: out.length + 1 });
  }
  return out;
}

// ── 관람 일지 (diary) ──────────────────────────────────

export interface DiaryShowHit {
  code: string; // mt20id
  title: string;
  category: Category;
  sub: string; // "샤롯데씨어터 · 2026.08.13 ~ 2027.03.01"
  poster?: string;
  venue?: string;
}

// 관람 일지 '더 예전 공연 찾기': 1년 전부터 9년 전까지를 2년씩 나눠 찾는다.
// 한 번에 긴 기간을 묻지 않고 지금 쓰는 기간(앞뒤 1년 = 2년)과 같은 너비로만 묻는다 (KOPIS 가 긴 기간을 어떻게 다루는지 확인하지 못해서)
const YEAR = 365;
const OLDER_WINDOWS = [1, 3, 5, 7].map((y) => ({ from: (y + 2) * YEAR, to: y * YEAR }));

// 관람 일지 작품 찾기: 기본은 관리자 검색과 같은 범위(앞뒤 1년)에서 이미 막을 올린 공연만 (개막 예정은 아직 볼 수 없다).
// older 면 그보다 예전(9년 전까지)에 공연한 작품을 최근에 끝난 순으로 (KOPIS 요청 4번, 하루 저장).
//   지역 순회·시즌이 다르면 공연장·기간이 달라 따로 보여 준다
export async function diarySearchShows(q: string, older = false): Promise<DiaryShowHit[]> {
  let hits: ShowHit[];
  if (older) {
    const seen = new Set<string>();
    // 기간 경계에 걸친 공연은 두 번 나온다
    hits = (await Promise.all(OLDER_WINDOWS.map((w) => searchShows(q, w.from, w.to, DAY))))
      .flat()
      .filter((h) => !seen.has(h.code) && seen.add(h.code))
      .sort((a, b) => periodEnd(b).localeCompare(periodEnd(a)))
      .slice(0, 30);
  } else hits = await searchShows(q);
  return hits
    .filter((h) => h.state !== "공연예정")
    .slice(0, older ? 30 : 20)
    .map((h) => {
      const venue = venueName(h.venue);
      return { code: h.code, title: h.title, category: h.category, sub: [venue, h.period].filter(Boolean).join(" · "), poster: h.poster, venue };
    });
}

// "2019.03.01 ~ 2019.05.31" → "2019.05.31" (같은 꼴이라 글자로 비교해도 날짜 순)
const periodEnd = (h: ShowHit) => h.period.split("~")[1]?.trim() ?? "";

// 관람 일지에 남길 공연 정보: 출연진 전체·공연장·포스터 (KOPIS 공연 상세)
export async function diaryShow(
  code: string
): Promise<{ title: string; category: Category; poster?: string; cast: string[]; venue?: string; runtime?: number } | null> {
  const key = process.env.KOPIS_API_KEY;
  if (!key || !/^[A-Za-z0-9]{1,20}$/.test(code)) return null;
  const d = await showDetail(key, code);
  const category: Category | null = d.genre === "뮤지컬" ? "뮤지컬" : d.genre === "연극" ? "연극" : null;
  if (!d.title || !category) return null;
  return {
    title: cleanTitle(d.title),
    category,
    poster: d.poster,
    cast: (d.castAll ?? []).slice(0, 30),
    venue: d.detail.venue,
    runtime: d.detail.runtime,
  };
}
