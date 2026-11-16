import { NextResponse, type NextRequest } from "next/server";
import { verifyIdToken } from "@/app/lib/admin-server";
import { allowDiaryCall, clientIp } from "@/app/lib/rate-limit";
import { diarySearchShows } from "@/app/lib/live-shows";
import { diarySearchMovies } from "@/app/lib/live-movies";

// 관람 일지: 기록할 작품 찾기 (?q=이름&kind=show|movie[&older=1]). 공연은 KOPIS, 영화는 KOBIS.
// older=1 은 공연만: 1년보다 예전(9년 전까지)에 공연한 작품 (live-shows.ts diarySearchShows)
// 로그인한 회원만, 계정·IP 마다 횟수 제한 (KOBIS 는 키 하나에 하루 3,000번이라 대량으로 부르지 못하게). 같은 검색어는 1시간 저장(api-cache.ts)
export async function GET(req: NextRequest) {
  const claims = await verifyIdToken(req);
  if (!claims?.sub) return NextResponse.json({ error: "로그인이 필요해요." }, { status: 401 });
  // 게스트 계정은 누구나 만들 수 있어 계정·IP 마다 호출 횟수를 제한한다 (KOBIS 하루 이용량 보호, rate-limit.ts)
  if (!allowDiaryCall(claims.sub, clientIp(req)))
    return NextResponse.json({ error: "잠시 후 다시 찾아 주세요." }, { status: 429, headers: { "Retry-After": "60" } });
  const q = req.nextUrl.searchParams.get("q")?.trim().slice(0, 50) ?? "";
  if (!q) return NextResponse.json({ hits: [] });
  const kind = req.nextUrl.searchParams.get("kind");
  const older = req.nextUrl.searchParams.get("older") === "1";
  const hits = kind === "movie" ? await diarySearchMovies(q) : await diarySearchShows(q, older);
  return NextResponse.json({ hits });
}
