"use client";

import { useEffect, useRef, useState } from "react";
import { useKeepInView } from "@/app/lib/keep-in-view";
import { usePathname, useRouter } from "next/navigation";
import { BellPlus, BellRing, X } from "lucide-react";
import { useMarket } from "@/app/lib/market";
import { useAuth } from "@/app/lib/auth-context";
import { groupDigits, won } from "@/app/lib/format";
import { roundToStep } from "@/app/lib/orders";

// 🔔 목표가 알림: 가치가 정한 가격 이상/이하가 되면 알림함·브라우저 알림으로 알려 준다 (주문은 하지 않는다)
export function PriceAlertButton({ id }: { id: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user } = useAuth();
  const { lives, alerts, addPriceAlert, removePriceAlert } = useMarket();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  useKeepInView(panel, open);

  const price = lives[id]?.price ?? 0;
  const waiting = alerts.filter((a) => a.listingId === id && !a.triggeredAt);
  const target = Number(text.replace(/\D/g, ""));

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener("mousedown", onDown);
    return () => window.removeEventListener("mousedown", onDown);
  }, [open]);

  function toggle() {
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }
    if (!open) {
      setText(groupDigits(roundToStep(price * 1.05))); // 처음엔 지금보다 5% 위
      setMsg(null);
    }
    setOpen(!open);
  }

  function add() {
    const r = addPriceAlert(id, target);
    setMsg(r.ok ? { ok: true, text: `${won(target)} ${target > price ? "이상" : "이하"}이 되면 알려 드려요.` } : { ok: false, text: r.error ?? "알림을 걸지 못했어요. 잠시 후 다시 시도해 주세요." });
  }

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-label={waiting.length ? `가격 알림 ${waiting.length}개` : "가격 알림 걸기"}
        title={waiting.length ? `가격 알림 ${waiting.length}개` : "가격 알림 걸기"}
        className={`hit-44 flex h-9 items-center justify-center gap-1.5 rounded-xl bg-foreground/[0.06] px-3 hover:bg-foreground/[0.1] @min-[1000px]:w-9 @min-[1000px]:px-0 ${
          waiting.length ? "text-amber-500" : "text-muted hover:text-foreground"
        }`}
      >
        {waiting.length ? <BellRing className="h-4 w-4" /> : <BellPlus className="h-4 w-4" />}
        {/* 좁은 본문(폰)에서는 무슨 버튼인지 글자로 */}
        <span className="text-xs font-medium @min-[1000px]:hidden">알림</span>
      </button>

      {open && (
        <div ref={panel} className="absolute right-0 top-11 z-30 w-72 rounded-2xl border border-foreground/10 bg-background p-4 text-sm shadow-2xl">
          <p className="font-semibold">가격 알림</p>
          <p className="mt-0.5 text-xs text-muted">지금 {won(price)} · 이 가격에 닿으면 알려 드려요</p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              add();
            }}
            className="mt-3 flex gap-2"
          >
            <input
              inputMode="numeric"
              value={text}
              onChange={(e) => setText(groupDigits(Number(e.target.value.replace(/\D/g, "")) || 0))}
              aria-label="알림 가격"
              className="h-10 min-w-0 flex-1 rounded-lg border border-foreground/15 bg-transparent px-3 text-right font-semibold tabular-nums outline-none focus:border-foreground/40"
            />
            <button type="submit" disabled={!target} className="h-10 shrink-0 rounded-lg bg-foreground px-3 font-semibold text-background disabled:opacity-40">
              {target > price ? "이상" : "이하"} 알림
            </button>
          </form>
          <div className="mt-2 grid grid-cols-4 gap-1 text-xs">
            {[-10, -5, 5, 10].map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setText(groupDigits(roundToStep(price * (1 + p / 100))))}
                className={`rounded-md bg-foreground/[0.05] py-1.5 font-medium ${p > 0 ? "text-up" : "text-down"}`}
              >
                {p > 0 ? "+" : ""}
                {p}%
              </button>
            ))}
          </div>
          {msg && <p className={`mt-2 text-xs ${msg.ok ? "text-good" : "text-danger"}`}>{msg.text}</p>}

          {waiting.length > 0 && (
            <ul className="mt-3 divide-y divide-foreground/5 border-t border-foreground/10 pt-1">
              {waiting.map((a) => (
                <li key={a.id} className="flex items-center gap-2 py-1.5">
                  <span className={`text-xs font-semibold ${a.when === "above" ? "text-up" : "text-down"}`}>{a.when === "above" ? "이상" : "이하"}</span>
                  <span className="flex-1 tabular-nums">{won(a.price)}</span>
                  <button type="button" onClick={() => removePriceAlert(a.id)} aria-label="알림 지우기" className="text-muted hover:text-foreground">
                    <X className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
