// 서버 전용: 실제 흥행 데이터(KOBIS 영화 / KOPIS 공연)를 가져와
// 각 종목의 "일일 방향성(bias)"으로 환산한다.
// - KOBIS: 영화관입장권통합전산망 일별 박스오피스 (JSON)
// - KOPIS: 공연예술통합전산망 박스오피스 (XML)
// 키가 없거나 호출이 실패하면 빈 객체를 반환 → 클라이언트는 순수 시뮬레이션으로 폴백.

import { LISTINGS } from "./data";

export interface Fundamental {
  rank: number;
  source: "KOBIS" | "KOPIS";
  bias: number; // 틱당 가감 비율 (양수=상승 압력)
}

// 어제 날짜 (KST 기준, 박스오피스는 전일 집계)
function targetDate(): string {
  const now = new Date(Date.now() + 9 * 3600 * 1000); // UTC→KST
  now.setUTCDate(now.getUTCDate() - 1);
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  return `${y}${m}${d}`;
}

function normalize(s: string): string {
  return s.replace(/\s+/g, "").toLowerCase();
}

// 순위(1~10)를 틱당 방향성으로 환산. 상위일수록 상승 압력, 하위는 하락.
function rankToBias(rank: number): number {
  const capped = Math.min(Math.max(rank, 1), 10);
  return (5.5 - capped) * 0.0004; // rank1: +0.0018, rank10: -0.0018
}

interface RealEntry {
  title: string;
  rank: number;
  source: "KOBIS" | "KOPIS";
}

async function fetchKobis(dt: string): Promise<RealEntry[]> {
  const key = process.env.KOBIS_API_KEY;
  if (!key) return [];
  try {
    const url = `https://www.kobis.or.kr/kobisopenapi/webservice/rest/boxoffice/searchDailyBoxOfficeList.json?key=${key}&targetDt=${dt}`;
    const res = await fetch(url, { next: { revalidate: 3600 } });
    if (!res.ok) return [];
    const json = await res.json();
    const list: Array<{ rank: string; movieNm: string }> =
      json?.boxOfficeResult?.dailyBoxOfficeList ?? [];
    return list.map((m) => ({
      title: m.movieNm,
      rank: Number(m.rank),
      source: "KOBIS" as const,
    }));
  } catch {
    return [];
  }
}

// <tag>값</tag> (CDATA 포함) 추출
function pick(block: string, tag: string): string | null {
  const m = block.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`));
  if (!m) return null;
  return m[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/, "$1").trim();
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
      if (title && rnum) {
        out.push({ title, rank: Number(rnum), source: "KOPIS" });
      }
    }
    return out;
  } catch {
    return [];
  }
}

export async function getFundamentals(): Promise<Record<string, Fundamental>> {
  const dt = targetDate();
  const [kobis, kopis] = await Promise.all([fetchKobis(dt), fetchKopis(dt)]);
  const real = [...kobis, ...kopis];
  if (real.length === 0) return {};

  const out: Record<string, Fundamental> = {};
  for (const l of LISTINGS) {
    const key = normalize(l.title);
    const hit = real.find((r) => {
      const rk = normalize(r.title);
      return rk === key || rk.includes(key) || key.includes(rk);
    });
    if (hit) {
      out[l.id] = {
        rank: hit.rank,
        source: hit.source,
        bias: rankToBias(hit.rank),
      };
    }
  }
  return out;
}
