"use client";

import Link from "next/link";
import { useAuth } from "@/app/lib/auth-context";
import { useMarket } from "@/app/lib/market";
import { SEED_CASH } from "@/app/lib/data";
import { CHECKIN_REWARD } from "@/app/lib/orders";
import { MISSION_REWARD } from "@/app/lib/game";
import { compactWon, groupDigits } from "@/app/lib/format";
import { FINISH_CLASS, Tutorial, type TutorialStep } from "./Tutorial";

// 그림 칸에 줄여 그린 순위 줄 (값은 예시)
const ROWS = [
  { title: "뮤지컬 A", price: "18,400", pct: "+4.2%", up: true },
  { title: "영화 B", price: "9,150", pct: "-1.3%", up: false },
  { title: "연극 C", price: "12,700", pct: "+0.8%", up: true },
];

const STEPS: TutorialStep[] = [
  {
    title: `가상 투자금 ${groupDigits(SEED_CASH / 10_000)}만 원으로 시작해요`,
    body: "진짜 돈은 들지 않아요. 지금 상영·공연 중인 영화·뮤지컬·연극이 하나하나 종목이에요.",
    art: (
      <div className="text-center">
        <p className="text-sm text-muted">투자할 수 있는 돈</p>
        <p className="mt-1 text-4xl font-bold tabular-nums tracking-tight">{groupDigits(SEED_CASH)}원</p>
      </div>
    ),
  },
  {
    title: "흥행하면 오르고, 식으면 내려요",
    body: "예매율·관객 수·작품 소식에 따라 1주 가격이 매일 움직여요. 다른 회원들의 투자도 가격을 움직여요.",
    art: (
      <ul className="w-full max-w-[16rem] divide-y divide-foreground/10 rounded-xl border border-foreground/10 bg-background text-sm">
        {ROWS.map((r) => (
          <li key={r.title} className="flex items-center justify-between px-3 py-2">
            <span className="font-semibold">{r.title}</span>
            <span className="text-right tabular-nums">
              {r.price}원 <span className={r.up ? "text-up" : "text-down"}>{r.pct}</span>
            </span>
          </li>
        ))}
      </ul>
    ),
  },
  {
    title: "작품을 눌러 투자하기",
    body: (
      <>
        마음에 드는 작품 화면에서 <strong className="font-semibold text-foreground">투자하기</strong>로 사고, 오르면{" "}
        <strong className="font-semibold text-foreground">투자금 회수</strong>로 팔아요. 처음 투자한 작품마다 포스터 카드를 한 장씩 받아요.
      </>
    ),
    art: (
      <div className="flex w-full max-w-[16rem] gap-2">
        <span className="flex h-11 flex-1 items-center justify-center rounded-xl bg-red-600 font-semibold text-white">투자하기</span>
        <span className="flex h-11 flex-1 items-center justify-center rounded-xl bg-blue-600 font-semibold text-white">투자금 회수</span>
      </div>
    ),
  },
  {
    title: "매일 들르면 투자금이 늘어요",
    body: "이벤트에서 출석하고, 오늘의 미션과 흥행 예측으로 투자금을 더 받아요. 처음 온 사람은 출석·미션 보상이 받을 때마다 두 배씩 커져요(×64까지).",
    art: (
      <div className="flex flex-col items-stretch gap-2 text-sm">
        <span className="flex items-center justify-between gap-6 rounded-xl border border-warn/40 px-3 py-2">
          <span className="font-semibold">출석</span>
          <span className="font-bold tabular-nums text-warn">+{compactWon(CHECKIN_REWARD)} 원 ×2</span>
        </span>
        <span className="flex items-center justify-between gap-6 rounded-xl border border-warn/40 px-3 py-2">
          <span className="font-semibold">오늘의 미션</span>
          <span className="font-bold tabular-nums text-warn">+{compactWon(MISSION_REWARD)} 원 ×2</span>
        </span>
      </div>
    ),
  },
];

// 뮤즈증권 처음 안내: 로그인했고 아직 한 번도 거래하지 않은 사람에게 증권 홈에서 한 번
export function StockTutorial() {
  const { user } = useAuth();
  const { ready, orders, holdings } = useMarket();
  const eligible = Boolean(user) && ready && orders.length === 0 && Object.keys(holdings).length === 0;
  return (
    <Tutorial
      id="stock"
      service="뮤즈증권"
      steps={STEPS}
      eligible={eligible}
      finish={(close) => (
        <Link href="/explore" onClick={close} className={FINISH_CLASS}>
          작품 고르러 가기
        </Link>
      )}
    />
  );
}
