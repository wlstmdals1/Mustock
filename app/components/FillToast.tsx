"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BellRing, Coins, Medal, PartyPopper, Sparkles, Ticket } from "lucide-react";
import { FillTicket } from "./FillTicket";
import { CurtainCall } from "./CurtainCall";
import { LevelUp } from "./LevelUp";
import { CardToast, isBigCardNews } from "./CardToast";
import { useMarket } from "@/app/lib/market";
import { badgeOf } from "@/app/lib/badges";
import { won } from "@/app/lib/format";
import { IPO_OFFER, rateText } from "@/app/lib/orders";
import { CARD_NAME } from "@/app/lib/cards";

const SHOW_MS = 5000;
const LATER_MS = 1500; // 레벨 업·카드 창은 체결 티켓을 먼저 보여 주고 조금 뒤에

// 가격 지정(지정가)·조건 주문이 시세에 닿아 자동 체결되면 어느 화면에서든 티켓으로 알려준다.
// 상장 폐지 정산(커튼콜 창)·공모주 배정·목표가·흥행 배당·흥행 예측 결과·새 업적도 알려준다 (이 순서로 하나씩, 직접 닫을 때까지)
export function FillToast() {
  const { lastFill, lastSettled, lastAllotted, lastDividends, lastFired, lastBadges, lastPredictions, lastLevelUp, lastCards, cards, listings } = useMarket();
  // 닫은 창은 모두 기억한다 (하나만 기억하면 다른 창을 닫을 때 앞에서 닫은 창이 다시 떴다 — 레벨 업 창과 카드 창이 번갈아 끝없이)
  const [gone, setGone] = useState<Set<string>>(() => new Set());
  const dismiss = (key: string) => setGone((s) => new Set(s).add(key));
  const isGone = (key: string) => gone.has(key);
  // 조금 뒤에 띄울 창 중 띄워도 되는 것
  const [due, setDue] = useState<Set<string>>(() => new Set());

  const levelKey = lastLevelUp ? `lv:${lastLevelUp.to}` : "";
  const cardsKey = lastCards.map((c) => `${c.listingId}:${c.kind}`).join(",");
  const bigCards = cardsKey !== "" && isBigCardNews(lastCards, cards);

  useEffect(() => {
    if (!lastFill) return;
    const t = setTimeout(() => dismiss(lastFill.id), SHOW_MS);
    return () => clearTimeout(t);
  }, [lastFill]);

  // A석만 받은 작은 알림: 앞의 창(커튼콜·레벨 업·체결 티켓)이 다 지나가 실제로 보인 때부터 6초 뒤 저절로 닫힌다.
  // 마우스를 올려 두거나 초점이 안에 있으면 기다린다 (링크를 누르러 가는 중에 사라지지 않게)
  const [hold, setHold] = useState(false);
  const settledUp = lastSettled.length > 0 && !isGone(lastSettled.map((o) => o.id).join(","));
  const levelUp = !!lastLevelUp && due.has(levelKey) && !isGone(levelKey);
  const ticketUp = !!lastFill && !isGone(lastFill.id);
  const smallCardUp = !!cardsKey && !bigCards && due.has(cardsKey) && !isGone(cardsKey) && !ticketUp && !settledUp && !levelUp;
  useEffect(() => {
    if (!smallCardUp || hold) return;
    const t = setTimeout(() => dismiss(cardsKey), SHOW_MS + 1000);
    return () => clearTimeout(t);
  }, [smallCardUp, hold, cardsKey]);

  useEffect(() => {
    const keys = [levelKey, cardsKey].filter(Boolean);
    if (!keys.length) return;
    const t = setTimeout(() => setDue((s) => new Set([...s, ...keys])), LATER_MS);
    return () => clearTimeout(t);
  }, [levelKey, cardsKey]);

  const settledKey = lastSettled.map((o) => o.id).join(",");
  if (settledKey && !isGone(settledKey)) {
    return <CurtainCall orders={lastSettled} onClose={() => dismiss(settledKey)} />;
  }

  // 레벨 업 (직접 닫을 때까지)
  if (lastLevelUp && due.has(levelKey) && !isGone(levelKey)) {
    return <LevelUp up={lastLevelUp} onClose={() => dismiss(levelKey)} />;
  }

  // 새 포스터 카드: 가격 지정 체결 티켓이 떠 있으면 다 보인 뒤에 (티켓을 덮지 않게)
  if (cardsKey && due.has(cardsKey) && !isGone(cardsKey) && !ticketUp) {
    // S석 이상·세트 완성: 가운데 창 (직접 닫을 때까지)
    if (bigCards) return <CardToast cards={lastCards} onClose={() => dismiss(cardsKey)} />;
    // A석만: 화면을 막지 않는 작은 알림 (초점도 가져가지 않는다)
    const byId = new Map(listings.map((l) => [l.id, l]));
    return (
      <div
        role="status"
        onMouseEnter={() => setHold(true)}
        onMouseLeave={() => setHold(false)}
        onFocus={() => setHold(true)}
        onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setHold(false)}
        className="fixed left-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 rounded-2xl border border-foreground/10 bg-background p-4 shadow-2xl"
        style={{ bottom: "calc(env(safe-area-inset-bottom, 0px) + 96px)" }}
      >
        <div className="flex items-start gap-3">
          <Ticket className="mt-0.5 h-5 w-5 shrink-0 text-muted" aria-hidden />
          <div className="min-w-0 flex-1 text-sm">
            <p className="font-semibold">
              {CARD_NAME.normal} 포스터 카드{lastCards.length > 1 ? ` ${lastCards.length}장을` : "를"} 받았어요
            </p>
            <p className="mt-0.5 truncate text-muted">{lastCards.map((c) => byId.get(c.listingId)?.title ?? c.title ?? "작품").join(", ")}</p>
            <Link href="/portfolio/collection#cards" onClick={() => dismiss(cardsKey)} className="mt-1 inline-block text-xs font-semibold text-foreground underline underline-offset-2">
              앨범 보기
            </Link>
          </div>
          <button type="button" onClick={() => dismiss(cardsKey)} className="hit-44 text-xs text-muted hover:text-foreground">
            닫기
          </button>
        </div>
      </div>
    );
  }

  // 공모주 배정 결과 (직접 닫을 때까지)
  const allottedKey = lastAllotted.map((s) => `${s.listingId}:${s.at}`).join(",");
  if (allottedKey && !isGone(allottedKey)) {
    return (
      <div
        role="status"
        className="fixed left-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 rounded-2xl border border-foreground/10 bg-background p-4 shadow-2xl"
        style={{ bottom: "calc(env(safe-area-inset-bottom, 0px) + 96px)" }}
      >
        <div className="flex items-start gap-3">
          <PartyPopper className="mt-0.5 h-5 w-5 shrink-0 text-up" />
          <div className="min-w-0 flex-1 text-sm">
            <p className="font-semibold">사전 예매한 지분이 배정됐어요</p>
            {lastAllotted.map((s) => (
              <p key={s.listingId} className="mt-0.5 text-muted">
                <Link href={`/listing/${s.listingId}`} className="font-medium text-foreground hover:underline">
                  {s.title}
                </Link>{" "}
                {s.allotted}주 (예매 {s.qty}주 · {rateText((s.rate ?? 0) * IPO_OFFER)})
              </p>
            ))}
            <p className="mt-1 text-xs text-muted">배정받지 못한 예매금은 돌려받았어요.</p>
          </div>
          <button type="button" onClick={() => dismiss(allottedKey)} className="text-xs text-muted hover:text-foreground">
            닫기
          </button>
        </div>
      </div>
    );
  }

  // 목표가 알림 (직접 닫을 때까지)
  const firedKey = lastFired.map((a) => a.id).join(",");
  if (firedKey && !isGone(firedKey)) {
    return (
      <div
        role="status"
        className="fixed left-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 rounded-2xl border border-amber-500/30 bg-background p-4 shadow-2xl"
        style={{ bottom: "calc(env(safe-area-inset-bottom, 0px) + 96px)" }}
      >
        <div className="flex items-start gap-3">
          <BellRing className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
          <div className="min-w-0 flex-1 text-sm">
            <p className="font-semibold">알림 가격에 닿았어요</p>
            {lastFired.map((a) => (
              <p key={a.id} className="mt-0.5 text-muted">
                <Link href={`/listing/${a.listingId}`} className="font-medium text-foreground hover:underline">
                  {a.title}
                </Link>{" "}
                {won(a.price)} {a.when === "above" ? "이상" : "이하"} · 지금 {won(a.hitPrice ?? a.price)}
              </p>
            ))}
          </div>
          <button type="button" onClick={() => dismiss(firedKey)} className="text-xs text-muted hover:text-foreground">
            닫기
          </button>
        </div>
      </div>
    );
  }

  // 흥행 배당 (직접 닫을 때까지)
  const dividendKey = lastDividends.map((d) => d.key).join(",");
  if (dividendKey && !isGone(dividendKey)) {
    const sum = lastDividends.reduce((s, d) => s + d.perShare * d.qty, 0);
    return (
      <div
        role="status"
        className="fixed left-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 rounded-2xl border border-foreground/10 bg-background p-4 shadow-2xl"
        style={{ bottom: "calc(env(safe-area-inset-bottom, 0px) + 96px)" }}
      >
        <div className="flex items-start gap-3">
          <Coins className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
          <div className="min-w-0 flex-1 text-sm">
            <p className="font-semibold">흥행 보너스 {won(sum)}이 들어왔어요</p>
            {lastDividends.map((d) => (
              <p key={d.key} className="mt-0.5 text-muted">
                <Link href={`/listing/${d.listingId}`} className="font-medium text-foreground hover:underline">
                  {d.title}
                </Link>{" "}
                {d.reason} · 1주당 {won(d.perShare)} × {d.qty}주
              </p>
            ))}
          </div>
          <button type="button" onClick={() => dismiss(dividendKey)} className="text-xs text-muted hover:text-foreground">
            닫기
          </button>
        </div>
      </div>
    );
  }

  // 흥행 예측 결과 (직접 닫을 때까지)
  const predictKey = lastPredictions.map((p) => `${p.qid}:${p.settledAt}`).join(",");
  if (predictKey && !isGone(predictKey)) {
    const wins = lastPredictions.filter((p) => p.result === "win");
    const prize = wins.reduce((s, p) => s + p.reward, 0);
    return (
      <div
        role="status"
        className="fixed left-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 rounded-2xl border border-foreground/10 bg-background p-4 shadow-2xl"
        style={{ bottom: "calc(env(safe-area-inset-bottom, 0px) + 96px)" }}
      >
        <div className="flex items-start gap-3">
          <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
          <div className="min-w-0 flex-1 text-sm">
            <p className="font-semibold">{wins.length ? `흥행 예측 적중! 상금 ${won(prize)}` : "흥행 예측 결과가 나왔어요"}</p>
            {lastPredictions.map((p) => (
              <p key={p.qid} className="mt-0.5 text-muted">
                {p.result === "win" ? "✅" : "❌"} {p.category} {p.date.slice(5).replace("-", "/")} · {p.pick}
                {p.result === "lose" && p.answer && ` (1위 ${p.answer})`}
              </p>
            ))}
            <Link href="/events" className="mt-1 inline-block text-xs font-medium text-foreground hover:underline">
              이벤트에서 보기
            </Link>
          </div>
          <button type="button" onClick={() => dismiss(predictKey)} className="text-xs text-muted hover:text-foreground">
            닫기
          </button>
        </div>
      </div>
    );
  }

  // 새 업적 (직접 닫을 때까지)
  const badgeKey = lastBadges.join(",");
  if (badgeKey && !isGone(badgeKey)) {
    return (
      <div
        role="status"
        className="fixed left-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 rounded-2xl border border-amber-500/30 bg-background p-4 shadow-2xl"
        style={{ bottom: "calc(env(safe-area-inset-bottom, 0px) + 96px)" }}
      >
        <div className="flex items-start gap-3">
          <Medal className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
          <div className="min-w-0 flex-1 text-sm">
            <p className="font-semibold">새 업적을 달성했어요</p>
            {lastBadges.map((id) => {
              const b = badgeOf(id);
              return b ? (
                <p key={id} className="mt-0.5 text-muted">
                  <b.icon className="mr-1 inline h-4 w-4 align-[-3px] text-amber-500" aria-hidden />
                  <span className="font-medium text-foreground">{b.name}</span> · {b.desc}
                </p>
              ) : null;
            })}
            <Link href="/events" className="mt-1 inline-block text-xs font-medium text-foreground hover:underline">
              업적 모두 보기
            </Link>
          </div>
          <button type="button" onClick={() => dismiss(badgeKey)} className="text-xs text-muted hover:text-foreground">
            닫기
          </button>
        </div>
      </div>
    );
  }

  if (!lastFill || isGone(lastFill.id)) return null;

  return (
    <div
      className="fixed left-1/2 z-50 w-80 max-w-[calc(100%-2rem)] -translate-x-1/2"
      style={{ bottom: "calc(env(safe-area-inset-bottom, 0px) + 96px)" }}
    >
      {/* 투자 체결은 티켓 없이 글 카드, 회수 체결은 꼬리표가 뜯기는 표 */}
      {lastFill.side === "buy" ? (
        <div role="status" className="flex items-center gap-2 rounded-xl border border-foreground/10 bg-background p-3 text-sm shadow-lg">
          <span className="min-w-0 flex-1">
            <span className="font-bold text-up">투자 완료</span>{" "}
            <span className="font-semibold">{listings.find((l) => l.id === lastFill.listingId)?.title ?? lastFill.title ?? "작품"}</span>
            <span className="tabular-nums text-muted"> · {lastFill.qty.toLocaleString("ko-KR")}주 · 1주 {won(lastFill.fillPrice!)}</span>
          </span>
          <button type="button" onClick={() => dismiss(lastFill.id)} aria-label="거래 알림 닫기" className="hit-44 shrink-0 rounded-md p-1 text-muted hover:text-foreground">
            ✕
          </button>
        </div>
      ) : (
        <FillTicket
          order={lastFill}
          listing={listings.find((l) => l.id === lastFill.listingId)}
          link
          onClose={() => dismiss(lastFill.id)}
        />
      )}
    </div>
  );
}
