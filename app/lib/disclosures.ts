// 서버 전용: 실제 데이터로 만드는 영화·공연 공시
// - 박스오피스: 최근 며칠의 KOBIS·KOPIS 일별 순위를 하루씩 비교 → 10위권 진입·이탈, 1위 등극, 순위 급변, 누적 관객 돌파(영화)
// - 상장 상태: 신규 상장(개봉·개막일), 상영 종료 지정, 상장 폐지 예고, 상장 예정(개봉 전)
// 같은 일은 늘 같은 id·시각으로 나온다 (기사·RSS 가 같은 공시를 새 글로 오인하지 않게)

import { ACTIVE_TRADING, kstYmd, type Disclosure, type MovieStatus, type TradeActivity } from "./data";
import { dividendNote } from "./dividends";

const DAY_MS = 86400000;

// 이 관객 수를 넘는 날 공시한다
const MILESTONES = [100_000, 500_000, 1_000_000, 2_000_000, 3_000_000, 5_000_000, 7_000_000, 10_000_000, 15_000_000];

// "20261027" 의 KST hour 시 (ms). 아직 오지 않은 시각이면 지금으로 (집계가 아침보다 일찍 나온 경우)
function kstAt(ymd: string, hour: number): number {
  const t = Date.UTC(Number(ymd.slice(0, 4)), Number(ymd.slice(4, 6)) - 1, Number(ymd.slice(6, 8)), hour - 9);
  return Math.min(t, Date.now());
}

function addDays(ymd: string, days: number): string {
  const t = Date.UTC(Number(ymd.slice(0, 4)), Number(ymd.slice(4, 6)) - 1, Number(ymd.slice(6, 8))) + days * DAY_MS;
  return new Date(t).toISOString().slice(0, 10).replace(/-/g, "");
}

const todayYmd = () => kstYmd(0);

const ymdOf = (date: string) => date.replace(/\D/g, "").slice(0, 8);
const md = (ymd: string) => `${Number(ymd.slice(4, 6))}월 ${Number(ymd.slice(6, 8))}일`;
const manText = (n: number) => `${Math.round(n / 10000).toLocaleString("ko-KR")}만`;

export interface DayChart {
  ymd: string; // 집계한 날
  rows: { movieCd: string; rank: string; audiAcc: string }[];
}

// 하루씩 비교한 박스오피스 공시. history 는 오래된 날 → 최근 날 순서
// minMove: 이만큼 이상 움직여야 순위 변동 공시
// chart: 공연은 KOPIS '예매 순위' (박스오피스라고 쓰면 연극에 '박스오피스 1위'가 붙는다)
export function boxOfficeDisclosures(movieCd: string, history: DayChart[], minMove = 2, chart = "박스오피스"): Disclosure[] {
  const out: Disclosure[] = [];
  for (let i = 1; i < history.length; i++) {
    const before = history[i - 1];
    const day = history[i];
    if (before.rows.length === 0 || day.rows.length === 0) continue; // 그날 집계를 못 받았으면 비교하지 않는다
    const prev = before.rows.find((r) => r.movieCd === movieCd);
    const cur = day.rows.find((r) => r.movieCd === movieCd);
    const at = kstAt(addDays(day.ymd, 1), 8); // 그날 집계는 다음 날 아침에 나온다
    const when = `${md(day.ymd)} 일별 ${chart}`;
    const name = `일별 ${chart}`; // 제목에도 '일별' — 작품 배지의 순위(공연 최근 7일·영화 어제)와 기준이 달라 어긋나 보였다
    if (cur && !prev) {
      out.push({
        id: `in-${day.ymd}`,
        at,
        title: `${name} 10위권 진입 (${cur.rank}위)`,
        body: `${when}에서 ${cur.rank}위로 10위 안에 들었어요.`,
        impact: "호재",
      });
    } else if (prev && !cur) {
      out.push({
        id: `out-${day.ymd}`,
        at,
        title: `${name} 10위권 이탈`,
        body: `${when}에서 10위 밖으로 밀려났어요. (전날 ${prev.rank}위)`,
        impact: "악재",
      });
    } else if (prev && cur) {
      const from = Number(prev.rank);
      const to = Number(cur.rank);
      if (to === 1 && from !== 1) {
        const id = `top-${day.ymd}`;
        out.push({ id, at, title: `${name} 1위 등극`, body: `${when} 1위에 올랐어요. (전날 ${from}위)${dividendNote(id)}`, impact: "호재" });
      } else if (Math.abs(from - to) >= minMove) {
        out.push({
          id: `rank-${day.ymd}`,
          at,
          title: `${name} ${to < from ? "상승" : "하락"}: ${from}위 → ${to}위`,
          body: `${when} 기준이에요.`,
          impact: to < from ? "호재" : "악재",
        });
      }
      const a = Number(prev.audiAcc);
      const b = Number(cur.audiAcc);
      for (const m of MILESTONES) {
        if (a < m && b >= m) {
          out.push({
            id: `aud-${m}`,
            at,
            title: `누적 관객 ${manText(m)} 명 돌파`,
            body: `${md(day.ymd)}까지 누적 관객은 ${b.toLocaleString("ko-KR")}명이에요.${dividendNote(`aud-${m}`)}`,
            impact: "호재",
          });
        }
      }
    }
  }
  return out;
}

