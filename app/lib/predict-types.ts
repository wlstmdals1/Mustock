// 흥행 예측: 서버(predict-server.ts)와 화면(predict.ts)이 같이 쓰는 모양

export type PredictCategory = "영화" | "뮤지컬";

export const OTHER = "그 밖의 작품"; // 후보 밖 작품이 1위

export interface Candidate {
  title: string; // OTHER = 후보 밖 작품
  rank?: number; // D-2일 순위
  reward: number;
  listingId?: string; // 같은 작품 종목 (있으면 포스터·링크)
}

export interface Question {
  id: string; // "movie-2026-10-30"
  category: PredictCategory;
  date: string; // 맞힐 날 "2026-10-30"
  deadline: number; // 마감 (그날 0시, ms)
  candidates: Candidate[];
  answer?: string; // 그날 실제 1위 — 집계가 나오면
  winner?: string; // 맞힌 선택지: 1위가 후보에 있으면 그 제목, 없으면 OTHER
}
