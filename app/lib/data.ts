// 작품(종목) 시드 데이터. 외부 API·DB 없이 이 모듈이 진실의 원천이다.
// 가격 이력은 시드 고정 난수로 생성되어 서버/클라이언트에서 동일하게 나온다.
// 작품 정보(장르·출연·개봉일 등)는 모의투자용 더미이며 실제와 다를 수 있다.

export type Category = "뮤지컬" | "연극" | "영화";

export const CATEGORIES: Category[] = ["뮤지컬", "연극", "영화"];

// 한국 시간 "지금" (UTC 필드로 읽으면 한국 날짜·시각이 나온다)
export function kstToday(): Date {
  return new Date(Date.now() + KST_MS);
}

// 한국 시간 = UTC+9. new Date(t + KST_MS) 를 UTC 필드(getUTCDate 등)로 읽으면 기기 시간대와 상관없이 한국 날짜·시각이 나온다
export const KST_MS = 9 * 3600 * 1000;

// 오늘(KST)에서 days 일 전 → "20241231"
export function kstYmd(daysAgo: number): string {
  const d = kstToday();
  d.setUTCDate(d.getUTCDate() - daysAgo);
  return d.toISOString().slice(0, 10).replace(/-/g, "");
}

export type Origin = "국내" | "해외";
export type MovieStatus = "상영 중" | "상영 종료" | "개봉 예정" | "명작";

// 실제 데이터(박스오피스 순위·관객·상장 상태)로 만든 공시
export interface Disclosure {
  id: string; // 작품 안에서 고유 (같은 공시는 늘 같은 id)
  at: number; // 공시 시각(ms)
  title: string;
  body?: string;
  impact: "호재" | "악재" | "중립";
}

// 관리자가 쓴 공시 (Firestore notices). listingId 가 ALL_LISTINGS 면 모든 작품 공시(사이트 공지)
export const ALL_LISTINGS = "all";
export interface Notice extends Disclosure {
  listingId: string;
  author: string;
}
export type Rating = "전체" | "12세" | "15세" | "19세";
export type Tag = "화제" | "마니아";

export const RATINGS: Rating[] = ["전체", "12세", "15세", "19세"];

export interface WorkInfo {
  origin?: Origin; // 영화만: 국내/해외
  genres: string[];
  director?: string; // 감독 · 연출 · 원작
  cast: string[];
  producer?: string; // 제작·배급사
  rating?: Rating; // 관람 등급
  runtime?: number; // 상영·공연 시간(분)
  age?: string; // 공연만: 관람 연령 원문 ("만 7세 이상")
  venue?: string; // 공연만: 공연장
  period?: string; // 공연만: 공연 기간 ("2026.08.13 ~ 2027.03.01")
  score?: number; // 관람객 평점(10점 만점, 실데이터 영화: TMDB 이용자 평점)
  openDay?: number; // 오늘 기준 개봉·개막일 (음수 = n일 전, 양수 = n일 후 예정)
  audience?: number; // 누적 관객 수
  booking?: number; // 예매율(%)
  revenue?: number; // 누적 매출(억 원)
  budget?: number; // 제작비(억 원, 추정) — 해외 작품은 국내 흥행과 비교하지 않으므로 비움
  tags: Tag[]; // 에디터 큐레이션 태그
  insight?: string; // 최근 가치 변화 요약(관람평 기반)
  news: string[];
}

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
  info: WorkInfo;
  // 라이브 모드(실데이터)에서만 채워짐
  rank?: number;
  source?: "KOBIS" | "KOPIS" | "TMDB";
  status?: MovieStatus; // 영화만
  delistIn?: number; // 상장 폐지까지 남은 일수 (상영 종료·박스오피스 집계 전 새 개봉작)
  tradeActive?: TradeActivity; // 상영·공연 종료 작품이 실거래가 활발해 상장 폐지를 미룬 경우
  manual?: boolean; // 박스오피스 순위가 아니라 운영자가 직접 상장한 작품 (manual-server.ts)
  orderFlow?: TradeFlow[]; // 최근 회원 체결 (FLOW_FADE_HOURS 안) — 순매수만큼 가치가 오른다
  disclosures?: Disclosure[]; // 실데이터 공시 (시드 작품은 없음)
  newsImpacts?: Disclosure[]; // 최근 실제 뉴스(네이버) 중 호재·악재 기사 — 공시처럼 가치에 반영 (impact.ts)
  bias?: number; // 방향성 (1위 0.0018 ≈ 하루 +3%, sim.ts)
  poster?: string; // 포스터 이미지 주소 (영화: TMDB, 공연: KOPIS)
  posters?: string[]; // 영화만: TMDB 의 다른 포스터 (포스터 카드 S석·R석·VIP석 그림, cards.ts posterFor)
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

