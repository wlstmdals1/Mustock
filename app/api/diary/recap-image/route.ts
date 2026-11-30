import { NextResponse, type NextRequest } from "next/server";
import type { ImageResponse } from "next/og";
import { verifyIdToken } from "@/app/lib/admin-server";
import { cleanCard } from "@/app/lib/diary-recap";
import { cleanStampCard, cleanTicketCard } from "@/app/lib/diary-share";
import { renderRecap } from "@/app/lib/recap-image";
import { renderStamps, renderTicket } from "@/app/lib/share-image";
import { allowImageCall, clientIp } from "@/app/lib/rate-limit";

// 관람 일지 공유 그림: 로그인한 회원이 그림 값을 보내면 PNG 로 그려 돌려준다. 아무것도 저장하지 않는다 (보낸 값도, 그림도)
//   ?kind= 없음  연말 결산 (diary-recap.ts RecapCard)
//   ?kind=ticket  기록 한 장 티켓 (diary-share.ts TicketCard)
//   ?kind=stamps  작품별 회전문 도장판 (diary-share.ts StampCard)
const KINDS: Record<string, (raw: unknown) => Promise<ImageResponse> | null> = {
  recap: (raw) => {
    const c = cleanCard(raw);
    return c && renderRecap(c);
  },
  ticket: (raw) => {
    const c = cleanTicketCard(raw);
    return c && renderTicket(c);
  },
  stamps: (raw) => {
    const c = cleanStampCard(raw);
    return c && renderStamps(c);
  },
};

export async function POST(req: NextRequest) {
  const claims = await verifyIdToken(req);
  if (!claims?.sub) return NextResponse.json({ error: "로그인이 필요해요." }, { status: 401 });
  const kind = req.nextUrl.searchParams.get("kind") ?? "recap";
  const render = Object.hasOwn(KINDS, kind) ? KINDS[kind] : undefined; // "toString" 같은 이름이 Object 기본 함수로 가지 않게
  if (!render) return NextResponse.json({ error: "그림 종류가 올바르지 않아요." }, { status: 400 });
  if (!allowImageCall(claims.sub, clientIp(req)))
    return NextResponse.json({ error: "잠시 후 다시 만들어 주세요." }, { status: 429, headers: { "Retry-After": "60" } });
  const pending = render(await req.json().catch(() => null));
  if (!pending) return NextResponse.json({ error: "그림 값이 올바르지 않아요." }, { status: 400 });
  try {
    // 그리기 오류는 본문을 읽을 때 나서 여기서 다 받아 둔다 (실패하면 깨진 그림 대신 오류로)
    const png = await (await pending).arrayBuffer();
    return new Response(png, { headers: { "Content-Type": "image/png", "Cache-Control": "no-store" } });
  } catch (e) {
    console.warn(`[recap-image] 그리지 못함: ${e instanceof Error ? e.message : e}`);
    return NextResponse.json({ error: "그림을 만들지 못했어요." }, { status: 500 });
  }
}
