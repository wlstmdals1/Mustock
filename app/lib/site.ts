// 서버 전용: 사이트 대표 주소 (사이트맵·RSS·robots 의 절대 URL 에 쓴다)
// SITE_URL 환경변수가 있으면 그 값을, 없으면 지금 요청이 들어온 주소를 쓴다.

import { headers } from "next/headers";

export const SITE_NAME = "MUSTOCK";
export const SITE_DESCRIPTION = "뮤지컬·연극·영화를 주식처럼 거래하는 가상 모의투자 플랫폼";

export async function siteUrl(): Promise<string> {
  const fixed = (process.env.SITE_URL || process.env.AUTH_URL)?.replace(/\/$/, "");
  if (fixed) return fixed;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (/^(localhost|127\.)/.test(host) ? "http" : "https");
  return `${proto}://${host}`;
}
