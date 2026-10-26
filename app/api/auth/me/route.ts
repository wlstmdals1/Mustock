import { NextResponse, type NextRequest } from "next/server";
import { decodeSession, SESSION_COOKIE } from "@/app/lib/auth";

// 현재 로그인한 사용자 (없으면 null)
export async function GET(req: NextRequest) {
  const user = decodeSession(req.cookies.get(SESSION_COOKIE)?.value);
  return NextResponse.json(
    { user },
    { headers: { "Cache-Control": "no-store" } }
  );
}
