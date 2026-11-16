// 서버 전용: API 요청을 보낸 회원 확인.
// 화면이 보낸 Firebase 로그인 토큰(Authorization: Bearer …)의 서명을 Google 공개키로 확인하고,
// 이 프로젝트에서 발급된, 만료되지 않은 토큰인지 본다 (verifyIdToken — 관람 일지 작품 검색).
// 관리자 API 는 거기에 Google 이 인증한 관리자 메일(NEXT_PUBLIC_ADMIN_EMAILS)인지까지 본다 (checkAdmin).

import { isAdminEmail } from "./admin-emails";

const JWKS = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";

const decode = (part: string) => JSON.parse(Buffer.from(part, "base64url").toString("utf8"));

interface Claims {
  aud?: string;
  iss?: string;
  exp?: number;
  iat?: number;
  auth_time?: number;
  sub?: string; // uid
  email?: string;
  email_verified?: boolean;
}

// 로그인한 회원(게스트 포함)의 토큰이면 그 내용, 아니면 null
export async function verifyIdToken(req: Request): Promise<Claims | null> {
  const token = req.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  const [h, p, s] = token?.split(".") ?? [];
  if (!h || !p || !s) return null;
  try {
    const header = decode(h) as { alg?: string; kid?: string };
    const claims = decode(p) as Claims;
    if (header.alg !== "RS256") return null;
    const { keys } = (await (await fetch(JWKS, { next: { revalidate: 3600 } })).json()) as { keys: (JsonWebKey & { kid: string })[] };
    const jwk = keys.find((k) => k.kid === header.kid);
    if (!jwk) return null;
    const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    const valid = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, Buffer.from(s, "base64url"), new TextEncoder().encode(`${h}.${p}`));
    const project = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
    const now = Date.now() / 1000;
    // Firebase 가 정한 확인 항목: 대상·발급처·만료, 계정(sub)이 있고, 발급·로그인 시각이 미래가 아님 (시계 차이 5분까지)
    if (
      !valid ||
      claims.aud !== project ||
      claims.iss !== `https://securetoken.google.com/${project}` ||
      (claims.exp ?? 0) < now ||
      typeof claims.sub !== "string" ||
      !claims.sub ||
      claims.sub.length > 128 ||
      (claims.iat ?? Infinity) > now + 300 ||
      (claims.auth_time ?? Infinity) > now + 300
    )
      return null;
    return claims;
  } catch {
    return null;
  }
}

// 401 = 토큰이 없거나 올바르지 않음, 403 = 로그인은 했지만 관리자가 아님
export async function checkAdmin(req: Request): Promise<200 | 401 | 403> {
  const claims = await verifyIdToken(req);
  if (!claims) return 401;
  return claims.email_verified && isAdminEmail(claims.email) ? 200 : 403;
}
