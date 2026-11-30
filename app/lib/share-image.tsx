import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import type { StampCard, TicketCard } from "./diary-share";
import { DIARY_CATEGORY_COLOR, posterArt, stampTier } from "./diary-stats";
import { FONTS, posterData } from "./recap-image";

// 서버 전용: 기록 한 장 티켓 그림 · 회전문 도장판 그림 (인스타그램 스토리 비율 1080×1920 PNG). API 는 app/api/diary/recap-image?kind=
// 앱의 티켓(components/Ticket.tsx)과 같은 생김새로: 따뜻한 검정 종이, 금빛 절취선과 펀치 홈, 회차·날짜 숫자는 DM Serif, 기념 도장은 티켓 위에 비스듬히.
// 티켓 그림은 티켓북 한 면처럼 도화지 판 위에 티켓을 금빛 사진 모서리로 끼우고 'No. n'. 포스터가 없으면 화면과 같은 분야 손그림 포스터

const W = 1080;
const H = 1920;
const ACCENT = "#e0b75a";
const MUTED = "#a1a1aa";
const PAPER = "#17130d";
const HOLE = "#120f0a"; // 펀치 홈·도장 테두리 틈: 바탕 그러데이션의 그 높이쯤 색
const BG = "linear-gradient(160deg, #2b2213 0%, #17130d 40%, #0a0a0a 100%)";
const BOARD = "#1a1814"; // 티켓북 도화지 판 (화면 book/TicketBook.tsx 와 같은 색)

// 손그림 포스터 (원본 assets/diary-doodle/posters.html → 화면용 public/diary/*.webp, 그림 도구용 jpg).
// 파일 이름을 글자 그대로 적어 둬야 배포 묶음(파일 추적)에 들어간다
const ART: Record<ReturnType<typeof posterArt>["name"], () => Promise<Buffer>> = {
  "musical-a": () => readFile(join(process.cwd(), "assets/recap/poster-musical-a.jpg")),
  "musical-b": () => readFile(join(process.cwd(), "assets/recap/poster-musical-b.jpg")),
  "play-a": () => readFile(join(process.cwd(), "assets/recap/poster-play-a.jpg")),
  "play-b": () => readFile(join(process.cwd(), "assets/recap/poster-play-b.jpg")),
  "movie-a": () => readFile(join(process.cwd(), "assets/recap/poster-movie-a.jpg")),
  "movie-b": () => readFile(join(process.cwd(), "assets/recap/poster-movie-b.jpg")),
};
async function artData(card: Pick<TicketCard, "title" | "category">): Promise<{ src: string; flip: boolean } | null> {
  const art = posterArt(card);
  try {
    return { src: `data:image/jpeg;base64,${(await ART[art.name]()).toString("base64")}`, flip: art.flip };
  } catch {
    return null; // 그림을 못 읽으면 제목 타이포 포스터로
  }
}
const SERIF = "DM Serif Display";
const WEEK = ["일", "월", "화", "수", "목", "금", "토"];

const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const dot = (date: string) => date.replaceAll("-", ". ");
const weekday = (date: string) => WEEK[new Date(`${date}T00:00:00Z`).getUTCDay()] ?? "";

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

function StarIcon({ size, color }: { size: number; color: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24">
      <path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 21l1.6-7L2 9.2l7.1-.6z" fill={color} />
    </svg>
  );
}

