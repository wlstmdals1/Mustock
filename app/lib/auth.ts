// 서버 전용: 소셜 로그인(OAuth 2.0)과 세션 쿠키 서명/검증.
// - 카카오/네이버/구글 키가 있으면 실제 OAuth로 연동
// - 키가 없으면 해당 버튼은 '체험 계정'으로 즉시 로그인 (라이브 모드와 같은 폴백 방식)
// 세션은 DB 없이 HMAC 서명된 쿠키 하나로 유지한다.

import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

export type Provider = "kakao" | "naver" | "google";
export const PROVIDERS: Provider[] = ["kakao", "naver", "google"];

export interface SessionUser {
  id: string;
  name: string;
  provider: Provider;
  avatar?: string;
  demo?: boolean; // 체험 계정 여부
}

export const SESSION_COOKIE = "mustock_session";
const STATE_COOKIE = "mustock_oauth";
const SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30일
const STATE_MAX_AGE = 60 * 10; // 10분

const SECRET = process.env.AUTH_SECRET || "mustock-dev-secret-change-me";

type Json = Record<string, unknown>;

interface ProviderConfig {
  label: string;
  clientId?: string;
  clientSecret?: string;
  secretRequired: boolean;
  authorizeUrl: string;
  tokenUrl: string;
  profileUrl: string;
  scope?: string;
  parseProfile: (json: Json) => { id: string; name: string; avatar?: string } | null;
}

function str(v: unknown): string | undefined {
  if (typeof v === "string" && v) return v;
  if (typeof v === "number") return String(v);
  return undefined;
}

function obj(v: unknown): Json {
  return v && typeof v === "object" ? (v as Json) : {};
}

const CONFIG: Record<Provider, ProviderConfig> = {
  kakao: {
    label: "카카오",
    clientId: process.env.KAKAO_CLIENT_ID,
    clientSecret: process.env.KAKAO_CLIENT_SECRET,
    secretRequired: false,
    authorizeUrl: "https://kauth.kakao.com/oauth/authorize",
    tokenUrl: "https://kauth.kakao.com/oauth/token",
    profileUrl: "https://kapi.kakao.com/v2/user/me",
    parseProfile: (j) => {
      const id = str(j.id);
      const profile = obj(obj(j.kakao_account).profile);
      const name = str(profile.nickname) ?? str(obj(j.properties).nickname);
      if (!id) return null;
      return {
        id,
        name: name ?? "카카오 사용자",
        avatar: str(profile.profile_image_url),
      };
    },
  },
  naver: {
    label: "네이버",
    clientId: process.env.NAVER_CLIENT_ID,
    clientSecret: process.env.NAVER_CLIENT_SECRET,
    secretRequired: true,
    authorizeUrl: "https://nid.naver.com/oauth2.0/authorize",
    tokenUrl: "https://nid.naver.com/oauth2.0/token",
    profileUrl: "https://openapi.naver.com/v1/nid/me",
    parseProfile: (j) => {
      const r = obj(j.response);
      const id = str(r.id);
      if (!id) return null;
      return {
        id,
        name: str(r.nickname) ?? str(r.name) ?? "네이버 사용자",
        avatar: str(r.profile_image),
      };
    },
  },
  google: {
    label: "Google",
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    secretRequired: true,
    authorizeUrl: "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl: "https://oauth2.googleapis.com/token",
    profileUrl: "https://openidconnect.googleapis.com/v1/userinfo",
    scope: "openid profile",
    parseProfile: (j) => {
      const id = str(j.sub);
      if (!id) return null;
      return {
        id,
        name: str(j.name) ?? "Google 사용자",
        avatar: str(j.picture),
      };
    },
  },
};

export function isProvider(v: string): v is Provider {
  return (PROVIDERS as string[]).includes(v);
}

export function providerLabel(p: Provider): string {
  return CONFIG[p].label;
}

// 키가 설정되어 실제 OAuth로 동작하는지 여부
export function isConfigured(p: Provider): boolean {
  const c = CONFIG[p];
  return Boolean(c.clientId && (!c.secretRequired || c.clientSecret));
}

// 외부 URL로의 리다이렉트를 막기 위해 같은 사이트 경로만 허용
export function safeNext(v: string | null | undefined): string {
  if (!v || !v.startsWith("/") || v.startsWith("//") || v.startsWith("/\\"))
    return "/";
  return v;
}

