import { Suspense } from "react";
import type { Metadata } from "next";
import { CompareView } from "./CompareView";

export const metadata: Metadata = {
  title: "멀티 차트 | 뮤즈증권",
  alternates: { canonical: "/compare" },
};

export default function ComparePage() {
  return (
    <main className="flex-1">
      {/* 비교 작품 목록을 주소(?ids=)에서 읽으므로 Suspense 경계 필요 */}
      <Suspense>
        <CompareView />
      </Suspense>
    </main>
  );
}
