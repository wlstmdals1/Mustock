import type { Metadata } from "next";

// 화면(page.tsx)이 "use client" 라 탭 제목은 여기서
export const metadata: Metadata = {
  title: "내 수집 | 뮤즈증권",
};

export default function CollectionLayout({ children }: { children: React.ReactNode }) {
  return children;
}
