import { Suspense } from "react";
import type { Metadata } from "next";
import { THEMES } from "@/app/lib/explore";
import { ExploreView } from "./ExploreView";

// 테마(?theme=)마다 제목·설명·canonical 을 따로 (사이트맵에 테마별 주소가 있는데 모두 같은 제목이었다).
// 검색어(?q=)·정렬 같은 나머지 조건은 같은 페이지로 본다
export async function generateMetadata({ searchParams }: PageProps<"/explore">): Promise<Metadata> {
  const { theme } = await searchParams;
  const t = THEMES.find((x) => x.key === theme && x.key !== "all");
  if (!t)
    return {
      title: "영화·뮤지컬·연극 흥행 순위 – 작품 둘러보기 | 뮤즈증권",
      description: "박스오피스·예매 순위와 모의투자 가치를 한 화면에서. 지금 상영·공연 중인 작품을 장르·배우·감독으로 찾아보세요.",
      alternates: { canonical: "/explore" },
    };
  return {
    title: `${t.label} · 작품 둘러보기 | 뮤즈증권`,
    description: `${t.desc} — 뮤지컬·영화·연극에 투자하는 모의 주식시장 뮤즈증권`,
    alternates: { canonical: `/explore?theme=${t.key}` },
  };
}

export default async function ExplorePage({ searchParams }: PageProps<"/explore">) {
  const { q } = await searchParams;
  return (
    <main className="flex-1">
      {/* 헤더 검색으로 새 검색어가 들어오면 필터를 새로 시작하도록 key 로 다시 마운트 */}
      <Suspense>
        <ExploreView key={typeof q === "string" ? q : ""} />
      </Suspense>
    </main>
  );
}