// KOBIS 영화의 상장 상태 공시
export function statusDisclosures(f: {
  status: MovieStatus;
  openDt: string;
  weeksOff?: number;
  delistIn?: number;
}): Disclosure[] {
  const out: Disclosure[] = [];
  const open = ymdOf(f.openDt);
  const sinceOpen = open ? (Date.now() - kstAt(open, 9)) / DAY_MS : Infinity;
  // 개봉한 지 2주 안이면 상장 공시를 남겨 둔다
  if ((f.status === "상영 중" || f.status === "상영 종료") && sinceOpen >= 0 && sinceOpen <= 14) {
    out.push({
      id: "listed",
      at: kstAt(open, 9),
      title: "개봉일 거래 시작",
      body: `${md(open)} 개봉과 함께 상장됐어요.`,
      impact: "중립",
    });
  }
  if (f.status === "상영 종료" && f.weeksOff) {
    // 마지막으로 주간 10위에 든 주(월~일)가 끝난 다음 월요일에 지정
    const last = addDays(todayYmd(), -7 * f.weeksOff);
    const dow = new Date(Date.UTC(Number(last.slice(0, 4)), Number(last.slice(4, 6)) - 1, Number(last.slice(6, 8)))).getUTCDay();
    const monday = addDays(last, (8 - dow) % 7 || 7);
    out.push({
      id: "ended",
      at: kstAt(monday, 8),
      title: "상영 종료 작품 지정",
      body: "주간 박스오피스 10위 밖으로 밀려나 상영 종료 작품이 됐어요. 흥행 기준에 못 미치면 일정 기간 뒤 최종 막이 내려 거래가 끝나요.",
      impact: "악재",
    });
  }
  if (f.delistIn !== undefined && f.delistIn <= 14) out.push(delistWarning(f.delistIn, "주간 박스오피스 10위 안에 다시 들면 연장돼요."));
  return out;
}

// TMDB 에서 온 영화(개봉 예정·개봉 첫 주)의 공시
export function debutDisclosures(releaseDate: string, openDay: number, delistIn?: number): Disclosure[] {
  const open = ymdOf(releaseDate);
  if (openDay > 0) {
    return [
      {
        id: "prelist",
        at: kstAt(todayYmd(), 8),
        title: `개봉 예정 · ${md(open)} 개봉일부터 거래 (D‑${openDay})`,
        body: "개봉 전에는 거래할 수 없고, 예매가로 사전 예매할 수 있어요. 예매가는 기대 인기도로 정해져요.",
        impact: "중립",
      },
    ];
  }
  return [
    { id: "listed", at: kstAt(open, 9), title: "개봉일 거래 시작", body: `${md(open)} 개봉과 함께 상장됐어요.`, impact: "중립" },
    ...(delistIn !== undefined ? [delistWarning(delistIn, "개봉 첫 주 안에 일별 박스오피스 10위에 들면 상장이 유지돼요.")] : []),
  ];
}

