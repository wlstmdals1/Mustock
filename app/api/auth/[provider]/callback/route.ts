import { NextResponse, type NextRequest } from "next/server";
import {
  clearOAuthState,
  finishOAuth,
  isProvider,
  readOAuthState,
  setSession,
} from "@/app/lib/auth";

// 제공자가 인가 코드를 들고 돌아오는 곳
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ provider: string }> }
) {
  const { provider } = await params;
  const sp = req.nextUrl.searchParams;
  const fail = (error: string) => {
    const res = NextResponse.redirect(new URL(`/login?error=${error}`, req.url));
    clearOAuthState(res);
    return res;
  };

  if (!isProvider(provider)) return fail("provider");
  if (sp.get("error")) return fail("cancelled"); // 사용자가 동의 화면에서 취소

  const code = sp.get("code");
  const state = sp.get("state");
  const saved = readOAuthState(req);
  if (!code || !state || !saved || saved.state !== state || saved.provider !== provider)
    return fail("state");

  const user = await finishOAuth(req, provider, code, state);
  if (!user) return fail("oauth");

  const res = NextResponse.redirect(
    new URL(`/login/quick?next=${encodeURIComponent(saved.next)}`, req.url)
  );
  clearOAuthState(res);
  setSession(req, res, user);
  return res;
}
