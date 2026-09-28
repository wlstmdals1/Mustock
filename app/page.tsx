import { MarketBoard } from "./components/MarketBoard";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">MUSTOCK</h1>
        <p className="mt-1 text-sm text-muted">
          뮤지컬·연극·영화를 주식처럼 거래하는 가상 모의투자 · 실제 작품의 흥행·가치와
          무관한 시뮬레이션입니다.
        </p>
      </div>
      <MarketBoard />
    </main>
  );
}
