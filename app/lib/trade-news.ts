// 회원 거래로 만드는 소식 (서버·브라우저 공용, 순수 함수): 실제 회원이 남긴 체결 기록(trades)만 본다 — 모의 시세의 흔들림은 소식이 되지 않는다.
// 가치에는 영향이 없다 (impact.ts KIND_SHOCK 의 whale·surge = 0). 회원 이름은 쓰지 않는다. 서버가 작품 목록을 만들 때 붙인다 (live.ts)
import type { Disclosure, TradeFlow } from "./data.ts";

export const WHALE_WON = 5_000_000; // 한 번에 이만큼 넘게 사고팔면 '큰손' (시작금 1,000만 원의 절반)
export const SURGE = { trades: 10, traders: 3, hours: 24 }; // 최근 24시간 회원 거래가 이만큼(여러 회원이) 몰리면 '거래 급증'
const WHALE_SHOWN = 2; // 큰손 소식은 최근 2건만

const n = (v: number) => v.toLocaleString("ko-KR");
const man = (won: number) => `${n(Math.round(won / 10_000))}만 원`;

// flows: 이 작품의 최근 회원 체결 · price: 지금 가치 어림 (서버는 기본 가치)
export function tradeDisclosures(flows: TradeFlow[], price: number, now: number): Disclosure[] {
  const recent = flows.filter((f) => f.at <= now).sort((a, b) => b.at - a.at);
  const out: Disclosure[] = recent
    .filter((f) => f.qty * price >= WHALE_WON)
    .slice(0, WHALE_SHOWN)
    .map((f) => {
      const buy = f.side === "buy";
      return {
        id: `whale-${f.side}-${f.id}`,
        at: f.at,
        title: `큰손 ${buy ? "매수" : "매도"} · 한 번에 ${n(f.qty)}주`,
        body: `회원 한 명이 한 번에 ${n(f.qty)}주(약 ${man(f.qty * price)})를 ${buy ? "샀어요" : "팔았어요"}. 회원 거래는 사고판 수량만큼 가치를 조금 움직여요.`,
        impact: "중립",
      };
    });
  // 거래 급증: 최근 24시간 회원 거래가 SURGE.trades 번을 넘은 순간을 소식 시각으로
  const window = recent.filter((f) => f.at >= now - SURGE.hours * 3_600_000).reverse(); // 오래된 것부터
  const traders = new Set(window.map((f) => f.uid ?? f.id)).size;
  if (window.length >= SURGE.trades && traders >= SURGE.traders) {
    const trigger = window[SURGE.trades - 1];
    out.push({
      id: `surge-${trigger.id}`,
      at: trigger.at,
      title: `회원 거래 급증 · 최근 24시간 ${n(window.length)}번`,
      body: `최근 24시간 동안 회원 ${n(traders)}명이 ${n(window.length)}번 거래했어요.`,
      impact: "중립",
    });
  }
  return out;
}