function baseUrl(req: NextRequest): string {
  return process.env.AUTH_URL?.replace(/\/$/, "") || req.nextUrl.origin;
}

function callbackUrl(req: NextRequest, p: Provider): string {
  return `${baseUrl(req)}/api/auth/${p}/callback`;
}

// HTTPS 로 접속했을 때만 Secure 쿠키 (http LAN 주소로 테스트할 때도 로그인 유지)
function isSecure(req: NextRequest): boolean {
  return baseUrl(req).startsWith("https:");
}

// ── 세션 쿠키 ──────────────────────────────────────────

function sign(data: string): string {
  return createHmac("sha256", SECRET).update(data).digest("base64url");
}

function encodeSession(user: SessionUser): string {
  const payload = Buffer.from(
    JSON.stringify({ ...user, exp: Date.now() + SESSION_MAX_AGE * 1000 })
  ).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function decodeSession(token: string | undefined): SessionUser | null {
  if (!token) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = Buffer.from(sign(payload));
  const got = Buffer.from(sig);
  if (expected.length !== got.length || !timingSafeEqual(expected, got))
    return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (typeof data.exp !== "number" || data.exp < Date.now()) return null;
    return {
      id: data.id,
      name: data.name,
      provider: data.provider,
      avatar: data.avatar,
      demo: data.demo,
    };
  } catch {
    return null;
  }
}

export function setSession(
  req: NextRequest,
  res: NextResponse,
  user: SessionUser
) {
  res.cookies.set(SESSION_COOKIE, encodeSession(user), {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecure(req),
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

export function clearSession(res: NextResponse) {
  res.cookies.delete(SESSION_COOKIE);
}

export function demoUser(p: Provider): SessionUser {
  return {
    id: `demo-${p}`,
    name: `${CONFIG[p].label} 체험 사용자`,
    provider: p,
    demo: true,
  };
}

// ── OAuth 흐름 ─────────────────────────────────────────

interface OAuthState {
  state: string;
  provider: Provider;
  next: string;
}

// 1단계: 제공자 로그인 화면으로 보내고, CSRF 방지용 state 를 쿠키에 저장
export function startOAuth(
  req: NextRequest,
  p: Provider,
  next: string
): NextResponse {
  const c = CONFIG[p];
  const state = randomBytes(16).toString("base64url");
  const url = new URL(c.authorizeUrl);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", c.clientId!);
  url.searchParams.set("redirect_uri", callbackUrl(req, p));
  url.searchParams.set("state", state);
  if (c.scope) url.searchParams.set("scope", c.scope);

  const res = NextResponse.redirect(url);
  const value: OAuthState = { state, provider: p, next };
  res.cookies.set(
    STATE_COOKIE,
    Buffer.from(JSON.stringify(value)).toString("base64url"),
    {
      httpOnly: true,
      sameSite: "lax",
      secure: isSecure(req),
      path: "/",
      maxAge: STATE_MAX_AGE,
    }
  );
  return res;
}

export function readOAuthState(req: NextRequest): OAuthState | null {
  const raw = req.cookies.get(STATE_COOKIE)?.value;
  if (!raw) return null;
  try {
    return JSON.parse(Buffer.from(raw, "base64url").toString()) as OAuthState;
  } catch {
    return null;
  }
}

export function clearOAuthState(res: NextResponse) {
  res.cookies.delete(STATE_COOKIE);
}

// 2단계: 인가 코드 → 액세스 토큰 → 프로필
export async function finishOAuth(
  req: NextRequest,
  p: Provider,
  code: string,
  state: string
): Promise<SessionUser | null> {
  const c = CONFIG[p];
  try {
    const body = new URLSearchParams({
      grant_type: "authorization_code",
      client_id: c.clientId!,
      redirect_uri: callbackUrl(req, p),
      code,
      state,
    });
    if (c.clientSecret) body.set("client_secret", c.clientSecret);

    const tokenRes = await fetch(c.tokenUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      cache: "no-store",
    });
    if (!tokenRes.ok) return null;
    const token = str(((await tokenRes.json()) as Json).access_token);
    if (!token) return null;

    const profileRes = await fetch(c.profileUrl, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!profileRes.ok) return null;
    const profile = c.parseProfile((await profileRes.json()) as Json);
    if (!profile) return null;

    return {
      id: `${p}-${profile.id}`,
      name: profile.name,
      provider: p,
      avatar: profile.avatar,
    };
  } catch {
    return null;
  }
}
