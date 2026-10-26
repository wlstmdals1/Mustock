import { Suspense } from "react";
import type { Metadata } from "next";
import { ExploreView } from "./ExploreView";

export const metadata: Metadata = {
  title: "작품 둘러보기 · MUSTOCK",
};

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
