"use client";

// 알림함 (머리글 🔔): 이미 있는 기록을 모아서 보여 준다 — 따로 저장하는 건 "어디까지 봤는지"(이 브라우저)뿐
//   - 관심 작품(하트)의 자동 공시·운영자 공시
//   - 목표가 알림이 닿은 것
//   - 내 계좌: 가격 지정·조건 주문 체결, 공모주 배정, 흥행 배당, 상장 폐지 정산
//   - 고객센터: 내 글에 달린 운영자 답변
//   - 이벤트: 새 업적, 흥행 예측 결과

import { useCallback, useMemo, useState, useSyncExternalStore } from "react";
import { useAuth } from "./auth-context";
import { useMarket } from "./market";
import { KIND_LABEL, useMyTickets } from "./support";
import { badgeOf } from "./badges";
import { useWatchlist } from "./lists";
import { won } from "./format";

export type AlertKind = "관심 작품" | "가격 알림" | "거래" | "사전 예매" | "보너스" | "정산" | "고객센터" | "업적" | "예측";

export interface AlertItem {
  id: string;
  at: number;
  kind: AlertKind;
  title: string;
  body: string;
  href: string;
  tone: "up" | "down" | "neutral";
}

const DAYS = 7; // 최근 7일
const MAX = 50;
const SEEN_KEY = "mustock.alertsSeen";
const SEEN_EVENT = "mustock:alerts-seen";

const strip = (t: string) => t.replace(/^\[공시\]\s*/, "");

export function useAlertItems(): AlertItem[] {
  const { listings, orders, dividends, alerts, notices, badges, predictions } = useMarket();
  const [watch] = useWatchlist();
  const { user } = useAuth();
  const tickets = useMyTickets(user?.id);
  const [openedAt] = useState(() => Date.now());

  return useMemo(() => {
    const since = openedAt - DAYS * 86400000;
    const titleOf = (id: string, fallback?: string) => listings.find((l) => l.id === id)?.title ?? fallback ?? "작품";
    const items: AlertItem[] = [];

    // 관심 작품 소식
    const watched = new Set(watch);
    for (const l of listings) {
      if (!watched.has(l.id)) continue;
      for (const d of l.disclosures ?? []) {
        items.push({
          id: `d:${l.id}:${d.id}`,
          at: d.at,
          kind: "관심 작품",
          title: strip(d.title),
          body: l.title,
          href: `/listing/${l.id}/news`,
          tone: d.impact === "호재" ? "up" : d.impact === "악재" ? "down" : "neutral",
        });
      }
    }
    for (const n of notices) {
      if (!watched.has(n.listingId)) continue;
      items.push({
        id: `n:${n.id}`,
        at: n.at,
        kind: "관심 작품",
        title: `운영자 공시 · ${strip(n.title)}`,
        body: titleOf(n.listingId),
        href: `/notices/${n.id}`,
        tone: n.impact === "호재" ? "up" : n.impact === "악재" ? "down" : "neutral",
      });
    }

    // 목표가
    for (const a of alerts) {
      if (!a.triggeredAt) continue;
      items.push({
        id: `a:${a.id}`,
        at: a.triggeredAt,
        kind: "가격 알림",
        title: `${won(a.price)} ${a.when === "above" ? "이상" : "이하"}이 됐어요`,
        body: `${titleOf(a.listingId, a.title)} · 지금 ${won(a.hitPrice ?? a.price)}`,
        href: `/listing/${a.listingId}`,
        tone: a.when === "above" ? "up" : "down",
      });
    }

    // 내 계좌
    for (const o of orders) {
      if (o.status !== "filled" || !o.filledAt) continue;
      const title = titleOf(o.listingId, o.title);
      if (o.delisted) {
        items.push({ id: `o:${o.id}`, at: o.filledAt, kind: "정산", title: "상장 폐지 정산", body: `${title} ${o.qty}주 · ${won(o.fillPrice! * o.qty)} 회수`, href: "/portfolio", tone: "neutral" });
      } else if (o.ipo) {
        items.push({ id: `o:${o.id}`, at: o.filledAt, kind: "사전 예매", title: "사전 예매 배정", body: `${title} ${o.qty}주 · 예매가 ${won(o.fillPrice!)}`, href: `/listing/${o.listingId}`, tone: "up" });
      } else if (o.type !== "market") {
        const buy = o.side === "buy";
        items.push({
          id: `o:${o.id}`,
          at: o.filledAt,
          kind: "거래",
          title: `${o.type === "stop" ? "예약" : "가격 지정"} 주문 완료`,
          body: `${title} ${o.qty}주 ${buy ? "투자" : "회수"} · 1주 ${won(o.fillPrice!)}`,
          href: `/listing/${o.listingId}`,
          tone: buy ? "up" : "down",
        });
      }
    }
    for (const d of dividends) {
      items.push({ id: `v:${d.key}`, at: d.at, kind: "보너스", title: `흥행 보너스 ${won(d.perShare * d.qty)}`, body: `${d.title} · ${d.reason}`, href: "/portfolio", tone: "up" });
    }

    // 이벤트
    for (const [id, at] of Object.entries(badges)) {
      const b = badgeOf(id);
      if (b) items.push({ id: `b:${id}`, at, kind: "업적", title: `${b.icon} ${b.name} 달성`, body: b.desc, href: "/events", tone: "up" });
    }
    for (const p of predictions) {
      if (!p.result || !p.settledAt) continue;
      const win = p.result === "win";
      items.push({
        id: `p:${p.qid}`,
        at: p.settledAt,
        kind: "예측",
        title: win ? `흥행 예측 적중 · 상금 ${won(p.reward)}` : "흥행 예측이 빗나갔어요",
        body: `${p.date.slice(5).replace("-", "/")} ${p.category} 1위 예측: ${p.pick}${!win && p.answer ? ` (1위 ${p.answer})` : ""}`,
        href: "/events",
        tone: win ? "up" : "neutral",
      });
    }

    for (const t of tickets ?? []) {
      if (!t.reply || !t.repliedAt) continue;
      items.push({ id: `s:${t.id}:${t.repliedAt}`, at: t.repliedAt, kind: "고객센터", title: `${KIND_LABEL[t.kind]}에 답변이 달렸어요`, body: t.title, href: "/support", tone: "neutral" });
    }

    return items
      .filter((i) => i.at >= since && i.at <= openedAt + 86400000)
      .sort((a, b) => b.at - a.at)
      .slice(0, MAX);
  }, [listings, orders, dividends, alerts, notices, badges, predictions, watch, tickets, openedAt]);
}

// ── 어디까지 봤는지 (이 브라우저) ──

function readSeen(): number {
  try {
    return Number(localStorage.getItem(SEEN_KEY)) || 0;
  } catch {
    return 0;
  }
}

function subscribeSeen(onChange: () => void) {
  window.addEventListener(SEEN_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(SEEN_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function useAlertsSeen(): [number, (at: number) => void] {
  const seen = useSyncExternalStore(subscribeSeen, readSeen, () => Number.POSITIVE_INFINITY);
  const mark = useCallback((at: number) => {
    try {
      if (at <= readSeen()) return;
      localStorage.setItem(SEEN_KEY, String(at));
    } catch {}
    window.dispatchEvent(new Event(SEEN_EVENT));
  }, []);
  return [seen, mark];
}
