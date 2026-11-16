import { NextResponse, type NextRequest } from "next/server";
import { verifyIdToken } from "@/app/lib/admin-server";
import { diarySearchShows } from "@/app/lib/live-shows";
import { diarySearchMovies } from "@/app/lib/live-movies";

// 관람 일지: 기록할 작품 찾기 (?q=이름&kind=show|movie). 공연은 KOPIS, 영화는 KOBIS
// 로그인한 회원만 (KOBIS 는 키 하나에 하루 3,000번이라 아무나 부르지 못하게). 같은 검색어는 1시간 저장(api-cache.ts)
export async function GET(req: NextRequest) {
  if (!(await verifyIdToken(req))) return NextResponse.json({ error: "로그인이 필요해요." }, { status: 401 });
  const q = req.nextUrl.searchParams.get("q")?.trim().slice(0, 50) ?? "";
  if (!q) return NextResponse.json({ hits: [] });
  const kind = req.nextUrl.searchParams.get("kind");
  const hits = kind === "movie" ? await diarySearchMovies(q) : await diarySearchShows(q);
  return NextResponse.json({ hits });
}
