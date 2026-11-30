import { ImageResponse } from "next/og";
import type { StampCard, TicketCard } from "./diary-share";
import { CATEGORY_COLOR } from "./data";
import { FONTS, posterData } from "./recap-image";

// 서버 전용: 기록 한 장 티켓 그림 · 회전문 도장판 그림 (인스타그램 스토리 비율 1080×1920 PNG). API 는 app/api/diary/recap-image?kind=
// 결산 그림(recap-image.tsx)과 같은 글꼴·색·바탕 — 따뜻한 검정 종이에 금빛

const W = 1080;
const H = 1920;
const ACCENT = "#e0b75a";
const MUTED = "#a1a1aa";
const PAPER = "#17130d";
const BG = "linear-gradient(160deg, #2b2213 0%, #17130d 40%, #0a0a0a 100%)";
const WEEK = ["일", "월", "화", "수", "목", "금", "토"];

const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const dot = (date: string) => date.replaceAll("-", ". ");
const weekday = (date: string) => WEEK[new Date(`${date}T00:00:00Z`).getUTCDay()];

const image = (el: React.ReactElement) => new ImageResponse(el, { width: W, height: H, fonts: FONTS, headers: { "Cache-Control": "no-store" } });

const page = {
  width: "100%",
  height: "100%",
  display: "flex",
  flexDirection: "column" as const,
  justifyContent: "space-between",
  padding: "88px 80px 72px",
  fontFamily: "Pretendard",
  color: "#ededed",
  background: BG,
};

function Footer() {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 28, fontWeight: 500, color: MUTED }}>
      <div style={{ display: "flex" }}>뮤즈닷컴 · 관람 일지</div>
      <div style={{ display: "flex" }}>mustock.kr/diary</div>
    </div>
  );
}

// 포스터가 없으면 제목을 넣은 타이포 포스터 (화면의 parts.tsx Poster 와 같은 생김새)
function PosterBox({ src, title, category, w }: { src: string | null; title: string; category: TicketCard["category"]; w: number }) {
  const h = Math.round(w * 1.5);
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element -- 그림 생성용 JSX (브라우저 화면 아님)
    return <img src={src} width={w} height={h} alt="" style={{ borderRadius: 20, objectFit: "cover" }} />;
  }
  return (
    <div
      style={{
        width: w,
        height: h,
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 24,
        borderRadius: 20,
        background: `linear-gradient(180deg, ${CATEGORY_COLOR[category]}55 0%, #1d1810 60%)`,
        border: "2px solid rgba(224,183,90,0.25)",
      }}
    >
      <div style={{ display: "flex", fontSize: 22, fontWeight: 700, color: ACCENT }}>{category}</div>
      <div style={{ display: "flex", fontSize: Math.round(w / 6.5), fontWeight: 900, lineHeight: 1.15, letterSpacing: "-0.03em" }}>{cut(title, 18)}</div>
      <div style={{ display: "flex", borderTop: "3px dashed rgba(224,183,90,0.45)" }} />
    </div>
  );
}

function StarsRow({ rating }: { rating: number }) {
  // 1~10 → 별 0.5~5개 (반 개는 왼쪽 반만 칠한다)
  return (
    <div style={{ display: "flex", gap: 6 }}>
      {Array.from({ length: 5 }, (_, i) => {
        const fill = rating >= (i + 1) * 2 ? 1 : rating === i * 2 + 1 ? 0.5 : 0;
        return (
          <svg key={i} width="40" height="40" viewBox="0 0 24 24">
            <defs>
              <linearGradient id={`s${i}`} x1="0" x2="1" y1="0" y2="0">
                <stop offset={fill} stopColor="#f5b83d" />
                <stop offset={fill} stopColor="rgba(255,255,255,0.18)" />
              </linearGradient>
            </defs>
            <path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 21l1.6-7L2 9.2l7.1-.6z" fill={`url(#s${i})`} />
          </svg>
        );
      })}
    </div>
  );
}

// ── 기록 한 장 ──

export async function renderTicket(card: TicketCard): Promise<ImageResponse> {
  const src = card.poster ? await posterData(card.poster) : null;
  return image(<TicketImage card={card} src={src} />);
}

