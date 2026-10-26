import { Suspense } from "react";
import MovieDashboard from "./components/MovieDashboard";

export default function Home() {
  return (
    <main className="flex-1">
      {/* 선택 작품을 URL(?work=)에서 읽으므로 Suspense 경계 필요 */}
      <Suspense>
        <MovieDashboard />
      </Suspense>
    </main>
  );
}
