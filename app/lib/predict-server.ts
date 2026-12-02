// 서버 전용: 흥행 예측 문제와 정답 (/api/predict)
//   문제: "D일 영화 박스오피스 1위는?" · "D일 뮤지컬 예매 1위는?"
//   후보: D-2일 순위 상위 5편 (그 집계가 D-1일 아침에 나와서, D 전날 하루 동안 고를 수 있다)
//   마감: D일 0시 (한국 시간) · 정답: D일 순위 1위 (D+1일 아침에 나온다)
//   보상: 고른 작품의 D-2일 순위가 낮을수록 크다 (뜻밖의 1위를 맞히면 더 받는다)
//         후보 밖 작품이 1위를 하는 데 걸 수도 있다 ("그 밖의 작품", 가장 큰 보상)
// 고른 기록·채점·보상 지급은 각자의 원장에서 (orders.ts placePrediction · settlePredictions)

import { kstYmd, realListingId } from "./data";
import { movieDayChart } from "./live-movies";
import { showDayChart } from "./live-shows";
import { OTHER, type PredictCategory, type Question } from "./predict-types";

// 상금: 처음의 3배 (12월 2일). 이미 고른 예측은 고를 때 상금 그대로
const REWARDS = [30_000, 90_000, 150_000, 240_000, 300_000]; // 후보 순위 1~5위
const CANDIDATES = REWARDS.length;
const OTHER_REWARD = 450_000;
const PAST_DAYS = 6; // 지난 문제는 이만큼 (결과 확인·채점용)

// "20261030" → "2026-10-30"
const iso = (ymd: string) => `${ymd.slice(0, 4)}-${ymd.slice(4, 6)}-${ymd.slice(6, 8)}`;

function chartOf(category: PredictCategory, ymd: string) {
  return category === "영화" ? movieDayChart(ymd) : showDayChart(category, ymd);
}

async function question(category: PredictCategory, daysAgo: number): Promise<Question | null> {
  const date = kstYmd(daysAgo); // 맞힐 날 (daysAgo = -1 이면 내일)
  const [base, result] = await Promise.all([
    chartOf(category, kstYmd(daysAgo + 2)),
    daysAgo >= 1 ? chartOf(category, date) : Promise.resolve([]), // 오늘 이후 순위는 아직 없다
  ]);
  if (base.length === 0) return null; // 후보를 정할 집계가 아직 안 나왔다
  const source = category === "영화" ? "KOBIS" : "KOPIS";
  const picks = base.slice(0, CANDIDATES);
  const answer = result[0]?.title;
  const key = (t: string) => t.replace(/\s+/g, "");
  return {
    id: `${category === "영화" ? "movie" : "musical"}-${iso(date)}`,
    category,
    date: iso(date),
    deadline: Date.parse(`${iso(date)}T00:00:00+09:00`),
    candidates: [
      ...picks.map((c, i) => ({
        title: c.title,
        rank: c.rank,
        reward: REWARDS[i],
        listingId: realListingId(category, source, c.title),
      })),
      { title: OTHER, reward: OTHER_REWARD },
    ],
    answer,
    winner: answer && (picks.find((c) => key(c.title) === key(answer))?.title ?? OTHER),
  };
}

// 내일 문제(지금 고를 수 있다) · 오늘 문제(마감, 결과 대기) · 지난 문제들 (최신순)
export async function loadQuestions(): Promise<Question[]> {
  const days = Array.from({ length: PAST_DAYS + 2 }, (_, i) => i - 1); // -1(내일) … PAST_DAYS
  const list = await Promise.all(
    days.flatMap((d) => (["영화", "뮤지컬"] as const).map((c) => question(c, d)))
  );
  return list.filter((q): q is Question => q !== null);
}
