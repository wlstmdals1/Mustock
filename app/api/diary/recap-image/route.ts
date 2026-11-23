import { NextResponse, type NextRequest } from "next/server";
import { verifyIdToken } from "@/app/lib/admin-server";
import { cleanCard } from "@/app/lib/diary-recap";
import { renderRecap } from "@/app/lib/recap-image";
import { allowImageCall, clientIp } from "@/app/lib/rate-limit";

// 관람 일지 연말 결산 공유 그림: 로그인한 회원이 결산 값(diary-recap.ts 의 RecapCard)을 보내면 PNG 로 그려 돌려준다.
// 아무것도 저장하지 않는다 (보낸 값도, 그림도)
export async function POST(req: NextRequest) {
  const claims = await verifyIdToken(req);
  if (!claims?.sub) return NextResponse.json({ error: "로그인이 필요해요." }, { status: 401 });
  if (!allowImageCall(claims.sub, clientIp(req)))
    return NextResponse.json({ error: "잠시 후 다시 만들어 주세요." }, { status: 429, headers: { "Retry-After": "60" } });
  const card = cleanCard(await req.json().catch(() => null));
  if (!card) return NextResponse.json({ error: "결산 값이 올바르지 않아요." }, { status: 400 });
  try {
    const image = await renderRecap(card);
    // 그리기 오류는 본문을 읽을 때 나서 여기서 다 받아 둔다 (실패하면 깨진 그림 대신 오류로)
    const png = await image.arrayBuffer();
    return new Response(png, { headers: { "Content-Type": "image/png", "Cache-Control": "no-store" } });
  } catch (e) {
    console.warn(`[recap-image] 그리지 못함: ${e instanceof Error ? e.message : e}`);
    return NextResponse.json({ error: "그림을 만들지 못했어요." }, { status: 500 });
  }
}
