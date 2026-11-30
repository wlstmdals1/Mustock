// 사이트 구역: 뮤즈닷컴 첫 화면('/') 아래에 뮤즈증권(/stock 과 작품·계좌 화면들)과 뮤즈다이어리(/diary).
// 맨 위 구역 탭(SectionBar)으로 오가고, 구역마다 머리글 메뉴·폰 하단 탭 바·로고 이름이 바뀐다.
// 내 계정·로그인·공지사항·고객센터·약관처럼 두 서비스가 같이 쓰는 화면은 뮤즈닷컴 구역으로 보여 준다
// (예전엔 증권 구역이라, 다이어리에서 내 계정을 누르면 머리글이 뮤즈증권으로 바뀌었다). 이용 안내도 두 서비스를 다 설명해서 여기

export type Section = "home" | "market" | "diary";

const SHARED = ["/account", "/login", "/notices", "/support", "/guide", "/terms", "/privacy", "/admin"];
const under = (pathname: string, base: string) => pathname === base || pathname.startsWith(`${base}/`);

export const sectionOf = (pathname: string): Section =>
  pathname === "/" || SHARED.some((b) => under(pathname, b))
    ? "home"
    : under(pathname, "/diary") || under(pathname, "/diary-guide") // 다이어리 안내 글은 로그인 확인이 없는 따로 주소지만 다이어리 구역
      ? "diary"
      : "market";

export const SECTIONS: { key: Section; href: string; label: string; brand: string }[] = [
  { key: "home", href: "/", label: "뮤즈닷컴", brand: "뮤즈닷컴" },
  // 다이어리를 먼저 (뮤즈닷컴 첫 화면 카드·중심 메시지 '본 작품은 기록하고, 좋아하는 작품은 응원하세요'와 같은 순서)
  { key: "diary", href: "/diary", label: "다이어리", brand: "뮤즈다이어리" },
  { key: "market", href: "/stock", label: "증권", brand: "뮤즈증권" },
];

// 다이어리 메뉴 (머리글·폰 하단 탭 바가 같이 쓴다)
export const DIARY_NAV = [
  { href: "/diary", label: "내 일지" },
  { href: "/diary/calendar", label: "달력" },
  { href: "/diary/works", label: "작품별" },
  { href: "/diary/book", label: "티켓북" },
  { href: "/diary/recap", label: "연말 결산" },
];

// 구역 첫 화면은 그 주소일 때만 '지금 있는 메뉴', 나머지는 아래 화면까지
const SECTION_HOMES = new Set(SECTIONS.map((s) => s.href));
export const isNavOn = (pathname: string, href: string) =>
  SECTION_HOMES.has(href) ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

// 폰 하단 탭 바의 '기록' 버튼 → 다이어리 화면(DiaryShell)이 기록하기 시트를 연다
export const DIARY_NEW_EVENT = "diary:new";
