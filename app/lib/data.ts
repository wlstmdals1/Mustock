// 작품(종목) 시드 데이터. 외부 API·DB 없이 이 모듈이 진실의 원천이다.
// 가격 이력은 시드 고정 난수로 생성되어 서버/클라이언트에서 동일하게 나온다.

export type Category = "뮤지컬" | "연극" | "영화";

export const CATEGORIES: Category[] = ["뮤지컬", "연극", "영화"];

export interface Listing {
  id: string;
  ticker: string;
  title: string;
  category: Category;
  basePrice: number; // 세션 시작가(현재가의 초기값)
  prevClose: number; // 전일종가(등락률 기준선)
  sharesTotal: number;
  sigma: number; // 분야별 변동성
  synopsis: string;
  history: number[]; // 초기 주가 이력(스파크라인·차트용)
  // 라이브 모드(실데이터)에서만 채워짐
  rank?: number;
  source?: "KOBIS" | "KOPIS";
  bias?: number; // 틱당 방향성
}

export const SIGMA: Record<Category, number> = {
  영화: 0.012,
  뮤지컬: 0.014,
  연극: 0.022,
};

// 문자열 → 안정적 id (제목이 차트에 있는 동안 동일 유지 → 보유내역 보존)
export function hashId(s: string): string {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return "lv_" + (h >>> 0).toString(36);
}

// 분야별 액센트 색(라이트/다크 공통으로 무난한 톤)
export const CATEGORY_COLOR: Record<Category, string> = {
  뮤지컬: "#9333ea", // 보라
  연극: "#0d9488", // 청록
  영화: "#d97706", // 앰버
};

// 결정적 난수 생성기 (mulberry32)
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 시드 고정 이력 생성: 마지막 값이 base가 되도록 뒤에서 앞으로 랜덤워크.
export function genHistory(seed: number, base: number, sigma: number, n = 60): number[] {
  const rng = mulberry32(seed);
  const raw: number[] = [];
  let p = base;
  for (let i = 0; i < n; i++) {
    raw.push(Math.round(p));
    p = p * (1 + (rng() - 0.5) * sigma * 3.2);
  }
  return raw.reverse(); // 마지막 원소 = base
}

interface SeedInput {
  id: string;
  ticker: string;
  title: string;
  category: Category;
  basePrice: number;
  prevCloseDelta: number; // base 대비 전일종가 비율(±)
  sharesTotal: number;
  synopsis: string;
}

const RAW: SeedInput[] = [
  { id: "pht", ticker: "PHT", title: "오페라의 유령", category: "뮤지컬", basePrice: 120000, prevCloseDelta: -0.02, sharesTotal: 100000, synopsis: "오페라 하우스 지하의 유령과 크리스틴의 이야기" },
  { id: "wkd", ticker: "WKD", title: "위키드", category: "뮤지컬", basePrice: 98000, prevCloseDelta: 0.015, sharesTotal: 100000, synopsis: "오즈의 두 마녀, 엘파바와 글린다" },
  { id: "lms", ticker: "LMS", title: "레미제라블", category: "뮤지컬", basePrice: 88000, prevCloseDelta: -0.01, sharesTotal: 100000, synopsis: "장발장과 혁명기 프랑스의 대서사" },
  { id: "jkh", ticker: "JKH", title: "지킬 앤 하이드", category: "뮤지컬", basePrice: 72000, prevCloseDelta: 0.03, sharesTotal: 120000, synopsis: "선과 악, 한 인간의 두 자아" },
  { id: "fks", ticker: "FKS", title: "프랑켄슈타인", category: "뮤지컬", basePrice: 61000, prevCloseDelta: 0.008, sharesTotal: 120000, synopsis: "창조와 파멸의 비극" },
  { id: "hro", ticker: "HRO", title: "영웅", category: "뮤지컬", basePrice: 54000, prevCloseDelta: -0.025, sharesTotal: 120000, synopsis: "안중근 의사의 마지막 1년" },
  { id: "rg3", ticker: "RG3", title: "리처드 3세", category: "연극", basePrice: 41000, prevCloseDelta: 0.02, sharesTotal: 150000, synopsis: "권력을 향한 셰익스피어 비극" },
  { id: "wfg", ticker: "WFG", title: "고도를 기다리며", category: "연극", basePrice: 36000, prevCloseDelta: -0.03, sharesTotal: 150000, synopsis: "오지 않는 고도를 기다리는 두 사람" },
  { id: "liar", ticker: "LIAR", title: "라이어", category: "연극", basePrice: 28000, prevCloseDelta: 0.045, sharesTotal: 150000, synopsis: "거짓말이 부르는 코미디 소동극" },
  { id: "rot", ticker: "ROT", title: "옥탑방 고양이", category: "연극", basePrice: 25000, prevCloseDelta: 0.01, sharesTotal: 180000, synopsis: "옥탑방 동거가 그리는 청춘 로맨스" },
  { id: "rof", ticker: "ROF", title: "관객모독", category: "연극", basePrice: 22000, prevCloseDelta: -0.04, sharesTotal: 180000, synopsis: "관객을 향해 던지는 실험극" },
  { id: "pst", ticker: "PST", title: "기생충", category: "영화", basePrice: 105000, prevCloseDelta: 0.012, sharesTotal: 100000, synopsis: "두 가족의 계급 스릴러" },
  { id: "spr", ticker: "SPR", title: "서울의 봄", category: "영화", basePrice: 82000, prevCloseDelta: 0.022, sharesTotal: 100000, synopsis: "1979년 그날 밤의 군사 반란" },
  { id: "myr", ticker: "MYR", title: "명량", category: "영화", basePrice: 76000, prevCloseDelta: -0.008, sharesTotal: 100000, synopsis: "이순신과 한산 앞바다의 해전" },
  { id: "ext", ticker: "EXT", title: "극한직업", category: "영화", basePrice: 64000, prevCloseDelta: 0.005, sharesTotal: 120000, synopsis: "치킨집 잠복수사 코미디" },
  { id: "pmu", ticker: "PMU", title: "파묘", category: "영화", basePrice: 58000, prevCloseDelta: 0.018, sharesTotal: 120000, synopsis: "묫자리에서 시작된 오컬트 미스터리" },
  { id: "ctc", ticker: "CTC", title: "범죄도시", category: "영화", basePrice: 47000, prevCloseDelta: -0.015, sharesTotal: 120000, synopsis: "괴물형사의 범죄 소탕 액션" },
];

export const LISTINGS: Listing[] = RAW.map((r, i) => {
  const sigma = SIGMA[r.category];
  return {
    id: r.id,
    ticker: r.ticker,
    title: r.title,
    category: r.category,
    basePrice: r.basePrice,
    prevClose: Math.round(r.basePrice * (1 - r.prevCloseDelta)),
    sharesTotal: r.sharesTotal,
    sigma,
    synopsis: r.synopsis,
    history: genHistory(1000 + i * 97, r.basePrice, sigma),
  };
});

export function getListing(id: string): Listing | undefined {
  return LISTINGS.find((l) => l.id === id);
}

export const SEED_CASH = 10_000_000; // 초기 시드머니