// KOPIS 공연의 상장 상태 공시: 상장 예정(개막 전), 개막일 상장, 폐막 예정, 공연 종료 지정, 상장 폐지 예고
export function showDisclosures(s: {
  status: MovieStatus;
  start: string;
  end: string;
  openDay?: number;
  delistIn?: number;
  keepDays: number; // 막을 내린 뒤 거래하는 기간
}): Disclosure[] {
  const open = ymdOf(s.start);
  const end = ymdOf(s.end);
  const keep = `${Math.round(s.keepDays / 7)}주`;
  if (s.status === "개봉 예정") {
    return [
      {
        id: "prelist",
        at: kstAt(todayYmd(), 8),
        title: `개막 예정 · ${md(open)} 개막일부터 거래 (D‑${s.openDay})`,
        body: "개막 전에는 거래할 수 없고, 예매가로 사전 예매할 수 있어요. 예매가는 예매 순위로 정해져요.",
        impact: "중립",
      },
    ];
  }
  const out: Disclosure[] = [];
  const sinceOpen = open ? (Date.now() - kstAt(open, 9)) / DAY_MS : Infinity;
  if (sinceOpen >= 0 && sinceOpen <= 14) {
    out.push({ id: "listed", at: kstAt(open, 9), title: "개막일 거래 시작", body: `${md(open)} 개막과 함께 상장됐어요.`, impact: "중립" });
  }
  // kstAt 은 미래 시각을 지금으로 자르므로 날짜끼리 직접 뺀다
  const dayNum = (ymd: string) => Date.UTC(Number(ymd.slice(0, 4)), Number(ymd.slice(4, 6)) - 1, Number(ymd.slice(6, 8))) / DAY_MS;
  const closeIn = end ? dayNum(end) - dayNum(todayYmd()) : undefined;
  if (s.status === "상영 중" && closeIn !== undefined && closeIn >= 0 && closeIn <= 14) {
    out.push({
      id: "closing",
      at: kstAt(addDays(end, -14), 8), // 폐막 2주 전에 안내
      title: `폐막 예정 안내 (${md(end)})`,
      body: `${md(end)} 마지막 공연 뒤에는 공연 종료 작품이 되고, ${keep} 동안 거래된 뒤 최종 막이 내려요.`,
      impact: "악재",
    });
  }
  if (s.status === "상영 종료") {
    out.push({
      id: "ended",
      at: kstAt(addDays(end, 1), 8),
      title: "공연 종료 작품 지정",
      body: `${md(end)} 마지막 공연으로 막을 내렸어요. ${keep} 동안 거래된 뒤 최종 막이 내려요.`,
      impact: "악재",
    });
    if (s.delistIn !== undefined && s.delistIn <= 14) out.push(delistWarning(s.delistIn, `막을 내린 공연은 ${keep} 뒤 최종 막이 내려요.`));
  }
  return out;
}

// 실거래가 활발해 상장 폐지를 미룬 상영·공연 종료 작품 (id 를 고정해 매일 새 공시로 쌓이지 않게)
// 운영자가 직접 상장한 작품 (박스오피스 순위와 무관하게)
export function manualDisclosure(at: number): Disclosure {
  return {
    id: "manual",
    at,
    title: "운영자가 직접 올린 작품",
    body: "회원 건의 등을 반영해 운영자가 직접 상장한 작품이에요. 박스오피스·예매 순위권 밖이라 가치는 순위권 아래쪽에서 시작해요.",
    impact: "중립",
  };
}

export function keptDisclosure(a: TradeActivity): Disclosure {
  return {
    id: "kept",
    at: kstAt(todayYmd(), 8),
    title: "실거래 활발 · 거래 계속",
    body: `최근 ${ACTIVE_TRADING.days}일 동안 회원 ${a.traders}명이 ${a.trades}번 거래해서 최종 막 없이 계속 거래돼요. 거래가 줄면 원래 기준대로 최종 막이 내릴 수 있어요.`,
    impact: "호재",
  };
}

// 상장 폐지 예고는 D-14 가 된 날 아침에 처음 나온 것으로 (매일 새 공시로 보이거나, 가치에 매일 다시 충격을 주지 않게)
function delistWarning(days: number, body: string): Disclosure {
  const first = addDays(todayYmd(), -Math.max(0, 14 - days));
  return { id: "delist-warn", at: kstAt(first, 8), title: `최종 막 예고 (${md(addDays(todayYmd(), days))})`, body, impact: "악재" };
}
