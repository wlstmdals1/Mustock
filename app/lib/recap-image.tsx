import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { monthsLabel, type RecapCard } from "./diary-recap";
import { DIARY_CATEGORY_COLOR } from "./diary-stats";
import { groupDigits } from "./format";

// 서버 전용: 관람 일지 연말 결산 공유 그림 (인스타그램 스토리 비율 1080×1920 PNG). API 는 app/api/diary/recap-image
// 제목·배우 이름은 어떤 글자든 나올 수 있어 한글 전체가 든 Pretendard 를 쓴다 (assets/recap, SIL OFL — OFL.txt)
// 경로는 글자 그대로 둔다 (배포 때 Vercel 이 이 파일들을 함수에 같이 담도록 — 변수로 만들면 빠질 수 있다)
// 티켓 숫자(회차·날짜)는 앱의 티켓과 같은 DM Serif Display (assets/recap, SIL OFL — DMSerifDisplay-OFL.txt)
const [medium, bold, black, serif] = await Promise.all([
  readFile(join(process.cwd(), "assets/recap/Pretendard-Medium.otf")),
  readFile(join(process.cwd(), "assets/recap/Pretendard-Bold.otf")),
  readFile(join(process.cwd(), "assets/recap/Pretendard-Black.otf")),
  readFile(join(process.cwd(), "assets/recap/DMSerifDisplay-Regular.ttf")),
]);

// 자랑 그림(brag-image.tsx)도 같은 글꼴을 쓴다
export const FONTS = [
  { name: "Pretendard", data: medium, weight: 500 as const, style: "normal" as const },
  { name: "Pretendard", data: bold, weight: 700 as const, style: "normal" as const },
  { name: "Pretendard", data: black, weight: 900 as const, style: "normal" as const },
  { name: "DM Serif Display", data: serif, weight: 400 as const, style: "normal" as const },
];

const W = 1080;
const H = 1920;
const ACCENT = "#e0b75a"; // 다이어리 금빛 (DESIGN.md: 금빛은 다이어리의 것)
const MUTED = "#a1a1aa";

