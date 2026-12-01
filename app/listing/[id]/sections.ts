// 작품 페이지 머리글 옆 메뉴: 차트·주문(기본 페이지) + 작품 정보 하위 페이지
export const SECTIONS = [
  { key: "info", label: "기본 정보" },
  { key: "metrics", label: "투자 지표" },
  { key: "news", label: "뉴스·공시" },
  { key: "wreath", label: "응원 화환" },
] as const;

export type SectionKey = (typeof SECTIONS)[number]["key"];

// 탭 페이지 제목: 작품 화면 제목(layout.tsx) 앞에 탭 이름을 붙인다
export async function sectionTitle(key: SectionKey, parent: Promise<{ title?: { absolute: string } | null }>) {
  const t = (await parent).title?.absolute;
  const label = SECTIONS.find((s) => s.key === key)!.label;
  return t ? { title: { absolute: `${label} · ${t}` } } : {};
}
