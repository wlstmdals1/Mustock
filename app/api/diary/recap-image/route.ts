import { NextResponse, type NextRequest } from "next/server";
import type { ImageResponse } from "next/og";
import { verifyIdToken } from "@/app/lib/admin-server";
import { cleanCard } from "@/app/lib/diary-recap";
import { cleanStampCard, cleanTicketCard, unsafeShareText } from "@/app/lib/diary-share";
import { renderRecap } from "@/app/lib/recap-image";
import { renderStamps, renderTicket } from "@/app/lib/share-image";
import { allowImageCall, clientIp } from "@/app/lib/rate-limit";

// 관람 일지 공유 그림: 로그인한 회원이 그림 값을 보내면 PNG 로 그려 돌려준다. 아무것도 저장하지 않는다 (보낸 값도, 그림도)
//   ?kind= 없음  연말 결산 (diary-recap.ts RecapCard)
//   ?kind=ticket  기록 한 장 티켓 (diary-share.ts TicketCard)
//   ?kind=stamps  작품별 회전문 도장판 (diary-share.ts StampCard)
// 그림 값은 다듬은 뒤(clean) 글자에 금지어·링크가 없을 때만 그린다 (그림은 밖으로 퍼지고 우리 주소가 찍혀 있다)
type Kind<T> = { clean: (raw: unknown) => T | null; render: (card: T) => Promise<ImageResponse> };
const kind = <T,>(k: Kind<T>) => k as Kind<unknown>;
const KINDS: Record<string, Kind<unknown>> = {
  recap: kind({ clean: cleanCard, render: renderRecap }),
  ticket: kind({ clean: cleanTicketCard, render: renderTicket }),
  stamps: kind({ clean: cleanStampCard, render: renderStamps }),
};

export async function POST(req: NextRequest) {
  const claims = await verifyIdToken(req);
  if (!claims?.sub) return NextResponse.json({ error: "로그인이 필요해요." }, { status: 401 });
  const kindName = req.nextUrl.searchParams.get("kind") ?? "recap";
  const k = Object.hasOwn(KINDS, kindName) ? KINDS[kindName] : undefined; // "toString" 같은 이름이 Object 기본 함수로 가지 않게
  if (!k) return NextResponse.json({ error: "그림 종류가 올바르지 않아요." }, { status: 400 });
  if (!allowImageCall(claims.sub, clientIp(req)))
    return NextResponse.json({ error: "잠시 후 다시 만들어 주세요." }, { status: 429, headers: { "Retry-After": "60" } });
  const card = k.clean(await req.json().catch(() => null));
  if (!card) return NextResponse.json({ error: "그림 값이 올바르지 않아요." }, { status: 400 });
  if (unsafeShareText(card)) return NextResponse.json({ error: "그림에 넣을 수 없는 말이나 링크가 있어요." }, { status: 422 });
  const pending = k.render(card);
  try {
    // 그리기 오류는 본문을 읽을 때 나서 여기서 다 받아 둔다 (실패하면 깨진 그림 대신 오류로)
    const png = await (await pending).arrayBuffer();
    return new Response(png, { headers: { "Content-Type": "image/png", "Cache-Control": "no-store" } });
  } catch (e) {
    console.warn(`[recap-image] 그리지 못함: ${e instanceof Error ? e.message : e}`);
    return NextResponse.json({ error: "그림을 만들지 못했어요." }, { status: 500 });
  }
}
