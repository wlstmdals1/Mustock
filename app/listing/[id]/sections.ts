// 작품 페이지 머리글 옆 메뉴: 차트·호가(기본 페이지) + 작품 정보 하위 페이지
export const SECTIONS = [
  { key: "info", label: "기본 정보" },
  { key: "metrics", label: "투자 지표" },
  { key: "news", label: "뉴스·공시" },
  { key: "talk", label: "관객 토론" },
] as const;

export type SectionKey = (typeof SECTIONS)[number]["key"];
