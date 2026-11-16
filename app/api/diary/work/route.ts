import { NextResponse, type NextRequest } from "next/server";
import { verifyIdToken } from "@/app/lib/admin-server";
import { allowDiaryCall, clientIp } from "@/app/lib/rate-limit";
import { diaryShow } from "@/app/lib/live-shows";
import { diaryMovie } from "@/app/lib/live-movies";

// 관람 일지: 고른 작품의 출연진 전체·포스터·공연장 (?code=작품 코드&kind=show|movie). 작품 정보는 하루 저장(api-cache.ts)
export async function GET(req: NextRequest) {
  const claims = await verifyIdToken(req);
  if (!claims?.sub) return NextResponse.json({ error: "로그인이 필요해요." }, { status: 401 });
  // 게스트 계정은 누구나 만들 수 있어 계정·IP 마다 호출 횟수를 제한한다 (KOBIS 하루 이용량 보호, rate-limit.ts)
  if (!allowDiaryCall(claims.sub, clientIp(req)))
    return NextResponse.json({ error: "잠시 후 다시 찾아 주세요." }, { status: 429, headers: { "Retry-After": "60" } });
  const code = req.nextUrl.searchParams.get("code") ?? "";
  const kind = req.nextUrl.searchParams.get("kind");
  const work =
    kind === "movie"
      ? await diaryMovie(code).then((m) => m && { ...m, category: "영화" as const })
      : await diaryShow(code);
  if (!work) return NextResponse.json({ error: "작품 정보를 받지 못했어요." }, { status: 404 });
  return NextResponse.json({ work });
}
