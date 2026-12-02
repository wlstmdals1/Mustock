import { DM_Serif_Display, Gowun_Batang, Nanum_Pen_Script } from "next/font/google";

// 뮤즈다이어리 티켓의 숫자(회차·날짜)만 쓰는 세리프 글꼴. 글자는 그대로 Pretendard.
// 미리 받지 않는다(preload: false): 티켓이 있는 화면에서만 받는다. 쓰는 곳은 font-[family-name:var(--font-ticket)]
export const ticketFont = DM_Serif_Display({ weight: "400", subsets: ["latin"], preload: false, variable: "--font-ticket", display: "swap" });

// 뮤즈다이어리 손글씨(나눔손글씨 펜: 기록 장의 메모 · 제목 꾸미기 '손글씨')와 명조(고운바탕: 제목 꾸미기 '명조').
// 미리 받지 않는다: 한글은 글자 묶음마다 파일이 나뉘어 있어(unicode-range) 그 글꼴을 쓰는 화면에서 쓴 글자 묶음만 받는다
export const handFont = Nanum_Pen_Script({ weight: "400", subsets: ["latin"], preload: false, variable: "--font-hand", display: "swap" });
export const batangFont = Gowun_Batang({ weight: ["400", "700"], subsets: ["latin"], preload: false, variable: "--font-batang", display: "swap" });
