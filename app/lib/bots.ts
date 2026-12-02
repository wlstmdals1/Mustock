// 봇 투자자 (서버·브라우저 공용, 순수 함수): 혼자 들어와도 시장이 살아 있게, '봇'이라고 밝힌 모의 투자자들이 사고팔고 화환을 보낸다.
// 시세처럼 "작품 + 분(화환은 날)"로 정해져 모든 화면이 같은 봇 거래를 본다. 서버에 저장하지 않는다.
// 가치에는 영향이 없다 — 가치는 시세 계산식(sim.ts)이 정하고, 봇 거래는 그 시세 위에서 고른 장면이다.
// 진짜 회원을 세는 곳(최종 막 판단·회원 거래 소식·회원 화환 순위)에는 넣지 않는다.
import type { Listing } from "./data.ts";
import type { MinuteBar } from "./market";
import { hash, seedOf } from "./sim.ts";
import { RIBBON_PRESETS, WREATH_DAYS, type WreathTier } from "./wreath-core.ts";

type Style = "ant" | "momentum" | "contra" | "whale";
export const BOTS: { name: string; style: Style }[] = [
  { name: "개미 봇", style: "ant" },
  { name: "새내기 봇", style: "ant" },
  { name: "회전문 봇", style: "ant" },
  { name: "추세 봇", style: "momentum" }, // 오를 때 산다
  { name: "불타기 봇", style: "momentum" },
  { name: "역발상 봇", style: "contra" }, // 내릴 때 산다
  { name: "줍줍 봇", style: "contra" },
  { name: "큰손 봇", style: "whale" }, // 한 번에 크게
];
const RATE = 0.35; // 작품마다 분마다 봇 거래가 일어날 확률
const BASE_WON = 1_000_000; // 봇 한 번 거래의 기준 금액 (성격마다 몇 배)
const SIZE: Record<Style, [number, number]> = { ant: [0.05, 0.5], momentum: [0.3, 1.5], contra: [0.3, 1.5], whale: [5, 12] };
const SALT = 0xb07;
const DAY = 86_400_000;

const u = (seed: number, n: number, k: number) => hash(seed, n, k) / 2 ** 32;

export interface BotTrade {
  bot: string;
  listingId: string;
  side: "buy" | "sell";
  qty: number;
  price: number;
  at: number;
}

// 오늘 분봉에서 [from, to) 사이의 봇 거래 (분마다 많아야 한 건, 시각 순)
export function botTrades(listingId: string, minutes: MinuteBar[], from: number, to: number): BotTrade[] {
  const seed = seedOf(listingId) ^ SALT;
  const out: BotTrade[] = [];
  for (let i = 0; i < minutes.length; i++) {
    const b = minutes[i];
    if (b.t < from || b.t >= to) continue;
    const m = Math.floor(b.t / 60_000);
    if (u(seed, m, 0) >= RATE) continue;
    const bot = BOTS[Math.floor(u(seed, m, 1) * BOTS.length)];
    const rising = b.close >= minutes[Math.max(0, i - 5)].close; // 최근 5분 흐름
    const r = u(seed, m, 2);
    const buy =
      bot.style === "momentum" ? (rising ? r < 0.75 : r < 0.25) : bot.style === "contra" ? (rising ? r < 0.25 : r < 0.75) : r < (rising ? 0.55 : 0.45);
    const [lo, hi] = SIZE[bot.style];
    const qty = Math.max(1, Math.round((BASE_WON / b.close) * (lo + (hi - lo) * u(seed, m, 3))));
    out.push({ bot: bot.name, listingId, side: buy ? "buy" : "sell", qty, price: b.close, at: b.t });
  }
  return out;
}

// 봇 순매수 (산 수량 − 판 수량)
export function botNet(trades: BotTrade[]): number {
  return trades.reduce((n, t) => n + (t.side === "buy" ? t.qty : -t.qty), 0);
}

export interface BotWreath {
  id: string;
  bot: string;
  listingId: string;
  tier: WreathTier;
  text: string;
  at: number;
}

const BOT_RIBBONS = RIBBON_PRESETS.filter((t) => !t.includes("회차")); // 봇은 관람하지 않는다
const WREATH_POOL = 20; // 실제 순위 상위 몇 작품에 보낸다

// 최근 WREATH_DAYS 일 동안 봇이 보낸 화환: 날마다 봇마다 반쯤 보내고, 실제 순위가 높은 작품일수록 잘 받는다
export function botWreaths(listings: Listing[], now: number): BotWreath[] {
  const pool = listings
    .filter((l) => l.status !== "개봉 예정")
    .sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99) || a.id.localeCompare(b.id))
    .slice(0, WREATH_POOL);
  if (!pool.length) return [];
  const today = Math.floor(now / DAY);
  const out: BotWreath[] = [];
  for (let d = 0; d < WREATH_DAYS; d++) {
    const day = today - d;
    BOTS.forEach((bot, k) => {
      if (u(SALT, day, k * 5) >= 0.5) return;
      const l = pool[Math.floor(u(SALT, day, k * 5 + 1) ** 2 * pool.length)]; // 제곱: 위쪽 작품으로 쏠리게
      const r = u(SALT, day, k * 5 + 2);
      const at = day * DAY + Math.floor(u(SALT, day, k * 5 + 3) * DAY);
      if (at > now) return; // 오늘 아직 오지 않은 시각
      out.push({
        id: `bot-${day}-${k}`,
        bot: bot.name,
        listingId: l.id,
        tier: r < 0.6 ? "small" : r < 0.9 ? "flower" : "gold",
        text: BOT_RIBBONS[Math.floor(u(SALT, day, k * 5 + 4) * BOT_RIBBONS.length)],
        at,
      });
    });
  }
  return out.sort((a, b) => b.at - a.at);
}