// 포스터가 없으면 분야 손그림 포스터 (화면 parts.tsx Poster 와 같은 그림·뒤집기, 글자 없이 테두리는 분야 색).
// 그림까지 못 읽으면 제목을 넣은 타이포 포스터
function PosterBox({ src, art, title, category, w }: { src: string | null; art?: { src: string; flip: boolean } | null; title: string; category: TicketCard["category"]; w: number }) {
  const h = Math.round(w * 1.5);
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element -- 그림 생성용 JSX (브라우저 화면 아님)
    return <img src={src} width={w} height={h} alt="" style={{ borderRadius: 20, objectFit: "cover" }} />;
  }
  if (art) {
    return (
      <div style={{ width: w, height: h, display: "flex", position: "relative", overflow: "hidden", borderRadius: 20, border: `4px solid ${DIARY_CATEGORY_COLOR[category]}99` }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- 그림 생성용 JSX (브라우저 화면 아님) */}
        <img src={art.src} width={w - 8} height={h - 8} alt="" style={{ objectFit: "cover", ...(art.flip && { transform: "scaleX(-1)" }) }} />
        <div style={{ display: "flex", position: "absolute", left: 14, right: 14, bottom: 20, borderTop: "3px dashed rgba(224,183,90,0.45)" }} />
      </div>
    );
  }
  return (
    <div
      style={{
        width: w,
        height: h,
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 26,
        borderRadius: 20,
        background: `linear-gradient(180deg, ${DIARY_CATEGORY_COLOR[category]}66 0%, #1d1810 60%)`,
        border: "2px solid rgba(224,183,90,0.25)",
      }}
    >
      <div style={{ display: "flex", fontSize: 24, fontWeight: 700, color: ACCENT }}>{category}</div>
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
          <svg key={i} width="42" height="42" viewBox="0 0 24 24">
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
  const art = src ? null : await artData(card);
  return image(<TicketImage card={card} src={src} art={art} />);
}

// 금빛 사진 모서리 (앨범에 사진을 끼우는 삼각 모서리) — 화면 티켓북과 같은 꼴
function Corner({ at }: { at: "tl" | "tr" | "br" | "bl" }) {
  const d = { tl: "M0 0H64L0 64Z", tr: "M0 0H64V64Z", br: "M64 0V64H0Z", bl: "M0 0V64H64Z" }[at];
  const pos = { tl: { left: -14, top: -14 }, tr: { right: -14, top: -14 }, br: { right: -14, bottom: -14 }, bl: { left: -14, bottom: -14 } }[at];
  return (
    <svg width="64" height="64" viewBox="0 0 64 64" style={{ position: "absolute", ...pos }}>
      <path d={d} fill="rgba(224,183,90,0.75)" />
    </svg>
  );
}

