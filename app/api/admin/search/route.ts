import { NextResponse, type NextRequest } from "next/server";
import { checkAdmin } from "@/app/lib/admin-server";
import { searchShows } from "@/app/lib/live-shows";
import { searchMovies } from "@/app/lib/live-movies";

// 관리자: 직접 상장할 작품 찾기 (?q=이름&kind=show|movie). 공연은 KOPIS, 영화는 KOBIS
export async function GET(req: NextRequest) {
  const status = await checkAdmin(req);
  if (status !== 200) return NextResponse.json({ error: "관리자만 쓸 수 있어요." }, { status });
  const q = req.nextUrl.searchParams.get("q")?.slice(0, 50) ?? "";
  const kind = req.nextUrl.searchParams.get("kind");
  const hits = kind === "movie" ? await searchMovies(q) : await searchShows(q);
  return NextResponse.json({ hits });
}
