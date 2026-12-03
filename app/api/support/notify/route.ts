import { NextResponse } from "next/server";
import { verifyIdToken } from "@/app/lib/admin-server";
import { isAdminEmail } from "@/app/lib/admin-emails";

// 고객 글이 고객센터에 올라오면 관리자 Gmail 로 알린다 — 관리자 Google 계정에 배포한 Apps Script 웹 앱(scripts/support-mail.gs)을 부르고,
// 그 스크립트가 관리자 Gmail 에서 자기 자신에게 메일을 보낸다 (API 키·가입 없음).
// 화면이 글을 저장한 뒤 글 id 만 보내고, 내용은 서버가 그 회원의 로그인 토큰으로 Firestore 에서 직접 읽는다
// (규칙상 쓴 사람만 읽을 수 있어서 남의 글·없는 글로는 못 보내고, 글은 1분에 한 번이라 메일도 그 이상 못 보낸다).
// SUPPORT_MAIL_URL(웹 앱 주소 — 비밀처럼 다룬다)이 없으면 아무것도 하지 않는다.

const KIND = { bug: "버그 제보", question: "문의", listing: "작품 상장 건의" } as const;
const FRESH_MS = 10 * 60_000; // 10분 넘은 글은 다시 알리지 않는다
// shortcut: 서버 인스턴스마다 따로 기억해서 같은 글을 여러 번 부르면 드물게 두 번 갈 수 있음, 문제가 되면 Firestore 에 보낸 표시를 남긴다
const sent = new Set<string>();

export async function POST(req: Request) {
  const hook = process.env.SUPPORT_MAIL_URL;
  if (!hook) return NextResponse.json({ sent: false });
  const claims = await verifyIdToken(req);
  if (!claims) return NextResponse.json({ error: "로그인이 필요해요." }, { status: 401 });
  if (isAdminEmail(claims.email)) return NextResponse.json({ sent: false }); // 관리자가 직접 쓴 글은 알리지 않는다
  const { id } = (await req.json().catch(() => ({}))) as { id?: unknown };
  if (typeof id !== "string" || !/^[A-Za-z0-9]{1,40}$/.test(id)) return NextResponse.json({ error: "잘못된 요청" }, { status: 400 });
  if (sent.has(id)) return NextResponse.json({ sent: true });

  const project = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const res = await fetch(`https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents/support/${id}`, {
    headers: { Authorization: req.headers.get("authorization")! },
    cache: "no-store",
  });
  if (!res.ok) return NextResponse.json({ error: "글을 찾지 못했어요." }, { status: 404 });
  const fields = ((await res.json()) as { fields?: Record<string, { stringValue?: string; timestampValue?: string }> }).fields ?? {};
  const str = (k: string) => fields[k]?.stringValue ?? "";
  const at = Date.parse(fields.createdAt?.timestampValue ?? "");
  if (str("uid") !== claims.sub || !(Date.now() - at < FRESH_MS)) return NextResponse.json({ sent: false });
  sent.add(id);

  const kind = KIND[str("kind") as keyof typeof KIND] ?? "문의";
  const title = str("title").replace(/[\r\n]+/g, " ");
  const text = [
    `${str("author") || "회원"} 님이 고객센터에 ${kind}를 남겼어요.`,
    str("category") ? `분야: ${str("category")}` : null,
    str("where") ? `위치: ${str("where")}` : null,
    "",
    `제목: ${title}`,
    "",
    str("body") || "(내용 없음)",
    "",
    str("ua") ? `브라우저: ${str("ua")}` : null,
    `답변하기: ${process.env.SITE_URL ?? "https://www.mustock.kr"}/admin?tab=support`,
  ]
    .filter((l) => l !== null)
    .join("\n");

  // 받는 사람은 스크립트가 정한다 (스크립트 주인 = 관리자) — 주소가 새도 남에게 메일을 보내는 데 쓸 수 없게
  const mail = await fetch(hook, {
    method: "POST",
    headers: { "Content-Type": "text/plain" },
    body: JSON.stringify({
      subject: `[뮤즈닷컴] 고객센터에 새 ${kind}가 올라왔어요: ${title}`.slice(0, 150),
      text,
    }),
  });
  if (!mail.ok) {
    sent.delete(id); // 실패하면 다음 요청에서 다시
    console.error("support mail failed", mail.status);
    return NextResponse.json({ sent: false }, { status: 502 });
  }
  return NextResponse.json({ sent: true });
}