function TicketImage({ card, src }: { card: TicketCard; src: string | null }) {
  const info = [card.cast.length > 0 && { label: "캐스트", value: card.cast.join(" · ") }, card.seat && { label: "좌석", value: card.seat }].filter(
    (r): r is { label: string; value: string } => Boolean(r)
  );
  // 펀치 홈 색: 바탕 그러데이션의 그 높이쯤 색
  const notch = { position: "absolute" as const, top: -26, width: 52, height: 52, borderRadius: 999, background: "#120f0a" };
  return (
    <div style={page}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", fontSize: 34, fontWeight: 700, color: ACCENT }}>
          {card.name ? `${cut(card.name, 12)}님의 관람 티켓` : "뮤즈다이어리 관람 티켓"}
        </div>
        {card.badge && (
          <div
            style={{
              display: "flex",
              transform: "rotate(-6deg)",
              padding: "8px 20px",
              borderRadius: 10,
              border: `3px solid ${ACCENT}`,
              color: ACCENT,
              fontSize: 30,
              fontWeight: 900,
            }}
          >
            {card.badge}
          </div>
        )}
      </div>

      <div style={{ display: "flex", flexDirection: "column", borderRadius: 40, background: PAPER, border: "2px solid rgba(224,183,90,0.28)" }}>
        <div style={{ display: "flex", flexDirection: "column", padding: "56px 56px 44px" }}>
          <div style={{ display: "flex", gap: 44 }}>
            <PosterBox src={src} title={card.title} category={card.category} w={300} />
            <div style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 28, fontWeight: 700, color: ACCENT }}>
                <div style={{ width: 16, height: 16, borderRadius: 999, background: CATEGORY_COLOR[card.category] }} />
                {cut([card.category, card.venue].filter(Boolean).join(" · "), 22)}
              </div>
              <div style={{ display: "flex", marginTop: 18, fontSize: card.title.length > 12 ? 60 : 76, fontWeight: 900, lineHeight: 1.12, letterSpacing: "-0.03em" }}>
                {cut(card.title, 30)}
              </div>
              <div style={{ display: "flex", marginTop: "auto", fontSize: 40, fontWeight: 700, letterSpacing: "-0.01em" }}>
                {`${dot(card.date)} (${weekday(card.date)})`}
              </div>
              {card.time && <div style={{ display: "flex", marginTop: 6, fontSize: 34, fontWeight: 500, color: MUTED }}>{card.time}</div>}
            </div>
          </div>

          {(info.length > 0 || card.rating || card.tags.length > 0 || card.memo) && (
            <div style={{ display: "flex", flexDirection: "column", gap: 22, marginTop: 44 }}>
              {info.map((r) => (
                <div key={r.label} style={{ display: "flex", gap: 24, fontSize: 32 }}>
                  <div style={{ display: "flex", width: 96, flexShrink: 0, fontWeight: 500, color: MUTED }}>{r.label}</div>
                  <div style={{ display: "flex", flex: 1, fontWeight: 700, lineHeight: 1.35 }}>{r.value}</div>
                </div>
              ))}
              {(card.rating || card.tags.length > 0) && (
                <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
                  {card.rating ? <StarsRow rating={card.rating} /> : null}
                  {card.tags.map((t) => (
                    <div key={t} style={{ display: "flex", padding: "6px 20px", borderRadius: 999, border: "2px solid rgba(224,183,90,0.4)", color: ACCENT, fontSize: 28, fontWeight: 700 }}>
                      {t}
                    </div>
                  ))}
                </div>
              )}
              {card.memo && <div style={{ display: "flex", fontSize: 32, fontWeight: 500, color: "#d4d4d8", lineHeight: 1.45 }}>{`“${card.memo}”`}</div>}
            </div>
          )}
        </div>

        {/* 절취선 + 양쪽 펀치 홈 */}
        <div style={{ display: "flex", position: "relative", margin: "0 40px", borderTop: "4px dashed rgba(224,183,90,0.4)" }}>
          <div style={{ ...notch, left: -66 }} />
          <div style={{ ...notch, right: -66 }} />
        </div>

        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", padding: "36px 56px 48px" }}>
          <div style={{ display: "flex", alignItems: "flex-end" }}>
            <div style={{ display: "flex", fontSize: 180, fontWeight: 900, lineHeight: 0.85, letterSpacing: "-0.05em", color: ACCENT }}>{card.round}</div>
            <div style={{ display: "flex", fontSize: 56, fontWeight: 900, marginLeft: 14 }}>회차</div>
          </div>
          <div style={{ display: "flex", fontSize: 32, fontWeight: 500, color: MUTED }}>
            {card.round > 1 ? `이 작품 ${card.round}번째 관람` : "이 작품 첫 관람"}
          </div>
        </div>
      </div>

      <Footer />
    </div>
  );
}

// ── 회전문 도장판 ──

export async function renderStamps(card: StampCard): Promise<ImageResponse> {
  const src = card.poster ? await posterData(card.poster) : null;
  return image(<StampImage card={card} src={src} />);
}

