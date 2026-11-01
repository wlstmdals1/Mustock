import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { SITE_TITLE } from "./lib/site";

// 카카오톡·SNS 에 링크를 붙였을 때 나오는 미리보기 그림 (빌드 때 한 번 그린다)
export const alt = SITE_TITLE;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// 기본 글꼴에는 한글이 없어 Noto Sans KR 에서 아래 글자만 잘라 둔 파일을 쓴다.
// shortcut: 그림 속 문구를 바꾸면 그 글자가 파일에 없어 네모로 나온다 — 문구를 바꿀 때 assets/og 글꼴도 그 글자로 다시 받는다
const [bold, medium, icon] = await Promise.all([
  readFile(join(process.cwd(), "assets/og/noto-sans-kr-900.ttf")), // 뮤즈증권
  readFile(join(process.cwd(), "assets/og/noto-sans-kr-500.ttf")), // 무대 위의 주식시장 / 뮤지컬·영화·연극 흥행에 투자하는 모의투자
  readFile(join(process.cwd(), "app/icon.png"), "base64"),
]);

// 오른쪽 장식용 캔들 (차트와 같은 상승 빨강·하락 파랑): [몸통 아래, 몸통 위] (0~1, 아래가 0)
const CANDLES: [number, number][] = [
  [0.1, 0.24], [0.2, 0.3], [0.26, 0.18], [0.2, 0.42], [0.38, 0.55], [0.5, 0.44], [0.46, 0.7], [0.66, 0.9],
];

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#0a0a0a", color: "#ededed", padding: "72px 80px", fontFamily: "NotoSansKR" }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 32 }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- 그림 생성용 JSX (브라우저 화면 아님) */}
            <img src={`data:image/png;base64,${icon}`} width={136} height={136} style={{ borderRadius: 32 }} alt="" />
            <div style={{ fontSize: 104, fontWeight: 900, letterSpacing: "-0.03em" }}>뮤즈증권</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ fontSize: 56, fontWeight: 500, letterSpacing: "-0.02em" }}>무대 위의 주식시장</div>
            <div style={{ fontSize: 32, fontWeight: 500, color: "#a1a1aa" }}>뮤지컬·영화·연극 흥행에 투자하는 모의투자</div>
          </div>
        </div>
        <div style={{ position: "relative", width: 300, height: "100%", display: "flex" }}>
          {CANDLES.map(([a, b], i) => {
            const lo = Math.min(a, b), hi = Math.max(a, b);
            const color = b >= a ? "#ef4444" : "#3b82f6";
            return (
              <div key={i} style={{ position: "absolute", left: i * 38, bottom: `${(lo - 0.05) * 100}%`, height: `${(hi - lo + 0.1) * 100}%`, width: 22, display: "flex", justifyContent: "center" }}>
                <div style={{ position: "absolute", width: 4, height: "100%", background: color, borderRadius: 2 }} />
                <div style={{ position: "absolute", top: "18%", bottom: "18%", width: 22, background: color, borderRadius: 4 }} />
              </div>
            );
          })}
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "NotoSansKR", data: bold, weight: 900, style: "normal" },
        { name: "NotoSansKR", data: medium, weight: 500, style: "normal" },
      ],
    },
  );
}
