import type { Metadata } from "next";
import { WreathBoard } from "./WreathBoard";

export const metadata: Metadata = {
  title: "화환 순위 | 뮤즈증권",
  description: "이번 주 응원 화환을 많이 받은 영화·뮤지컬·연극 작품 순위",
  alternates: { canonical: "/wreaths" },
};

export default function WreathsPage() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
      <WreathBoard />
    </main>
  );
}
