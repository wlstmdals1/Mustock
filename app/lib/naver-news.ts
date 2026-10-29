// 서버 전용: 작품별 실제 뉴스 (네이버 뉴스 검색, NAVER API HUB)
// 기사 본문은 가져오지 않고 제목·요약·원문 링크만 보여 준다 (네이버 검색 API 이용 조건)
// 같은 작품은 1시간 동안 저장해 둔 결과를 다시 쓴다

import type { Listing } from "./data";

export interface NewsLink {
  id: string;
  title: string;
  summary: string;
  url: string; // 언론사 원문 (없으면 네이버 뉴스)
  source: string; // 언론사 주소 (예: www.dailian.co.kr)
  at: number; // 기사 시각(ms)
  headline: boolean; // 기사 제목에 작품명이 있다 → 이 작품 기사가 확실해서 가치에 반영한다 (impact.ts)
}

const ENDPOINT = "https://naverapihub.apigw.ntruss.com/search/v1/news";
const MAX = 12;

// 분야별로 기사 안에 함께 나와야 하는 말 (같은 이름의 다른 이야기를 거르기 위해)
const CONTEXT: Record<Listing["category"], string[]> = {
  영화: ["영화", "관객", "개봉", "박스오피스", "극장", "감독", "주연", "배우", "흥행", "시사회", "예매"],
  뮤지컬: ["뮤지컬", "공연", "무대", "개막", "캐스팅", "배우", "넘버", "티켓"],
  연극: ["연극", "공연", "무대", "개막", "대학로", "배우", "티켓"],
};

const strip = (s: string) =>
  s
    .replace(/<[^>]+>/g, "")
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .trim();

const squash = (s: string) => s.toLowerCase().replace(/[\s:·\-–—,.!?'"()[\]「」『』<>]/g, "");

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// 기사가 이 작품 이야기인지: 0 = 아님, 1 = 요약에서만 언급, 2 = 기사 제목에 작품명, +0.5 = 감독·출연진 이름도 나옴
// (2 이상이면 제목에 작품명이 있는 기사)
// (같은 제목의 다른 작품 기사보다 이 작품 사람들이 나오는 기사를 앞에 둔다)
// - 기사는 작품명을 따옴표·꺾쇠로 감싸 쓴다 (‘인턴’, '타짜4', 《명량》) → 감싼 이름이면 인정
// - 감싸지 않은 이름은 기사 제목에 있고 3글자 이상일 때만 (짧은 이름은 '인턴십'·'명량 대첩' 같은 다른 뜻이 많다)
// - 그리고 분야 관련 말이나 감독·출연진 이름이 같이 나와야 한다
function relevance(l: Listing, title: string, summary: string): number {
  const text = `${title} ${summary}`;
  // 부제가 붙은 제목은 앞부분만 맞아도 된다 (예: "타짜: 벨제붑의 노래" → "타짜")
  const names = [...new Set([l.title, l.title.split(/[:：]/)[0]].map((n) => n.trim()))].filter((n) => n.length >= 2);
  // 이름 바로 뒤에 한글이 이어지면 다른 낱말 ('오디세이아', '인턴십'). 숫자는 괜찮다 ('타짜4')
  const quoted = (s: string) =>
    names.some((n) => new RegExp(`[‘'"<《「『〈]\\s*${escapeRe(n)}(?![가-힣])`).test(s));
  // 따옴표 없이 제목에 쓴 이름: 띄어쓰기·문장부호 차이는 무시하고, 뒤에는 한글이 아니거나 조사만 (‘실낙원도’는 되고 ‘오디세이아’는 안 됨)
  const plainInTitle = names.some((n) => {
    const chars = [...squash(n)];
    if (chars.length < 3) return false;
    const body = chars.map(escapeRe).join("[\\s:·\\-]*");
    return new RegExp(`${body}(?![가-힣]|$)|${body}$|${body}(?=(?:은|는|이|가|을|를|도|의|에|와|과|로|만|까지|인데|이다)(?![가-힣]))`, "i").test(title);
  });
  const inTitle = quoted(title) || plainInTitle;
  if (!inTitle && !quoted(summary)) return 0;
  const people = [l.info.director, ...l.info.cast.slice(0, 4)].flatMap((p) => (p ? p.split(/,\s*/) : []));
  const withPeople = people.some((p) => text.includes(p));
  if (!withPeople && !CONTEXT[l.category].some((w) => text.includes(w))) return 0;
  return (inTitle ? 2 : 1) + (withPeople ? 0.5 : 0);
}

export async function newsFor(l: Listing): Promise<NewsLink[] | null> {
  const id = process.env.NAVER_CLIENT_ID;
  const secret = process.env.NAVER_CLIENT_SECRET;
  if (!id || !secret) return null; // 키가 없으면 화면은 기존 소식만
  const query = `${l.title.split(/[:：]/)[0]} ${l.category}`;
  try {
    const res = await fetch(`${ENDPOINT}?query=${encodeURIComponent(query)}&display=50&sort=date`, {
      headers: { "X-NCP-APIGW-API-KEY-ID": id, "X-NCP-APIGW-API-KEY": secret },
      next: { revalidate: 3600 },
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      items?: { title: string; description: string; originallink?: string; link: string; pubDate: string }[];
    };
    const seen = new Set<string>();
    const found: (Omit<NewsLink, "headline"> & { score: number })[] = [];
    for (const it of json.items ?? []) {
      const title = strip(it.title);
      const summary = strip(it.description);
      const score = relevance(l, title, summary);
      if (!score) continue;
      // 같은 기사가 여러 매체에 실리면 제목 앞부분으로 한 번만
      const key = squash(title).slice(0, 18);
      if (seen.has(key)) continue;
      seen.add(key);
      const url = it.originallink || it.link;
      found.push({ id: key, title, summary, url, source: new URL(url).host.replace(/^www\./, ""), at: Date.parse(it.pubDate), score });
    }
    // 이 작품 기사일 가능성이 큰 순서, 같으면 최신순
    return found
      .sort((a, b) => b.score - a.score || b.at - a.at)
      .slice(0, MAX)
      .map((n) => ({ id: n.id, title: n.title, summary: n.summary, url: n.url, source: n.source, at: n.at, headline: n.score >= 2 }));
  } catch {
    return null;
  }
}