// 실데이터 작품의 종목 id. 영화는 출처와 상관없이 같은 제목이면 같은 종목 (개봉 예정 → 상영 중 → 상영 종료로 이어진다)
export function realListingId(category: Category, source: string, title: string): string {
  return hashId((category === "영화" ? "KOBIS" : source) + "|" + title.replace(/\s+/g, ""));
}

// 실거래가 활발한 작품은 상장 폐지하지 않는다: 최근 days 일 동안 회원 traders 명 이상이 trades 번 이상 체결
// (한 사람이 여러 번 사고팔아서는 넘을 수 없게 회원 수도 본다)
export const ACTIVE_TRADING = { days: 7, traders: 3, trades: 10 };

export interface TradeActivity {
  trades: number; // 최근 체결 건수
  traders: number; // 거래한 회원 수
}

// 회원 체결 한 건 (공개 거래 기록 trades) — 사고판 수량만큼 가치가 움직인다 (impact.ts)
export interface TradeFlow {
  id: string; // 거래 기록 문서 id (서버에서 받은 것과 실시간으로 받은 것을 겹치지 않게)
  uid?: string; // 거래한 회원 — 한 사람이 움직일 수 있는 폭을 묶는 데 쓴다 (impact.ts)
  at: number;
  side: "buy" | "sell";
  qty: number;
}

// 분야별 액센트 색(라이트/다크 공통으로 무난한 톤)
export const CATEGORY_COLOR: Record<Category, string> = {
  뮤지컬: "#9333ea", // 보라
  연극: "#0d9488", // 청록
  영화: "#d97706", // 앰버
};

// 결정적 난수 생성기 (mulberry32)
export function mulberry32(seed: number): () => number {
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
    p = p * (1 + (rng() - 0.5) * sigma * 1.2);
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
  info: Partial<WorkInfo>;
}