function TicketImage({ card, src, art }: { card: TicketCard; src: string | null; art: { src: string; flip: boolean } | null }) {
  const info = [card.cast.length > 0 && { label: "캐스트", value: card.cast.join(" · ") }, card.seat && { label: "좌석", value: card.seat }].filter(
    (r): r is { label: string; value: string } => Boolean(r)
  );
  const [y, m, d] = card.date.split("-");
  const notch = { position: "absolute" as const, top: -26, width: 52, height: 52, borderRadius: 999, background: BOARD };
  return (
    <div style={page}>
      <div style={{ display: "flex", fontSize: 34, fontWeight: 700, color: ACCENT }}>
        {card.name ? `${cut(card.name, 12)}님의 관람 티켓` : "뮤즈다이어리 관람 티켓"}
      </div>

      {/* 티켓북 한 면: 도화지 판 + 'No. n'·날짜 + 사진 모서리로 끼운 티켓 */}
      <div style={{ display: "flex", flexDirection: "column", borderRadius: 48, background: BOARD, border: "2px solid rgba(237,237,237,0.10)", padding: "34px 34px 46px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", padding: "0 10px" }}>
        <div style={{ display: "flex", fontFamily: SERIF, fontSize: 60, lineHeight: 1, color: ACCENT }}>{card.no ? `No. ${card.no}` : ""}</div>
        <div style={{ display: "flex", fontSize: 30, fontWeight: 500, color: MUTED }}>{`${dot(card.date)} (${weekday(card.date)})`}</div>
      </div>
      <div style={{ display: "flex", position: "relative", marginTop: 40, transform: "rotate(-0.6deg)" }}>
      <div style={{ display: "flex", flexDirection: "column", position: "relative", flex: 1, borderRadius: 40, background: PAPER, border: "2px solid rgba(224,183,90,0.28)" }}>
        {/* 기념 도장: 앱의 티켓처럼 본문 오른쪽 위에 비스듬히 찍힌다 */}
        {card.badge && (
          <div
            style={{
              display: "flex",
              position: "absolute",
              top: -30,
              right: 44,
              transform: "rotate(-6deg)",
              padding: "10px 22px",
              borderRadius: 12,
              border: `4px solid ${ACCENT}`,
              background: PAPER,
              color: ACCENT,
              fontSize: 32,
              fontWeight: 900,
            }}
          >
            {card.badge}
          </div>
        )}
        <div style={{ display: "flex", flexDirection: "column", padding: "60px 48px 44px" }}>
          <div style={{ display: "flex", gap: 40 }}>
            <PosterBox src={src} art={art} title={card.title} category={card.category} w={300} />
            <div style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 28, fontWeight: 700, color: ACCENT }}>
                <div style={{ width: 16, height: 16, borderRadius: 999, background: DIARY_CATEGORY_COLOR[card.category] }} />
                {cut([card.category, card.venue].filter(Boolean).join(" · "), 20)}
              </div>
              <div style={{ display: "flex", marginTop: 18, fontSize: card.title.length > 10 ? 60 : 80, fontWeight: 900, lineHeight: 1.12, letterSpacing: "-0.03em", wordBreak: "keep-all" }}>
                {cut(card.title, 30)}
              </div>
              {info.map((r) => (
                <div key={r.label} style={{ display: "flex", flexDirection: "column", marginTop: 30 }}>
                  <div style={{ display: "flex", fontSize: 26, fontWeight: 500, color: MUTED }}>{r.label}</div>
                  <div style={{ display: "flex", marginTop: 4, fontSize: 34, fontWeight: 700, lineHeight: 1.3, wordBreak: "keep-all" }}>{r.value}</div>
                </div>
              ))}
            </div>
          </div>

          {(card.rating || card.tags.length > 0 || card.memo) && (
            <div style={{ display: "flex", flexDirection: "column", gap: 24, marginTop: 44 }}>
              {(card.rating || card.tags.length > 0) && (
                <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
                  {card.rating ? <StarsRow rating={card.rating} /> : null}
                  {card.tags.map((t) => (
                    <div key={t} style={{ display: "flex", padding: "6px 22px", borderRadius: 999, border: "2px solid rgba(224,183,90,0.4)", color: ACCENT, fontSize: 30, fontWeight: 700 }}>
                      {t}
                    </div>
                  ))}
                </div>
              )}
              {card.memo && <div style={{ display: "flex", fontSize: 34, fontWeight: 500, color: "#d4d4d8", lineHeight: 1.45, wordBreak: "keep-all" }}>{`“${card.memo}”`}</div>}
            </div>
          )}
        </div>

        {/* 절취선 + 양쪽 펀치 홈 */}
        <div style={{ display: "flex", position: "relative", margin: "0 40px", borderTop: "4px dashed rgba(224,183,90,0.4)" }}>
          <div style={{ ...notch, left: -66 }} />
          <div style={{ ...notch, right: -66 }} />
        </div>

        {/* 꼬리표: 앱의 티켓 꼬리표처럼 회차와 날짜 (숫자는 DM Serif) */}
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", padding: "36px 56px 52px" }}>
          <div style={{ display: "flex", alignItems: "flex-end" }}>
            <div style={{ display: "flex", fontFamily: SERIF, fontSize: 200, lineHeight: 0.8, color: ACCENT }}>{card.round}</div>
            <div style={{ display: "flex", fontSize: 52, fontWeight: 900, marginLeft: 16 }}>회차</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
            <div style={{ display: "flex", fontFamily: SERIF, fontSize: 76, lineHeight: 1 }}>{`${m}.${d}`}</div>
            <div style={{ display: "flex", marginTop: 10, fontSize: 30, fontWeight: 500, color: MUTED }}>
              {[y, weekday(card.date), card.time].filter(Boolean).join(" · ")}
            </div>
          </div>
        </div>
      </div>
      <Corner at="tl" />
      <Corner at="tr" />
      <Corner at="br" />
      <Corner at="bl" />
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

