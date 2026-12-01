// 서버 전용: 사이트 대표 주소 (사이트맵·RSS·robots 의 절대 URL 에 쓴다)
// SITE_URL 환경변수가 있으면 그 값을, 운영 배포면 SITE_HOME 을, 그 밖(미리보기·로컬)에는 지금 요청이 들어온 주소를 쓴다.

import { headers } from "next/headers";

export const SITE_NAME = "뮤즈증권";
// 예전 이름 (검색엔진이 같은 사이트로 알아보도록 구조화 데이터에 다른 이름으로 싣는다)
export const SITE_ALT_NAMES = ["MUSTOCK", "mustock.kr"];
// 검색엔진에 알려 주는 대표 주소 (mustock.kr 은 www 로 넘어간다)
export const SITE_HOME = (process.env.SITE_URL || "https://www.mustock.kr").replace(/\/$/, "") + "/";
// 검색 결과·링크 미리보기에 나오는 제목과 설명
export const SITE_TITLE = "뮤즈증권 | 영화·뮤지컬·연극 모의투자";
export const SITE_DESCRIPTION =
  "박스오피스·예매 순위로 흥행을 예측하는 무료 모의투자 게임. 가상 1,000만 원으로 영화·뮤지컬·연극에 투자하고 좋아하는 작품에 응원 화환을 보내 보세요.";

// 사이트 첫 화면 '/' : 뮤즈닷컴 — 그 안에 뮤즈증권(/stock, 모의투자)과 뮤즈다이어리(/diary, 관람 일지)
export const PORTAL_NAME = "뮤즈닷컴";
// 검색 결과 제목은 30자 안쪽으로 (길면 구글이 잘라 '…' 로 끝난다)
export const PORTAL_TITLE = "뮤즈닷컴 – 영화·뮤지컬·연극 모의투자와 관람 일지";
// 중심 메시지 한 문장으로 시작 (첫 화면 부제와 같은 말)
export const PORTAL_DESCRIPTION =
  "본 작품은 기록하고, 좋아하는 작품은 응원하세요. 회차·캐스트·좌석까지 남기는 관극·영화 관람 일지 뮤즈다이어리와, 박스오피스·예매 순위로 흥행을 응원하는 무료 모의투자 뮤즈증권.";

// 프록시를 여러 번 거치면 "a.com, b.com" 처럼 값이 쌓이므로 맨 앞(원래 요청)만 쓴다
function firstValue(v: string | null): string | null {
  return v?.split(",")[0]?.trim() || null;
}

export async function siteUrl(): Promise<string> {
  const fixed = (process.env.SITE_URL || process.env.AUTH_URL)?.replace(/\/$/, "");
  if (fixed) return fixed;
  // 운영에서는 요청 헤더(X-Forwarded-Host)를 믿지 않는다: 남이 바꾼 주소가 캐시된 RSS·사이트맵에 실릴 수 있다
  if (process.env.VERCEL_ENV === "production") return SITE_HOME.replace(/\/$/, "");
  const h = await headers();
  const host = firstValue(h.get("x-forwarded-host")) ?? firstValue(h.get("host")) ?? "localhost:3000";
  const proto =
    firstValue(h.get("x-forwarded-proto")) ?? (/^(localhost|127\.)/.test(host) ? "http" : "https");
  return `${proto}://${host}`;
}
