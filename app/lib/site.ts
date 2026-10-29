// 서버 전용: 사이트 대표 주소 (사이트맵·RSS·robots 의 절대 URL 에 쓴다)
// SITE_URL 환경변수가 있으면 그 값을, 없으면 지금 요청이 들어온 주소를 쓴다.

import { headers } from "next/headers";

export const SITE_NAME = "뮤즈증권";
// 예전 이름 (검색엔진이 같은 사이트로 알아보도록 구조화 데이터에 다른 이름으로 싣는다)
export const SITE_ALT_NAMES = ["MUSTOCK"];
// 검색엔진에 알려 주는 대표 주소 (mustock.kr 은 www 로 넘어간다)
export const SITE_HOME = (process.env.SITE_URL || "https://www.mustock.kr").replace(/\/$/, "") + "/";
// 검색 결과·링크 미리보기에 나오는 제목과 설명
export const SITE_TITLE = "뮤즈증권 : 무대 위의 주식시장";
export const SITE_DESCRIPTION =
  "뮤지컬, 영화, 연극에 투자하는 모의 주식시장. 흥행을 읽는 안목으로 수익을 올려보세요.";

// 프록시를 여러 번 거치면 "a.com, b.com" 처럼 값이 쌓이므로 맨 앞(원래 요청)만 쓴다
function firstValue(v: string | null): string | null {
  return v?.split(",")[0]?.trim() || null;
}

export async function siteUrl(): Promise<string> {
  const fixed = (process.env.SITE_URL || process.env.AUTH_URL)?.replace(/\/$/, "");
  if (fixed) return fixed;
  const h = await headers();
  const host = firstValue(h.get("x-forwarded-host")) ?? firstValue(h.get("host")) ?? "localhost:3000";
  const proto =
    firstValue(h.get("x-forwarded-proto")) ?? (/^(localhost|127\.)/.test(host) ? "http" : "https");
  return `${proto}://${host}`;
}
