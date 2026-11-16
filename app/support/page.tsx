import type { Metadata } from "next";
import type { TicketKind } from "@/app/lib/support";
import { SupportView } from "./SupportView";

export const metadata: Metadata = {
  title: "고객센터 | 뮤즈닷컴",
  description: "뮤즈닷컴(뮤즈증권·뮤즈다이어리) 버그 제보 · 문의하기 · 작품 상장 건의",
  alternates: { canonical: "/support" },
};

const KINDS: TicketKind[] = ["bug", "question", "listing"];

// ?kind=bug|question|listing 이면 그 양식을 열어 둔다 (다른 화면에서 바로 연결할 때)
export default async function SupportPage({ searchParams }: PageProps<"/support">) {
  const { kind } = await searchParams;
  const initial = KINDS.find((k) => k === kind) ?? "question";
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
      <SupportView key={initial} initialKind={initial} />
    </main>
  );
}