// 포스터는 서버가 받아 그림 안에 넣는다 (못 받은 포스터는 빼고 그린다). TMDB 는 작은 그림 대신 한 단계 큰 그림
// 받은 포스터는 하루 저장한다. 물음표 뒤(검색어)는 떼고 받는다: 포스터 주소엔 필요 없고, 값만 바꿔 저장분을 끝없이 늘리지 못하게
export async function posterData(url: string): Promise<string | null> {
  try {
    const clean = url.split(/[?#]/)[0].replace("image.tmdb.org/t/p/w185/", "image.tmdb.org/t/p/w342/");
    // 리다이렉트는 따라가지 않는다: 허락한 두 곳(POSTER_URL)이 다른 주소로 넘기면 그 주소로 받으러 가게 된다. 주소는 이미 최종 꼴로 정리돼 있다
    const res = await fetch(clean, { signal: AbortSignal.timeout(4000), redirect: "error", next: { revalidate: 86_400 } });
    const type = res.headers.get("content-type")?.split(";")[0] ?? "";
    if (!res.ok || !/^image\/(jpeg|png|gif)$/.test(type)) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 3_000_000) return null;
    // KOPIS 포스터는 GIF 인데 그림 도구(next/og)가 GIF 를 그리지 못해 빈 칸이 된다 → 첫 장면을 PNG 로 바꿔 넣는다
    if (type === "image/gif") return `data:image/png;base64,${(await sharp(buf).png().toBuffer()).toString("base64")}`;
    return `data:${type};base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}

const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

// 그림을 그린다 (다듬은 값을 받는다 — diary-recap.ts 의 cleanCard)
export async function renderRecap(card: RecapCard): Promise<ImageResponse> {
  const posters = (await Promise.all(card.posters.map(posterData))).filter((p): p is string => Boolean(p));
  return new ImageResponse(<Card card={card} posters={posters} />, {
    width: W,
    height: H,
    fonts: FONTS,
    headers: { "Cache-Control": "no-store" },
  });
}

function Card({ card, posters }: { card: RecapCard; posters: string[] }) {
  const rows = [
    card.topWork && { label: "가장 많이 본 작품", value: cut(card.topWork.title, 16), count: card.topWork.count },
    card.topActor && { label: "가장 많이 만난 배우", value: cut(card.topActor.name, 12), count: card.topActor.count },
    card.topVenue && { label: "가장 자주 간 곳", value: cut(card.topVenue.name, 14), count: card.topVenue.count },
    card.busiestMonth && { label: "가장 바빴던 달", value: monthsLabel(card.busiestMonth.months), count: card.busiestMonth.count },
    card.spent > 0 && { label: "티켓에 쓴 돈", value: `${groupDigits(card.spent)}원` },
  ].filter((r): r is { label: string; value: string; count?: number } => Boolean(r));
  const posterW = posters.length >= 5 ? 168 : posters.length === 4 ? 210 : 240;

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "96px 88px 80px",
        fontFamily: "Pretendard",
        color: "#ededed",
        background: "linear-gradient(160deg, #2b2213 0%, #17130d 40%, #0a0a0a 100%)",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", fontSize: 34, fontWeight: 700, color: ACCENT, letterSpacing: "-0.01em" }}>뮤즈다이어리 연말 결산</div>
        <div style={{ display: "flex", marginTop: 20, fontSize: 76, fontWeight: 900, letterSpacing: "-0.03em", lineHeight: 1.15 }}>
          {card.name ? `${cut(card.name, 12)}님의 ${card.year}년 객석` : `나의 ${card.year}년 객석`}
        </div>
        {/* 티켓 절취선 */}
        <div style={{ display: "flex", marginTop: 36, borderTop: "3px dashed rgba(224,183,90,0.45)" }} />
      </div>

      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", alignItems: "flex-end" }}>
          <div style={{ fontSize: 260, fontWeight: 900, lineHeight: 0.9, letterSpacing: "-0.05em" }}>{groupDigits(card.count)}</div>
          <div style={{ fontSize: 88, fontWeight: 900, marginLeft: 16, marginBottom: 12 }}>번</div>
        </div>
        <div style={{ display: "flex", marginTop: 24, fontSize: 38, fontWeight: 500, color: MUTED }}>
          {`객석에 앉았어요 · 작품 ${card.works}편 · 배우 ${card.actors}명`}
        </div>
        <div style={{ display: "flex", marginTop: 28, gap: 14 }}>
          {(["뮤지컬", "연극", "영화"] as const)
            .filter((c) => card.byCategory[c] > 0)
            .map((c) => (
              <div
                key={c}
                style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 24px", borderRadius: 999, background: "rgba(255,255,255,0.07)", fontSize: 32, fontWeight: 700 }}
              >
                <div style={{ width: 16, height: 16, borderRadius: 999, background: DIARY_CATEGORY_COLOR[c] }} />
                {`${c} ${card.byCategory[c]}`}
              </div>
            ))}
        </div>
      </div>

      {posters.length > 0 && (
        <div style={{ display: "flex", gap: 18 }}>
          {posters.map((src, i) => (
            // eslint-disable-next-line @next/next/no-img-element -- 그림 생성용 JSX (브라우저 화면 아님)
            <img key={i} src={src} width={posterW} height={posterW * 1.5} alt="" style={{ borderRadius: 18, objectFit: "cover" }} />
          ))}
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
        {rows.map((r) => (
          <div key={r.label} style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 30, fontWeight: 500, color: MUTED }}>{r.label}</div>
            <div style={{ display: "flex", alignItems: "baseline", marginTop: 4 }}>
              <div style={{ fontSize: 50, fontWeight: 700, letterSpacing: "-0.02em" }}>{r.value}</div>
              {r.count !== undefined && <div style={{ fontSize: 38, fontWeight: 700, color: ACCENT, marginLeft: 18 }}>{`${r.count}번`}</div>}
            </div>
          </div>
        ))}
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 28, fontWeight: 500, color: MUTED }}>
        <div style={{ display: "flex" }}>뮤즈닷컴 · 관람 일지</div>
        <div style={{ display: "flex" }}>mustock.kr/diary</div>
      </div>
    </div>
  );
}
