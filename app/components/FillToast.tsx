"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BellRing, CheckCircle2, Coins, Medal, PartyPopper, Sparkles, TriangleAlert } from "lucide-react";
import { useMarket } from "@/app/lib/market";
import { badgeOf } from "@/app/lib/badges";
import { won } from "@/app/lib/format";
import { IPO_OFFER, rateText } from "@/app/lib/orders";

const SHOW_MS = 5000;

// 가격 지정(지정가)·조건 주문이 시세에 닿아 자동 체결되면 어느 화면에서든 알려준다.
// 상장 폐지 정산·공모주 배정·목표가·흥행 배당·흥행 예측 결과·새 업적도 알려준다 (이 순서로 하나씩, 직접 닫을 때까지)
export function FillToast() {
  const { lastFill, lastSettled, lastAllotted, lastDividends, lastFired, lastBadges, lastPredictions, listings } = useMarket();
  const [dismissed, setDismissed] = useState<string | null>(null);

  useEffect(() => {
    if (!lastFill) return;
    const t = setTimeout(() => setDismissed(lastFill.id), SHOW_MS);
    return () => clearTimeout(t);
  }, [lastFill]);

  const settledKey = lastSettled.map((o) => o.id).join(",");
  if (settledKey && settledKey !== dismissed) {
    const amount = lastSettled.reduce((s, o) => s + o.fillPrice! * o.qty, 0);
    return (
      <div
        role="status"
        className="fixed left-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 rounded-2xl border border-amber-500/30 bg-background p-4 shadow-2xl"
        style={{ bottom: "calc(env(safe-area-inset-bottom, 0px) + 96px)" }}
      >
        <div className="flex items-start gap-3">
          <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div className="min-w-0 flex-1 text-sm">
            <p className="font-semibold">상장 폐지된 작품을 정산했어요</p>
            <p className="mt-0.5 text-muted">
              {lastSettled.map((o) => o.title ?? "작품").join(", ")} · 마지막 가치로 {won(amount)} 회수
            </p>
            <Link href="/portfolio" className="mt-1 inline-block text-xs font-medium text-foreground hover:underline">
              내 계좌에서 보기
            </Link>
          </div>
          <button type="button" onClick={() => setDismissed(settledKey)} className="text-xs text-muted hover:text-foreground">
            닫기
          </button>
        </div>
      </div>
    );
  }

  // 공모주 배정 결과 (직접 닫을 때까지)
  const allottedKey = lastAllotted.map((s) => `${s.listingId}:${s.at}`).join(",");
  if (allottedKey && allottedKey !== dismissed) {
    return (
      <div
        role="status"
        className="fixed left-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 rounded-2xl border border-foreground/10 bg-background p-4 shadow-2xl"
        style={{ bottom: "calc(env(safe-area-inset-bottom, 0px) + 96px)" }}
      >
        <div className="flex items-start gap-3">
          <PartyPopper className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
          <div className="min-w-0 flex-1 text-sm">
            <p className="font-semibold">공모주가 배정됐어요</p>
            {lastAllotted.map((s) => (
              <p key={s.listingId} className="mt-0.5 text-muted">
                <Link href={`/listing/${s.listingId}`} className="font-medium text-foreground hover:underline">
                  {s.title}
                </Link>{" "}
                {s.allotted}주 (청약 {s.qty}주 · 경쟁률 {rateText((s.rate ?? 0) * IPO_OFFER)})
              </p>
            ))}
            <p className="mt-1 text-xs text-muted">배정받지 못한 청약금은 돌려받았어요.</p>
          </div>
          <button type="button" onClick={() => setDismissed(allottedKey)} className="text-xs text-muted hover:text-foreground">
            닫기
          </button>
        </div>
      </div>
    );
  }

  // 목표가 알림 (직접 닫을 때까지)
  const firedKey = lastFired.map((a) => a.id).join(",");
  if (firedKey && firedKey !== dismissed) {
    return (
      <div
        role="status"
        className="fixed left-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 rounded-2xl border border-amber-500/30 bg-background p-4 shadow-2xl"
        style={{ bottom: "calc(env(safe-area-inset-bottom, 0px) + 96px)" }}
      >
        <div className="flex items-start gap-3">
          <BellRing className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
          <div className="min-w-0 flex-1 text-sm">
            <p className="font-semibold">목표가에 닿았어요</p>
            {lastFired.map((a) => (
              <p key={a.id} className="mt-0.5 text-muted">
                <Link href={`/listing/${a.listingId}`} className="font-medium text-foreground hover:underline">
                  {a.title}
                </Link>{" "}
                {won(a.price)} {a.when === "above" ? "이상" : "이하"} · 지금 {won(a.hitPrice ?? a.price)}
              </p>
            ))}
          </div>
          <button type="button" onClick={() => setDismissed(firedKey)} className="text-xs text-muted hover:text-foreground">
            닫기
          </button>
        </div>
      </div>
    );
  }

  // 흥행 배당 (직접 닫을 때까지)
  const dividendKey = lastDividends.map((d) => d.key).join(",");
  if (dividendKey && dividendKey !== dismissed) {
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
            <p className="font-semibold">흥행 배당금 {won(sum)}이 들어왔어요</p>
            {lastDividends.map((d) => (
              <p key={d.key} className="mt-0.5 text-muted">
                <Link href={`/listing/${d.listingId}`} className="font-medium text-foreground hover:underline">
                  {d.title}
                </Link>{" "}
                {d.reason} · 1주당 {won(d.perShare)} × {d.qty}주
              </p>
            ))}
          </div>
          <button type="button" onClick={() => setDismissed(dividendKey)} className="text-xs text-muted hover:text-foreground">
            닫기
          </button>
        </div>
      </div>
    );
  }

  // 흥행 예측 결과 (직접 닫을 때까지)
  const predictKey = lastPredictions.map((p) => `${p.qid}:${p.settledAt}`).join(",");
  if (predictKey && predictKey !== dismissed) {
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
          <button type="button" onClick={() => setDismissed(predictKey)} className="text-xs text-muted hover:text-foreground">
            닫기
          </button>
        </div>
      </div>
    );
  }

  // 새 업적 (직접 닫을 때까지)
  const badgeKey = lastBadges.join(",");
  if (badgeKey && badgeKey !== dismissed) {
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
                  {b.icon} <span className="font-medium text-foreground">{b.name}</span> · {b.desc}
                </p>
              ) : null;
            })}
            <Link href="/events" className="mt-1 inline-block text-xs font-medium text-foreground hover:underline">
              업적 모두 보기
            </Link>
          </div>
          <button type="button" onClick={() => setDismissed(badgeKey)} className="text-xs text-muted hover:text-foreground">
            닫기
          </button>
        </div>
      </div>
    );
  }

  if (!lastFill || lastFill.id === dismissed) return null;
  const title = listings.find((l) => l.id === lastFill.listingId)?.title ?? "작품";
  const buy = lastFill.side === "buy";

  return (
    <div
      role="status"
      className="fixed left-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 rounded-2xl border border-foreground/10 bg-background p-4 shadow-2xl"
      style={{ bottom: "calc(env(safe-area-inset-bottom, 0px) + 96px)" }}
    >
      <div className="flex items-start gap-3">
        <CheckCircle2 className={`mt-0.5 h-5 w-5 shrink-0 ${buy ? "text-red-600" : "text-blue-600"}`} />
        <div className="min-w-0 flex-1 text-sm">
          <p className="font-semibold">{lastFill.type === "stop" ? "조건" : "가격 지정"} 주문이 체결됐어요</p>
          <p className="mt-0.5 text-muted">
            <Link href={`/listing/${lastFill.listingId}`} className="font-medium text-foreground hover:underline">
              {title}
            </Link>{" "}
            {lastFill.qty}주 {buy ? "투자" : "회수"} · 1주 {won(lastFill.fillPrice!)}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setDismissed(lastFill.id)}
          className="text-xs text-muted hover:text-foreground"
        >
          닫기
        </button>
      </div>
    </div>
  );
}
