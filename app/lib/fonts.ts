import { DM_Serif_Display } from "next/font/google";

// 뮤즈다이어리 티켓의 숫자(회차·날짜)만 쓰는 세리프 글꼴. 글자는 그대로 Pretendard.
// 미리 받지 않는다(preload: false): 티켓이 있는 화면에서만 받는다. 쓰는 곳은 font-[family-name:var(--font-ticket)]
export const ticketFont = DM_Serif_Display({ weight: "400", subsets: ["latin"], preload: false, variable: "--font-ticket", display: "swap" });
