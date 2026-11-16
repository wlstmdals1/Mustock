import type { Metadata } from "next";
import { AdminView } from "./AdminView";

export const metadata: Metadata = {
  title: "관리자 | 뮤즈닷컴",
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return (
    <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-8 sm:px-8">
      <AdminView />
    </main>
  );
}