const RAW: SeedInput[] = [
  // ── 뮤지컬 ──
  { id: "pht", ticker: "PHT", title: "오페라의 유령", category: "뮤지컬", basePrice: 120000, prevCloseDelta: -0.02, sharesTotal: 100000, synopsis: "오페라 하우스 지하의 유령과 크리스틴의 이야기",
    info: { budget: 150, genres: ["로맨스", "미스터리"], director: "앤드루 로이드 웨버 (작곡)", producer: "에스앤코", rating: "전체", openDay: -86, booking: 4.6, revenue: 380, tags: ["화제"],
      insight: "서울 공연 막바지로 남은 좌석이 줄며 신규 예매가 둔화됐어요. 지방 투어 발표 여부가 관건이에요.", news: ["서울 공연 마지막 4주", "지방 투어 일정 협의 중"] } },
  { id: "wkd", ticker: "WKD", title: "위키드", category: "뮤지컬", basePrice: 98000, prevCloseDelta: 0.015, sharesTotal: 100000, synopsis: "오즈의 두 마녀, 엘파바와 글린다",
    info: { budget: 140, genres: ["판타지", "드라마"], director: "스티븐 슈워츠 (작곡)", producer: "에스앤코", rating: "전체", openDay: -24, booking: 5.1, revenue: 210, tags: ["화제"],
      insight: "영화판 흥행으로 원작 무대를 보려는 관객이 늘며 티켓 오픈마다 대기열이 길어지고 있어요.", news: ["추가 회차 티켓 오픈", "싱어롱 데이 진행"] } },
  { id: "lms", ticker: "LMS", title: "레미제라블", category: "뮤지컬", basePrice: 88000, prevCloseDelta: -0.01, sharesTotal: 100000, synopsis: "장발장과 혁명기 프랑스의 대서사",
    info: { budget: 120, genres: ["드라마", "역사"], director: "클로드미셸 쇤베르크 (작곡)", producer: "레미제라블코리아", rating: "전체", openDay: -51, booking: 3.2, revenue: 260, tags: [],
      insight: "티켓 오픈 대기열이 길어지며 완만한 흐름을 이어가고 있어요.", news: ["2차 티켓 오픈 일정 공개"] } },
  { id: "jkh", ticker: "JKH", title: "지킬 앤 하이드", category: "뮤지컬", basePrice: 72000, prevCloseDelta: 0.03, sharesTotal: 120000, synopsis: "선과 악, 한 인간의 두 자아",
    info: { budget: 60, genres: ["스릴러", "드라마"], director: "프랭크 와일드혼 (작곡)", producer: "오디컴퍼니", rating: "12세", openDay: -33, booking: 3.9, revenue: 190, tags: ["화제"],
      insight: "‘지금 이 순간’ 넘버 영상이 SNS에서 확산되며 예매가 몰렸어요.", news: ["커튼콜 촬영 데이 진행", "앵콜 공연 확정"] } },
  { id: "fks", ticker: "FKS", title: "프랑켄슈타인", category: "뮤지컬", basePrice: 61000, prevCloseDelta: 0.008, sharesTotal: 120000, synopsis: "창조와 파멸의 비극",
    info: { budget: 70, genres: ["드라마", "스릴러"], director: "왕용범 (연출)", producer: "충무아트센터", rating: "12세", openDay: -12, booking: 2.4, revenue: 95, tags: [],
      insight: "개막 2주차 관람평이 안정적으로 쌓이며 재관람 예매가 늘고 있어요.", news: ["개막 기념 스페셜 커튼콜"] } },
  { id: "hro", ticker: "HRO", title: "영웅", category: "뮤지컬", basePrice: 54000, prevCloseDelta: -0.025, sharesTotal: 120000, synopsis: "안중근 의사의 마지막 1년",
    info: { budget: 50, genres: ["역사", "드라마"], director: "윤호진 (연출)", producer: "에이콤", rating: "전체", openDay: -140, booking: 1.9, revenue: 140, tags: [],
      insight: "단체 관람 수요가 일단락되며 소폭 조정 중이에요.", news: ["학생 단체 관람 프로그램 종료"] } },

  // ── 연극 ──
  { id: "rg3", ticker: "RG3", title: "리처드 3세", category: "연극", basePrice: 41000, prevCloseDelta: 0.02, sharesTotal: 150000, synopsis: "권력을 향한 셰익스피어 비극",
    info: { budget: 8, genres: ["비극", "역사"], director: "W. 셰익스피어 (원작)", rating: "15세", openDay: -19, booking: 1.6, revenue: 34, tags: ["마니아"],
      insight: "원캐스트 장기 공연으로 ‘배우의 독무대’라는 관람평이 많아요.", news: ["관객과의 대화 회차 공지"] } },
  { id: "wfg", ticker: "WFG", title: "고도를 기다리며", category: "연극", basePrice: 36000, prevCloseDelta: -0.03, sharesTotal: 150000, synopsis: "오지 않는 고도를 기다리는 두 사람",
    info: { budget: 3, genres: ["부조리극"], director: "사뮈엘 베케트 (원작)", producer: "극단 산울림", rating: "12세", openDay: -210, booking: 1.4, revenue: 18, tags: ["마니아"],
      insight: "대학로 장기 공연이 이어지며 마니아 관객의 재관람이 꾸준해요.", news: ["관객과의 대화 회차 신설"] } },
  { id: "liar", ticker: "LIAR", title: "라이어", category: "연극", basePrice: 28000, prevCloseDelta: 0.045, sharesTotal: 150000, synopsis: "거짓말이 부르는 코미디 소동극",
    info: { budget: 2, genres: ["코미디"], director: "레이 쿠니 (원작)", producer: "파파프로덕션", rating: "12세", openDay: -400, booking: 1.1, revenue: 26, tags: [],
      insight: "연말 단체 관람 문의가 늘며 반등했어요.", news: ["연말 특별 할인 프로모션"] } },
  { id: "rot", ticker: "ROT", title: "옥탑방 고양이", category: "연극", basePrice: 25000, prevCloseDelta: 0.01, sharesTotal: 180000, synopsis: "옥탑방 동거가 그리는 청춘 로맨스",
    info: { budget: 2, genres: ["로맨스", "코미디"], director: "김유리 (원작)", rating: "12세", openDay: -320, booking: 1.2, revenue: 22, tags: [],
      insight: "데이트 코스 수요가 꾸준해 주말 회차 판매율이 높아요.", news: ["주말 추가 회차 편성"] } },
  { id: "rof", ticker: "ROF", title: "관객모독", category: "연극", basePrice: 22000, prevCloseDelta: -0.04, sharesTotal: 180000, synopsis: "관객을 향해 던지는 실험극",
    info: { budget: 2, genres: ["실험극"], director: "페터 한트케 (원작)", producer: "극단 76", rating: "15세", openDay: -45, booking: 0.6, revenue: 9, tags: ["마니아"],
      insight: "호불호가 갈리는 관람평 속에 소수 마니아 관객의 재관람이 가치를 지탱해요.", news: ["재공연 기념 리딩 이벤트"] } },
  { id: "ham", ticker: "HAM", title: "햄릿", category: "연극", basePrice: 54200, prevCloseDelta: 0.058, sharesTotal: 150000, synopsis: "복수와 망설임 사이의 덴마크 왕자",
    info: { budget: 15, genres: ["비극"], director: "W. 셰익스피어 (원작)", producer: "신시컴퍼니", rating: "15세", openDay: -6, booking: 3.8, revenue: 42, tags: ["화제"],
      insight: "프리뷰 공연 후 ‘원작에 충실하면서도 무대가 현대적’이라는 관람평이 퍼지며 추가 회차 기대감에 급등했어요.", news: ["추가 회차 오픈 1분 만에 매진", "캐스트 라인업 공개"] } },
  { id: "shr", ticker: "SHR", title: "쉬어 매드니스", category: "연극", basePrice: 31700, prevCloseDelta: 0.023, sharesTotal: 150000, synopsis: "관객이 범인을 추리하는 참여형 코미디",
    info: { budget: 2, genres: ["코미디", "추리"], director: "파울 푀르트너 (원작)", rating: "12세", openDay: -260, booking: 0.9, revenue: 21, tags: ["마니아"],
      insight: "‘매번 결말이 달라 또 보고 싶다’는 관람평으로 재관람 비율이 올랐어요.", news: ["누적 공연 회차 신기록"] } },

  // ── 영화 (국내) ──
  { id: "pst", ticker: "PST", title: "기생충", category: "영화", basePrice: 105000, prevCloseDelta: 0.012, sharesTotal: 100000, synopsis: "두 가족의 계급 스릴러",
    info: { budget: 135, origin: "국내", genres: ["드라마", "스릴러"], director: "봉준호", cast: ["송강호", "이선균", "조여정", "최우식", "박소담"], producer: "CJ ENM", rating: "15세", openDay: -58, audience: 10_310_000, booking: 2.1, tags: [],
      insight: "기획전 재상영으로 극장에서 다시 보려는 관객이 몰렸어요.", news: ["감독 기획전 재상영 확정"] } },
  { id: "spr", ticker: "SPR", title: "서울의 봄", category: "영화", basePrice: 82000, prevCloseDelta: 0.022, sharesTotal: 100000, synopsis: "1979년 그날 밤의 군사 반란",
    info: { budget: 233, origin: "국내", genres: ["드라마", "시대극"], director: "김성수", cast: ["황정민", "정우성", "이성민"], producer: "플러스엠", rating: "12세", openDay: -72, audience: 13_120_000, booking: 4.1, tags: [],
      insight: "장기 상영 중에도 평점이 높게 유지되며 꾸준한 관객이 들고 있어요.", news: ["OTT 공개일 확정", "감독판 블루레이 예약 판매"] } },
  { id: "myr", ticker: "MYR", title: "명량", category: "영화", basePrice: 76000, prevCloseDelta: -0.008, sharesTotal: 100000, synopsis: "12척의 배로 330척에 맞선 명량 해전",
    info: { budget: 190, origin: "국내", genres: ["사극", "액션"], director: "김한민", cast: ["최민식", "류승룡", "조진웅"], producer: "CJ ENM", rating: "15세", openDay: -95, audience: 17_610_000, booking: 1.3, tags: [],
      insight: "역대 흥행 1위 기록이 재조명되며 관심이 이어지지만 신규 관객 유입은 둔화됐어요.", news: ["4K 리마스터 상영"] } },
  { id: "ext", ticker: "EXT", title: "극한직업", category: "영화", basePrice: 64000, prevCloseDelta: 0.005, sharesTotal: 120000, synopsis: "치킨집 잠복수사 코미디",
    info: { budget: 95, origin: "국내", genres: ["코미디", "범죄"], director: "이병헌", cast: ["류승룡", "이하늬", "진선규"], producer: "CJ ENM", rating: "15세", openDay: -110, audience: 16_260_000, booking: 1.0, tags: [],
      insight: "명절 특선 편성 소식에 소폭 상승했어요.", news: ["명절 특선 상영 편성"] } },
  { id: "pmu", ticker: "PMU", title: "파묘", category: "영화", basePrice: 58000, prevCloseDelta: 0.018, sharesTotal: 120000, synopsis: "묫자리에서 시작된 오컬트 미스터리",
    info: { budget: 140, origin: "국내", genres: ["오컬트", "미스터리"], director: "장재현", cast: ["최민식", "김고은", "유해진", "이도현"], producer: "쇼박스", rating: "15세", openDay: -41, audience: 11_910_000, booking: 12.8, tags: [],
      insight: "‘두 번 봐야 보이는 복선’ 리뷰가 확산되며 N차 관람 수요가 몰렸어요.", news: ["굿즈 포함 재개봉 확정", "누적 1,190만 돌파 기념 GV"] } },
  { id: "ctc", ticker: "CTC", title: "범죄도시", category: "영화", basePrice: 47000, prevCloseDelta: -0.015, sharesTotal: 120000, synopsis: "괴물형사의 범죄 소탕 액션",
    info: { budget: 50, origin: "국내", genres: ["범죄", "액션"], director: "강윤성", cast: ["마동석", "윤계상"], producer: "메가박스중앙플러스엠", rating: "19세", openDay: -28, audience: 6_880_000, booking: 3.6, tags: [],
      insight: "같은 주 액션 경쟁작 개봉으로 예매가 분산됐어요.", news: ["주말 상영관 수 감소"] } },
  { id: "hrb", ticker: "HRB", title: "하얼빈", category: "영화", basePrice: 102300, prevCloseDelta: 0.033, sharesTotal: 100000, synopsis: "1909년, 하얼빈으로 향하는 사람들",
    info: { budget: 300, origin: "국내", genres: ["시대극", "액션"], director: "우민호", cast: ["현빈", "박정민", "조우진"], producer: "CJ ENM", rating: "15세", openDay: -14, audience: 4_900_000, booking: 9.7, tags: [],
      insight: "개봉 2주차 좌석 판매율이 상승하고 ‘촬영과 음악이 압도적’이라는 관람평이 입소문을 타고 있어요.", news: ["IMAX 상영관 추가 배정", "개봉 2주차 박스오피스 1위 탈환"] } },
  { id: "vt2", ticker: "VT2", title: "베테랑2", category: "영화", basePrice: 71800, prevCloseDelta: -0.006, sharesTotal: 100000, synopsis: "돌아온 형사들과 새로운 연쇄 사건",
    info: { budget: 200, origin: "국내", genres: ["범죄", "액션"], director: "류승완", cast: ["황정민", "정해인"], producer: "CJ ENM", rating: "15세", openDay: -37, audience: 7_520_000, booking: 2.2, tags: [],
      insight: "평점은 안정적이지만 상영 회차가 줄며 거래가 조용해졌어요.", news: ["해외 영화제 초청 상영"] } },
  { id: "sq2", ticker: "SQ2", title: "오징어 게임 시즌2", category: "영화", basePrice: 152000, prevCloseDelta: 0.046, sharesTotal: 100000, synopsis: "다시 게임장으로 돌아온 참가자 456번",
    info: { budget: 1000, origin: "국내", genres: ["스릴러", "서바이벌"], director: "황동혁", cast: ["이정재", "이병헌", "임시완"], producer: "넷플릭스", rating: "19세", openDay: -9, booking: 31.4, revenue: 2140, tags: ["화제"],
      insight: "공개 첫 주 시청 시간이 전 시즌을 넘어섰다는 집계와 함께 ‘게임 설계가 더 촘촘해졌다’는 관람평이 늘며 기대감이 가치에 반영됐어요.", news: ["글로벌 OTT 비영어 부문 1위 3주 연속", "해외 팬 이벤트 일정 공개"] } },

  // ── 영화 (해외) ──
  { id: "io2", ticker: "IO2", title: "인사이드 아웃 2", category: "영화", basePrice: 99800, prevCloseDelta: 0.011, sharesTotal: 100000, synopsis: "사춘기 라일리의 머릿속에 찾아온 새 감정들",
    info: { origin: "해외", genres: ["애니메이션", "가족"], director: "켈시 맨", cast: ["에이미 포엘러", "마야 호크"], producer: "월트디즈니컴퍼니코리아", rating: "전체", openDay: -48, audience: 8_790_000, booking: 6.3, tags: [],
      insight: "가족 단위 관객의 주말 예매가 꾸준하고 ‘어른이 더 운다’는 관람평이 화제예요.", news: ["더빙판 상영관 확대"] } },
  { id: "dn2", ticker: "DN2", title: "듄: 파트2", category: "영화", basePrice: 88600, prevCloseDelta: -0.02, sharesTotal: 100000, synopsis: "사막 행성 아라키스에서 시작되는 복수",
    info: { origin: "해외", genres: ["SF", "액션"], director: "드니 빌뇌브", cast: ["티모시 샬라메", "젠데이아"], producer: "워너브러더스코리아", rating: "12세", openDay: -66, audience: 2_010_000, booking: 2.9, tags: [],
      insight: "특별관 재상영이 끝나며 일반관 위주로 전환되자 예매율이 하락했어요.", news: ["IMAX 재상영 종료"] } },
  { id: "mn2", ticker: "MN2", title: "모아나 2", category: "영화", basePrice: 76300, prevCloseDelta: 0.004, sharesTotal: 100000, synopsis: "다시 바다로 떠나는 모아나의 모험",
    info: { origin: "해외", genres: ["애니메이션", "모험"], director: "데이비드 데릭 주니어", cast: ["아우이 크라발호", "드웨인 존슨"], producer: "월트디즈니컴퍼니코리아", rating: "전체", openDay: -21, audience: 3_370_000, booking: 5.4, tags: [],
      insight: "방학 시즌 가족 관객 예매가 유지되며 보합권에서 움직이고 있어요.", news: ["겨울방학 특별 상영 확정"] } },
  { id: "elm", ticker: "ELM", title: "엘리멘탈", category: "영화", basePrice: 69500, prevCloseDelta: 0.01, sharesTotal: 100000, synopsis: "불과 물, 서로 다른 원소의 만남",
    info: { origin: "해외", genres: ["애니메이션", "로맨스"], director: "피터 손", cast: ["리아 루이스", "마무두 아티"], producer: "월트디즈니컴퍼니코리아", rating: "전체", openDay: -80, audience: 7_240_000, booking: 1.8, tags: [],
      insight: "역주행 흥행 사례로 재조명되며 관심이 이어지고 있어요.", news: ["재개봉 기념 포스터 증정"] } },

  // ── 개봉·개막 예정 (가제, 가상 작품) ──
  { id: "sum", ticker: "SUM", title: "여름의 끝에서 (가제)", category: "영화", basePrice: 30000, prevCloseDelta: -0.03, sharesTotal: 150000, synopsis: "마지막 여름방학, 다시 만난 두 사람",
    info: { budget: 60, origin: "국내", genres: ["로맨스", "드라마"], producer: "미정", rating: "12세", openDay: 18, booking: 0.8, tags: [],
      insight: "예고편 공개 후 ‘영상미가 좋다’는 반응이 이어지며 개봉 전 기대감이 오르고 있어요.", news: ["메인 예고편 공개"] } },
  { id: "orb", ticker: "ORB", title: "프로젝트 오비탈 (가제)", category: "영화", basePrice: 35000, prevCloseDelta: 0.02, sharesTotal: 150000, synopsis: "고장 난 우주정거장에 남겨진 승무원들",
    info: { origin: "해외", genres: ["SF", "스릴러"], producer: "미정", rating: "12세", openDay: 45, booking: 0.4, tags: [],
      insight: "해외 시사회 반응이 엇갈리며 개봉 전 가치가 출렁이고 있어요.", news: ["해외 시사회 첫 반응 공개"] } },
  { id: "mls", ticker: "MLS", title: "달빛 정거장 (가제)", category: "뮤지컬", basePrice: 32000, prevCloseDelta: -0.015, sharesTotal: 150000, synopsis: "막차가 떠난 정거장에서 시작되는 창작 뮤지컬",
    info: { budget: 25, genres: ["로맨스", "판타지"], producer: "미정", rating: "전체", openDay: 32, booking: 0.7, tags: ["화제"],
      insight: "쇼케이스 영상 조회수가 빠르게 늘며 창작 뮤지컬로는 이례적인 관심을 받고 있어요.", news: ["쇼케이스 개최", "1차 티켓 오픈 예정"] } },
  { id: "act", ticker: "ACT", title: "세 번째 막 (가제)", category: "연극", basePrice: 18000, prevCloseDelta: 0.01, sharesTotal: 200000, synopsis: "은퇴를 앞둔 배우의 마지막 무대",
    info: { budget: 1, genres: ["드라마"], producer: "미정", rating: "15세", openDay: 9, booking: 0.3, tags: ["마니아"],
      insight: "소극장 초연작으로 프리뷰 티켓이 빠르게 소진됐어요.", news: ["프리뷰 공연 일정 공개"] } },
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
    info: { genres: [], cast: [], tags: [], news: [], ...r.info },
  };
});