function StampImage({ card, src }: { card: StampCard; src: string | null }) {
  const n = card.stamps.length;
  const cols = n <= 9 ? 3 : n <= 16 ? 4 : 5;
  const gap = cols === 5 ? 22 : 28;
  const size = Math.floor((W - 160 - gap * (cols - 1)) / cols);
  const span = card.first && card.last && card.first !== card.last ? `${dot(card.first)} ~ ${dot(card.last)}` : card.last ? dot(card.last) : "";
  return (
    <div style={page}>
      <div style={{ display: "flex", gap: 36 }}>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", fontSize: 34, fontWeight: 700, color: ACCENT }}>
            {card.name ? `${cut(card.name, 12)}님의 회전문 도장판` : "뮤즈다이어리 회전문 도장판"}
          </div>
          <div style={{ display: "flex", marginTop: 20, fontSize: card.title.length > 10 ? 64 : 80, fontWeight: 900, lineHeight: 1.12, letterSpacing: "-0.03em" }}>
            {cut(card.title, 24)}
          </div>
          <div style={{ display: "flex", alignItems: "baseline", marginTop: 20 }}>
            <div style={{ display: "flex", fontSize: 64, fontWeight: 900, color: ACCENT }}>{card.count}</div>
            <div style={{ display: "flex", fontSize: 36, fontWeight: 700, marginLeft: 8 }}>회 관람</div>
          </div>
          {span && <div style={{ display: "flex", marginTop: 6, fontSize: 30, fontWeight: 500, color: MUTED }}>{span}</div>}
        </div>
        {src && (
          // eslint-disable-next-line @next/next/no-img-element -- 그림 생성용 JSX (브라우저 화면 아님)
          <img src={src} width={200} height={300} alt="" style={{ borderRadius: 18, objectFit: "cover" }} />
        )}
      </div>

      {card.total > 0 && (
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 34, fontWeight: 700 }}>
            {card.seen >= card.total ? `출연진 ${card.total}명을 모두 만났어요` : `출연진 ${card.total}명 중 ${card.seen}명을 만났어요`}
          </div>
          <div style={{ display: "flex", marginTop: 16, height: 14, borderRadius: 999, background: "rgba(255,255,255,0.1)" }}>
            <div style={{ display: "flex", width: `${Math.round((Math.min(card.seen, card.total) / card.total) * 100)}%`, borderRadius: 999, background: ACCENT }} />
          </div>
        </div>
      )}

      <div style={{ display: "flex", flexWrap: "wrap", gap }}>
        {card.stamps.map((s, i) => {
          const on = s.count > 0;
          return (
            <div
              key={`${s.name}${i}`}
              style={{
                width: size,
                height: size,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 999,
                // 찍은 도장은 조금씩 비뚤게 (손으로 찍은 느낌)
                transform: `rotate(${on ? ((i * 37) % 17) - 8 : 0}deg)`,
                background: on ? ACCENT : "transparent",
                border: on ? `4px solid ${ACCENT}` : "4px dashed rgba(255,255,255,0.22)",
                color: on ? PAPER : MUTED,
              }}
            >
              <div style={{ display: "flex", fontSize: Math.round(size * (s.name.length > 4 ? 0.14 : 0.18)), fontWeight: on ? 900 : 500, letterSpacing: "-0.02em" }}>
                {cut(s.name, 7)}
              </div>
              {on && <div style={{ display: "flex", marginTop: 2, fontSize: Math.round(size * 0.14), fontWeight: 700 }}>{`×${s.count}`}</div>}
            </div>
          );
        })}
      </div>
      {card.more > 0 && <div style={{ display: "flex", marginTop: -24, fontSize: 28, color: MUTED }}>{`외 ${card.more}명`}</div>}

      {card.combo ? (
        <div style={{ display: "flex", flexDirection: "column", padding: "28px 36px", borderRadius: 28, background: "rgba(224,183,90,0.1)" }}>
          <div style={{ display: "flex", fontSize: 28, fontWeight: 500, color: MUTED }}>가장 많이 본 조합</div>
          <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginTop: 8, gap: 20 }}>
            <div style={{ display: "flex", fontSize: 40, fontWeight: 900, letterSpacing: "-0.02em" }}>{card.combo.names.map((x) => cut(x, 6)).join(" × ")}</div>
            <div style={{ display: "flex", fontSize: 40, fontWeight: 900, color: ACCENT }}>{`${card.combo.count}번`}</div>
          </div>
        </div>
      ) : (
        <div style={{ display: "flex" }} />
      )}

      <Footer />
    </div>
  );
}
