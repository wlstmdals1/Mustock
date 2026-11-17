import { ImageResponse } from "next/og";
import { bestName, type BragCard } from "./brag-card";
import { groupDigits } from "./format";
import { FONTS, posterData } from "./recap-image";

// 서버 전용: 뮤즈증권 내 계좌 자랑 그림 (인스타그램 스토리 비율 1080×1920 PNG). API 는 app/api/stock/brag-image
// 색은 화면과 같다: 오르면 빨강·내리면 파랑 (globals.css --up·--down)

const W = 1080;
const H = 1920;
const UP = "#f04452";
const DOWN = "#3b8bff";
const GOLD = "#fbbf24";
const MUTED = "#a1a1aa";

const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const pctText = (n: number) => `${n > 0 ? "+" : ""}${n.toFixed(1)}%`;
const tone = (n: number) => (n > 0 ? UP : n < 0 ? DOWN : "#ededed");

export async function renderBrag(card: BragCard): Promise<ImageResponse> {
  const posters = await Promise.all(card.works.map((w) => (w.poster ? posterData(w.poster) : null)));
  return new ImageResponse(<Card card={card} posters={posters} />, {
    width: W,
    height: H,
    fonts: FONTS,
    headers: { "Cache-Control": "no-store" },
  });
}

function Card({ card, posters }: { card: BragCard; posters: (string | null)[] }) {
  const color = tone(card.ret);
  const glow = card.ret > 0 ? "rgba(240,68,82,0.22)" : card.ret < 0 ? "rgba(59,139,255,0.22)" : "rgba(255,255,255,0.08)";
  const best = bestName(card.best);
  const stats = [
    { label: "포토카드", value: `${groupDigits(card.cards)}장` },
    best && { label: "가장 높은 카드", value: best, gold: card.best === "gold" },
    card.wreaths > 0 && { label: "보낸 응원 화환", value: `${groupDigits(card.wreaths)}개` },
  ].filter((s): s is { label: string; value: string; gold?: boolean } => Boolean(s));
  const posterW = 268;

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
        background: `radial-gradient(ellipse 90% 45% at 50% 30%, ${glow}, transparent 70%), #0a0a0a`,
      }}
    >
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", fontSize: 34, fontWeight: 700, color: MUTED }}>뮤즈증권 · 내 계좌</div>
        <div style={{ display: "flex", marginTop: 20, fontSize: 72, fontWeight: 900, letterSpacing: "-0.03em", lineHeight: 1.15 }}>
          {card.name ? `${cut(card.name, 12)}님의 수익률` : "나의 수익률"}
        </div>
        {card.title && (
          <div style={{ display: "flex", marginTop: 20 }}>
            <div style={{ display: "flex", padding: "8px 22px", borderRadius: 999, background: "rgba(255,255,255,0.08)", fontSize: 30, fontWeight: 700 }}>
              {card.title}
            </div>
          </div>
        )}
      </div>

      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", fontSize: 230, fontWeight: 900, lineHeight: 0.95, letterSpacing: "-0.05em", color }}>{pctText(card.ret)}</div>
        <div style={{ display: "flex", marginTop: 28, fontSize: 40, fontWeight: 500, color: MUTED }}>
          {card.profit >= 0 ? "투자로 번 돈 " : "투자 손실 "}
          <span style={{ marginLeft: 12, fontWeight: 700, color }}>{`${card.profit > 0 ? "+" : ""}${groupDigits(card.profit)}원`}</span>
        </div>
      </div>

      {card.works.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 30, fontWeight: 500, color: MUTED }}>많이 가진 작품</div>
          <div style={{ display: "flex", gap: 24, marginTop: 20 }}>
            {card.works.map((w, i) => (
              <div key={i} style={{ display: "flex", flexDirection: "column", width: posterW }}>
                {posters[i] ? (
                  // eslint-disable-next-line @next/next/no-img-element -- 그림 생성용 JSX (브라우저 화면 아님)
                  <img src={posters[i]!} width={posterW} height={posterW * 1.42} alt="" style={{ borderRadius: 18, objectFit: "cover" }} />
                ) : (
                  <div style={{ display: "flex", width: posterW, height: posterW * 1.42, borderRadius: 18, background: "rgba(255,255,255,0.06)" }} />
                )}
                <div style={{ display: "flex", marginTop: 14, fontSize: 30, fontWeight: 700 }}>{cut(w.title, 9)}</div>
                <div style={{ display: "flex", marginTop: 2, fontSize: 30, fontWeight: 700, color: tone(w.ret) }}>{pctText(w.ret)}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div style={{ display: "flex", gap: 18 }}>
        {stats.map((s) => (
          <div key={s.label} style={{ display: "flex", flexDirection: "column", flex: 1, padding: "22px 26px", borderRadius: 24, background: "rgba(255,255,255,0.06)" }}>
            <div style={{ display: "flex", fontSize: 26, fontWeight: 500, color: MUTED }}>{s.label}</div>
            <div style={{ display: "flex", marginTop: 6, fontSize: 44, fontWeight: 900, color: s.gold ? GOLD : "#ededed" }}>{s.value}</div>
          </div>
        ))}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 10, fontSize: 28, fontWeight: 500, color: MUTED }}>
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <div style={{ display: "flex" }}>뮤즈닷컴 · 작품 모의 투자</div>
          <div style={{ display: "flex" }}>mustock.kr/stock</div>
        </div>
        <div style={{ display: "flex", fontSize: 24 }}>가상 투자금으로 하는 게임이에요. 실제 돈이 아니에요.</div>
      </div>
    </div>
  );
}
