import { NextResponse, type NextRequest } from "next/server";
import {
  demoUser,
  isConfigured,
  isProvider,
  safeNext,
  setSession,
  startOAuth,
} from "@/app/lib/auth";

// 소셜 로그인 시작: 키가 있으면 제공자 로그인 화면으로, 없으면 체험 계정으로 바로 로그인
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ provider: string }> }
) {
  const { provider } = await params;
  if (!isProvider(provider))
    return NextResponse.redirect(new URL("/login?error=provider", req.url));

  const next = safeNext(req.nextUrl.searchParams.get("next"));

  if (!isConfigured(provider)) {
    const res = NextResponse.redirect(
      new URL(`/login/quick?next=${encodeURIComponent(next)}`, req.url)
    );
    setSession(req, res, demoUser(provider));
    return res;
  }

  return startOAuth(req, provider, next);
}
