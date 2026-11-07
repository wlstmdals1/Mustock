import type { Metadata } from "next";
import { safeNext } from "@/app/lib/safe-next";
import { QuickSetup } from "./QuickSetup";

// Google 로그인 직후: 간편 비밀번호가 없으면 등록을 권하고, 있으면 바로 원래 화면으로
export const metadata: Metadata = { title: "간편 인증 · 뮤즈증권" };

export default async function QuickPage({ searchParams }: PageProps<"/login/quick">) {
  const sp = await searchParams;
  const next = safeNext(typeof sp.next === "string" ? sp.next : null);
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <QuickSetup next={next} />
      </div>
    </main>
  );
}