// 도장 한 칸 (앱 works/DiaryWorks.tsx StampSection 과 같은 단계): 1~2번 금빛 고리 · 3~4번 꽉 찬 금빛 · 5번 이상 꽉 찬 금빛에 바깥 고리와 별
function Stamp({ name, count, size, tilt }: { name: string; count: number; size: number; tilt: number }) {
  const tier = stampTier(count);
  const filled = tier >= 2;
  return (
    <div
      style={{
        width: size,
        height: size,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 999,
        transform: `rotate(${tier ? tilt : 0}deg)`,
        background: filled ? ACCENT : "transparent",
        border: tier === 0 ? "4px dashed rgba(255,255,255,0.22)" : `5px solid ${ACCENT}`,
        // 그림 도구(next/og)는 undefined 값을 받지 않아 필요할 때만 넣는다
        ...(tier === 3 && { boxShadow: `0 0 0 6px ${HOLE}, 0 0 0 11px ${ACCENT}` }),
        color: filled ? PAPER : tier === 1 ? ACCENT : MUTED,
      }}
    >
      {tier === 3 && <StarIcon size={Math.round(size * 0.16)} color={PAPER} />}
      <div style={{ display: "flex", fontSize: Math.round(size * (name.length > 4 ? 0.14 : 0.18)), fontWeight: tier ? 900 : 500, letterSpacing: "-0.02em" }}>
        {cut(name, 7)}
      </div>
      {tier > 0 && <div style={{ display: "flex", marginTop: 2, fontSize: Math.round(size * 0.14), fontWeight: 700 }}>{`×${count}`}</div>}
    </div>
  );
}

function StampImage({ card, src }: { card: StampCard; src: string | null }) {
  const n = card.stamps.length;
  const cols = n <= 9 ? 3 : n <= 16 ? 4 : 5;
  const gap = cols === 5 ? 26 : 32;
  const size = Math.floor((W - 160 - 24 - gap * (cols - 1)) / cols); // 24: 바깥 고리가 가장자리에서 잘리지 않게
  const span = card.first && card.last && card.first !== card.last ? `${dot(card.first)} ~ ${dot(card.last)}` : card.last ? dot(card.last) : "";
  const legend = [
    { label: "1~2번", tier: 1 },
    { label: "3~4번", tier: 2 },
    { label: "5번 이상", tier: 3 },
  ];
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
            <div style={{ display: "flex", fontFamily: SERIF, fontSize: 80, lineHeight: 1, color: ACCENT }}>{card.count}</div>
            <div style={{ display: "flex", fontSize: 36, fontWeight: 700, marginLeft: 10 }}>회 관람</div>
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

      <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap, padding: 12 }}>
          {card.stamps.map((s, i) => (
            // 찍은 도장은 조금씩 비뚤게 (손으로 찍은 느낌, 앱과 같은 각도)
            <Stamp key={`${s.name}${i}`} name={s.name} count={s.count} size={size} tilt={((i * 37) % 17) - 8} />
          ))}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 28, fontSize: 26, color: MUTED }}>
          {legend.map((l) => (
            <div key={l.label} style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div
                style={{
                  display: "flex",
                  width: 22,
                  height: 22,
                  borderRadius: 999,
                  border: `3px solid ${ACCENT}`,
                  background: l.tier >= 2 ? ACCENT : "transparent",
                  ...(l.tier === 3 && { boxShadow: `0 0 0 3px ${HOLE}, 0 0 0 6px ${ACCENT}` }),
                }}
              />
              {l.label}
            </div>
          ))}
          {card.more > 0 && <div style={{ display: "flex", marginLeft: "auto" }}>{`외 ${card.more}명`}</div>}
        </div>
      </div>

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
