// 연말 결산 공유 그림에 싣는 값 (순수 함수).
// 화면이 결산(yearRecap)에서 필요한 것만 골라 서버(app/api/diary/recap-image)에 보내고, 서버는 그 값을 다시 다듬어 그림을 그린다.
// 일지 원본은 보내지 않는다: 그림에 들어가는 숫자·제목·배우 이름·공연장·포스터 주소만

import type { DiaryCategory, YearRecap } from "./diary-stats.ts";

export interface RecapCard {
  year: number;
  name?: string; // "○○님의" (게스트·이름 숨김이면 없음)
  count: number;
  works: number;
  actors: number;
  byCategory: Record<DiaryCategory, number>;
  topWork?: { title: string; count: number };
  topActor?: { name: string; count: number };
  topVenue?: { name: string; count: number };
  busiestMonth?: { months: number[]; count: number };
  spent: number;
  posters: string[]; // 5장까지
}

export const CARD_POSTERS = 5;
const TEXT_MAX = 40;

// '가장 바빴던 달' 글자: 같은 편수인 달이 세 달까지면 모두 '3월·11월', 더 많으면 '3월 외 3달' (화면과 공유 그림이 같이 쓴다)
export function monthsLabel(months: number[]): string {
  return months.length <= 3 ? months.map((m) => `${m}월`).join("·") : `${months[0]}월 외 ${months.length - 1}달`;
}
// 포스터는 KOPIS·TMDB 그림만 (서버가 그 주소로 그림을 받으러 간다)
export const POSTER_URL = /^https:\/\/(kopis\.or\.kr|image\.tmdb\.org)\/[^"<> ]{1,400}$/;

export function toCard(r: YearRecap, name?: string): RecapCard {
  return {
    year: r.year,
    name,
    count: r.count,
    works: r.works,
    actors: r.actors,
    byCategory: r.byCategory,
    topWork: r.topWork && { title: r.topWork.title, count: r.topWork.count },
    topActor: r.topActor && { name: r.topActor.name, count: r.topActor.count },
    topVenue: r.topVenue && { name: r.topVenue.name, count: r.topVenue.count },
    busiestMonth: r.busiestMonth,
    spent: r.spent,
    posters: r.posters.slice(0, CARD_POSTERS),
  };
}

// 서버에서 화면이 보낸 숫자·글자를 다듬는다 (diary-share.ts 도 쓴다)
export const cleanInt = (v: unknown, max: number) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.round(v))) : 0);
export const cleanText = (v: unknown) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, TEXT_MAX) : "");
function named<K extends string>(v: unknown, key: K): ({ count: number } & Record<K, string>) | undefined {
  if (!v || typeof v !== "object") return undefined;
  const o = v as Record<string, unknown>;
  const label = cleanText(o[key]);
  const count = cleanInt(o.count, 100000);
  return label && count ? ({ [key]: label, count } as { count: number } & Record<K, string>) : undefined;
}

// 서버: 화면이 보낸 값을 믿지 않고 다듬는다 (형식이 틀리면 null)
export function cleanCard(raw: unknown): RecapCard | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const year = cleanInt(o.year, 9999);
  if (year < 1900) return null;
  const cats = (o.byCategory ?? {}) as Record<string, unknown>;
  const month = (o.busiestMonth ?? null) as Record<string, unknown> | null;
  const months = [...new Set((Array.isArray(month?.months) ? month.months : []).map((v) => cleanInt(v, 12)).filter((v) => v >= 1))].sort((a, b) => a - b);
  const monthCount = cleanInt(month?.count, 100000);
  const name = cleanText(o.name).slice(0, 12);
  return {
    year,
    name: name || undefined,
    count: cleanInt(o.count, 100000),
    works: cleanInt(o.works, 100000),
    actors: cleanInt(o.actors, 100000),
    byCategory: { 뮤지컬: cleanInt(cats["뮤지컬"], 100000), 연극: cleanInt(cats["연극"], 100000), 영화: cleanInt(cats["영화"], 100000) },
    topWork: named(o.topWork, "title"),
    topActor: named(o.topActor, "name"),
    topVenue: named(o.topVenue, "name"),
    busiestMonth: months.length && monthCount ? { months, count: monthCount } : undefined,
    spent: cleanInt(o.spent, 10_000_000_000),
    posters: (Array.isArray(o.posters) ? o.posters : []).filter((p): p is string => typeof p === "string" && POSTER_URL.test(p)).slice(0, CARD_POSTERS),
  };
}
