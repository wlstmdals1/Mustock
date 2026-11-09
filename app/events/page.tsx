import type { Metadata } from "next";
import { EventsView } from "./EventsView";

export const metadata: Metadata = {
  title: "이벤트 | 뮤즈증권",
  description: "출석 체크 · 내일 박스오피스 1위 맞히기 · 업적 배지",
  alternates: { canonical: "/events" },
};

export default function EventsPage() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
      <EventsView />
    </main>
  );
}
