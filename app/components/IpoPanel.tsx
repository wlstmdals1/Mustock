"use client";

import { useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { CalendarClock, Minus, Plus } from "lucide-react";
import { useMarket } from "@/app/lib/market";
import { useAuth } from "@/app/lib/auth-context";
import { daysToListing } from "@/app/lib/data";
import { useIpoDemand } from "@/app/lib/ipo";
import { allotmentOf, IPO_MAX_QTY, IPO_OFFER, rateText } from "@/app/lib/orders";
import { groupDigits, won } from "@/app/lib/format";

// 사전 예매 (상장 전 작품의 주문 창 자리): 예매가에 예매 → 개봉·개막일에 경쟁률대로 배정, 남은 예매금은 돌려받는다
// controls: 제목 옆 버튼 (차트·호가 화면에서 창 닫기·추가)
export function IpoPanel({ id, controls }: { id: string; controls?: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { listings, cash, subs, subscribeIpo, cancelIpo } = useMarket();
  const { user, requestUnlock } = useAuth();
  const demand = useIpoDemand(id);
  const [qty, setQty] = useState(1); // 처음에는 1주 (10주면 시작 돈의 몇 %가 이유 없이 잡혀 있었다)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [openedAt] = useState(() => Date.now()); // 개봉·개막일 날짜 계산용

  const listing = listings.find((l) => l.id === id);
  const dday = listing && daysToListing(listing);
  if (!listing || dday === undefined) return null;

  const price = listing.basePrice;
  const mine = subs.find((s) => s.listingId === id && s.status === "open");
  // 지금까지 들어온 예매 (내 예매는 화면에서 바꾸는 중일 수 있어 따로 더한다)
  const others = Math.max(0, (demand?.total ?? 0) - (mine?.qty ?? 0));
  const total = others + (mine?.qty ?? 0);
  const maxQty = Math.min(IPO_MAX_QTY, Math.floor((cash + (mine ? mine.price * mine.qty : 0)) / price));
  const verb = listing.category === "영화" ? "개봉" : "개막";
  const openDate = new Date(openedAt + dday * 86400000).toLocaleDateString("ko-KR", { month: "long", day: "numeric", timeZone: "Asia/Seoul" });

  async function submit() {
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }
    if (!(await requestUnlock())) return;
    const r = subscribeIpo(id, qty);
    setMsg(r.ok ? { ok: true, text: `${groupDigits(qty)}주 예매했어요. ${verb}일에 배정 결과를 알려 드려요.` } : { ok: false, text: r.error ?? "예매하지 못했어요. 잠시 후 다시 시도해 주세요." });
  }

  return (
    <section id="order" tabIndex={-1} aria-label="사전 예매" className="group/panel flex scroll-mt-24 flex-col rounded-2xl border border-foreground/10 bg-background">
      <h2 className="sr-only">사전 예매</h2>
      <div className="flex items-center gap-1 border-b border-foreground/10 px-4 py-2.5">
        <span className="text-sm font-semibold">사전 예매</span>
        <span className="ml-1 flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-bold text-amber-600 dark:text-amber-400">
          <CalendarClock className="h-3.5 w-3.5" />
          {verb} D-{dday}
        </span>
        {controls}
      </div>

      <div className="flex flex-col gap-4 p-4">
        <dl className="grid grid-cols-2 gap-x-3 gap-y-2.5 text-sm">
          <div>
            <dt className="text-xs text-muted">예매가</dt>
            <dd className="font-bold tabular-nums">{won(price)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">예매 물량</dt>
            <dd className="font-bold tabular-nums">{groupDigits(IPO_OFFER)}주</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">신청 몰림</dt>
            <dd className="font-bold tabular-nums">
              {/* 아직 아무도 신청하지 않았으면 "- 0명" 대신 말로 */}
              {total > 0 ? rateText(total) : <span className="font-medium text-muted">아직 신청 없음</span>}
              {demand && demand.people > 0 && <span className="ml-1 text-xs font-normal text-muted">{groupDigits(demand.people)}명</span>}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted">{verb}일</dt>
            <dd className="font-bold">
              {openDate}
            </dd>
          </div>
        </dl>

        {mine ? (
          <div className="rounded-xl bg-foreground/[0.04] p-3 text-sm">
            <div className="flex items-baseline justify-between">
              <span className="font-semibold">내 예매</span>
              <span className="tabular-nums">
                {groupDigits(mine.qty)}주 · {won(mine.price * mine.qty)}
              </span>
            </div>
            <div className="mt-1 flex items-baseline justify-between text-muted">
              <span>지금 신청대로면 받는 양</span>
              <span className="font-semibold tabular-nums text-foreground">약 {groupDigits(allotmentOf(mine.qty, Math.max(total, mine.qty)))}주</span>
            </div>
            <button
              type="button"
              onClick={() => {
                cancelIpo(id);
                setMsg({ ok: true, text: "예매를 취소하고 예매금을 돌려받았어요." });
              }}
              className="mt-2 w-full rounded-lg border border-foreground/10 py-2 text-sm text-muted hover:text-foreground"
            >
              예매 취소
            </button>
          </div>
        ) : null}

        <div>
          <div className="mb-1.5 flex items-baseline justify-between text-sm">
            <span className="font-semibold">{mine ? "수량 바꾸기" : "몇 주 예매할까요"}</span>
            {user && <span className="text-xs text-muted">최대 {groupDigits(Math.max(0, maxQty))}주</span>}
          </div>
          <div className="flex items-center rounded-xl border border-foreground/15 has-[input:focus]:outline-2 has-[input:focus]:outline-offset-2 has-[input:focus]:outline-accent">
            <button type="button" aria-label="1주 빼기" onClick={() => setQty((q) => Math.max(1, q - 1))} className="p-3 text-muted hover:text-foreground">
              <Minus className="h-4 w-4" />
            </button>
            <input
              inputMode="numeric"
              value={groupDigits(qty)}
              onChange={(e) => setQty(Math.min(IPO_MAX_QTY, Math.max(1, Number(e.target.value.replace(/\D/g, "")) || 1)))}
              className="min-w-0 flex-1 bg-transparent text-center font-bold tabular-nums outline-none"
              aria-label="예매 수량"
            />
            <span className="text-sm text-muted">주</span>
            <button type="button" aria-label="1주 더하기" onClick={() => setQty((q) => Math.min(IPO_MAX_QTY, q + 1))} className="p-3 text-muted hover:text-foreground">
              <Plus className="h-4 w-4" />
            </button>
          </div>
          {user && maxQty > 0 && (
            <div className="mt-1.5 grid grid-cols-4 gap-1.5 text-xs">
              {[0.1, 0.25, 0.5, 1].map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setQty(Math.max(1, Math.floor(maxQty * f)))}
                  className="rounded-md bg-foreground/[0.05] py-1.5 text-muted hover:text-foreground"
                >
                  {f === 1 ? "최대" : `${f * 100}%`}
                </button>
              ))}
            </div>
          )}
          <div className="mt-3 flex items-baseline justify-between text-sm">
            <span className="text-muted">예매금</span>
            <span className="font-bold tabular-nums">{won(price * qty)}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={submit}
          disabled={!!user && (qty > maxQty || mine?.qty === qty)}
          className="rounded-xl bg-red-600 py-3 font-bold text-white hover:opacity-90 disabled:opacity-40"
        >
          {!user ? "로그인하고 예매하기" : mine ? `${groupDigits(qty)}주로 바꾸기` : `${groupDigits(qty)}주 예매하기`}
        </button>
        {msg && <p className={`text-sm ${msg.ok ? "text-good" : "text-danger"}`}>{msg.text}</p>}

        <p className="text-xs leading-relaxed text-muted">
          {/* 배정 방식은 왼쪽(폰은 위) 사전 예매 무대가 설명한다 — 여기서는 돈 이야기만 */}
          예매금은 {verb}일까지 묶여 있고, 배정받지 못한 만큼 돌려받아요.
        </p>
      </div>
    </section>
  );
}
