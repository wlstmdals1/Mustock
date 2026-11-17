import { NextResponse, type NextRequest } from "next/server";
import { verifyIdToken } from "@/app/lib/admin-server";
import { cleanBrag } from "@/app/lib/brag-card";
import { renderBrag } from "@/app/lib/brag-image";

// 뮤즈증권 내 계좌 자랑 그림: 로그인한 회원이 그림 값(brag-card.ts 의 BragCard)을 보내면 PNG 로 그려 돌려준다.
// 아무것도 저장하지 않는다 (보낸 값도, 그림도) — 연말 결산 그림(app/api/diary/recap-image)과 같은 방식
export async function POST(req: NextRequest) {
  if (!(await verifyIdToken(req))) return NextResponse.json({ error: "로그인이 필요해요." }, { status: 401 });
  const card = cleanBrag(await req.json().catch(() => null));
  if (!card) return NextResponse.json({ error: "그림 값이 올바르지 않아요." }, { status: 400 });
  try {
    const png = await (await renderBrag(card)).arrayBuffer();
    return new Response(png, { headers: { "Content-Type": "image/png", "Cache-Control": "no-store" } });
  } catch (e) {
    console.warn(`[brag-image] 그리지 못함: ${e instanceof Error ? e.message : e}`);
    return NextResponse.json({ error: "그림을 만들지 못했어요." }, { status: 500 });
  }
}
