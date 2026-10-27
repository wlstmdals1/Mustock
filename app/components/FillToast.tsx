"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { useMarket } from "@/app/lib/market";
import { won } from "@/app/lib/format";

const SHOW_MS = 5000;

// 가격 지정(지정가)·조건 주문이 시세에 닿아 자동 체결되면 어느 화면에서든 알려준다
export function FillToast() {
  const { lastFill, listings } = useMarket();
  const [dismissed, setDismissed] = useState<string | null>(null);

  useEffect(() => {
    if (!lastFill) return;
    const t = setTimeout(() => setDismissed(lastFill.id), SHOW_MS);
    return () => clearTimeout(t);
  }, [lastFill]);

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
