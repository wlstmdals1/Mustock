import type { Metadata } from "next";
import { safeNext } from "@/app/lib/safe-next";
import { LoginView } from "./LoginView";

// 간편 인증을 5회 틀려 다시 로그인하러 온 경우 등 (?error=)
const ERRORS: Record<string, string> = {
  locked: "비밀번호를 5회 틀려 간편 인증이 초기화됐어요. 다시 로그인해 주세요.",
};

export const metadata: Metadata = { title: "로그인 · 뮤즈증권" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = safeNext(typeof sp.next === "string" ? sp.next : null);
  const error = typeof sp.error === "string" ? ERRORS[sp.error] : undefined;

  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <LoginView next={next} initialError={error} />
    </main>
  );
}