export function getListing(id: string): Listing | undefined {
  return LISTINGS.find((l) => l.id === id);
}

// 화면에 보이는 상태 이름: 공연은 같은 상태를 "공연 중 / 공연 종료 / 개막 예정"으로
export function statusText(l: Listing): string | undefined {
  if (!l.status || l.category === "영화") return l.status;
  return l.status.replace("상영", "공연").replace("개봉", "개막");
}

// 공연이 막을 내리기까지 남은 날 (공연 기간 "2026.08.13 ~ 2026.11.15" 의 끝 날짜, 한국 날짜 기준). 0 = 오늘이 마지막 공연.
// 기간이 없으면(영화·상세 정보를 못 받은 공연) undefined
export function closingIn(l: Listing, now = Date.now()): number | undefined {
  const m = /~\s*(\d{4})\.(\d{2})\.(\d{2})/.exec(l.info.period ?? "");
  if (!m) return undefined;
  const today = Math.floor((now + KST_MS) / 86400000);
  return Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000 - today;
}

// 공연 기간 속 오늘: 며칠째인지(개막일 = 1일째), 공연 종료까지 며칠, 지난 비율(0~1). 시작·끝 날짜(일 단위, UTC 자정 기준)도 함께.
// 기간을 모르거나 2년이 넘으면(오픈런처럼 끝이 사실상 없는 공연) undefined
export function runProgress(l: Listing, now = Date.now()) {
  const m = /(\d{4})\.(\d{2})\.(\d{2})\s*~\s*(\d{4})\.(\d{2})\.(\d{2})/.exec(l.info.period ?? "");
  if (!m) return undefined;
  const start = Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000;
  const end = Date.UTC(+m[4], +m[5] - 1, +m[6]) / 86400000;
  if (end <= start || end - start > 730) return undefined;
  const today = Math.floor((now + KST_MS) / 86400000);
  return { day: today - start + 1, left: end - today, ratio: Math.min(1, Math.max(0, (today - start) / (end - start))), start, end };
}

// 상장까지 남은 일수 (개봉 예정 영화는 개봉일에 상장, 그 전엔 거래 불가). 상장된 작품이면 undefined
// 작품 화면 제목 (서버 metadata 와 화면의 탭 제목이 같은 모양): 공연은 '예매 순위', 영화는 '관객 수'로 찾는 사람을 잡는다.
// site.ts(SITE_NAME)는 서버 전용이라 이름을 여기 적는다
export const listingTitle = (title: string, category: Category) =>
  `${title} ${category === "영화" ? "관객 수·흥행" : "예매 순위·흥행"} – ${category} 모의투자 | 뮤즈증권`;

export function daysToListing(l: Listing): number | undefined {
  return l.status === "개봉 예정" && (l.info.openDay ?? 0) > 0 ? l.info.openDay : undefined;
}

export const SEED_CASH = 10_000_000; // 초기 시드머니
