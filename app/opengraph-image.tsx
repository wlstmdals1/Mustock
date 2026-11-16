import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { PORTAL_TITLE } from "./lib/site";

// 카카오톡·SNS 에 링크를 붙였을 때 나오는 미리보기 그림 (빌드 때 한 번 그린다)
export const alt = PORTAL_TITLE;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// 로고(기호 + 직접 그린 '뮤즈닷컴' 글자)는 어두운 바탕용 SVG 그대로 (brand/svg/musedotcom-horizontal-dark.svg 와 같은 파일).
// 문구는 한글 전체가 든 Pretendard (assets/recap, SIL OFL) — 문구를 바꿔도 글꼴을 다시 받을 필요가 없다
const LOGO_W = 705.6; // 로고 SVG 의 viewBox 너비 (높이 256)
const [bold, medium, logo] = await Promise.all([
  readFile(join(process.cwd(), "assets/recap/Pretendard-Bold.otf")),
  readFile(join(process.cwd(), "assets/recap/Pretendard-Medium.otf")),
  readFile(join(process.cwd(), "assets/og/logo-horizontal-dark.svg"), "base64"),
]);

export default function Image() {
  const logoH = 168;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#0a0a0a", color: "#ededed", padding: "72px 80px", fontFamily: "Pretendard" }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- 그림 생성용 JSX (브라우저 화면 아님) */}
        <img src={`data:image/svg+xml;base64,${logo}`} width={Math.round((LOGO_W * logoH) / 256)} height={logoH} alt="" />
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ fontSize: 56, fontWeight: 700, letterSpacing: "-0.02em" }}>영화·뮤지컬·연극을 즐기는 두 가지 방법</div>
          <div style={{ fontSize: 32, fontWeight: 500, color: "#a1a1aa" }}>모의투자 뮤즈증권 · 관람 일지 뮤즈다이어리</div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Pretendard", data: bold, weight: 700, style: "normal" },
        { name: "Pretendard", data: medium, weight: 500, style: "normal" },
      ],
    },
  );
}
