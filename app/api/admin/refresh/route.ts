import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { checkAdmin } from "@/app/lib/admin-server";
import { MANUAL_TAG } from "@/app/lib/manual-server";

// 관리자가 직접 상장·상장 폐지를 바꾼 뒤: 저장해 둔 운영자 상장 목록을 버려서 다음 작품 목록 요청부터 바로 반영한다
export async function POST(req: Request) {
  const status = await checkAdmin(req);
  if (status !== 200) return NextResponse.json({ error: "관리자만 쓸 수 있어요." }, { status });
  revalidateTag(MANUAL_TAG, { expire: 0 });
  return NextResponse.json({ ok: true });
}
