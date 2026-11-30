import type { Metadata } from "next";
import { TicketBook } from "./TicketBook";

export const metadata: Metadata = {
  title: "티켓북 | 뮤즈다이어리",
  description: "모은 관람 티켓을 앨범처럼 한 장씩 넘겨 봐요.",
  alternates: { canonical: "/diary/book" },
  robots: { index: false }, // 내 기록 화면 (로그인 전에는 다이어리 소개만 보인다)
};

export default function TicketBookPage() {
  return <TicketBook />;
}
