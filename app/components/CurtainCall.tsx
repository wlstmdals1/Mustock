"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import type { Order } from "@/app/lib/orders";
import { signed, won } from "@/app/lib/format";
import { signClass } from "./ChangeBadge";
import { Sheet } from "./OrderBar";

// 커튼콜: 보유한 작품이 막을 내려 상장 폐지 정산되면, 막이 다시 열리며 그 작품과 함께한 결과를 보여 준다.
// 잃은 사람에게 축하는 놀림이라 문구는 담담하게, 숫자만 정직하게. 예전 정산(평균 단가를 적기 전)은 손익 없이 회수 금액만
export function CurtainCall({ orders, onClose }: { orders: Order[]; onClose: () => void }) {
  const [i, setI] = useState(0);
  const o = orders[Math.min(i, orders.length - 1)];
  if (!o) return null;
  const price = o.fillPrice!;
  const title = o.title ?? "상장 폐지된 작품";
  const pl = o.avg !== undefined ? (price - o.avg) * o.qty : undefined;
  const rate = o.avg ? Math.round(((price - o.avg) / o.avg) * 1000) / 10 || 0 : undefined; // -0.0% 대신 0.0%
  const days = o.since && o.filledAt ? Math.max(1, Math.ceil((o.filledAt - o.since) / 86400000)) : undefined;

  return (
    <Sheet label="커튼콜" onClose={onClose} center>
      <div className="relative overflow-hidden rounded-2xl border border-foreground/10 bg-background">
        {/* 막: 처음에 닫혀 있다가 양옆으로 열린다. 움직임 줄이기를 켜면 처음부터 열려 있다 (globals.css) */}
        <span aria-hidden className="curtain curtain-l" />
        <span aria-hidden className="curtain curtain-r" />
        <span aria-hidden className="curtain-valance absolute inset-x-0 top-0 h-2.5" />

        <button
          type="button"
          onClick={onClose}
          aria-label="커튼콜 닫기"
          className="absolute right-2 top-4 z-[1] rounded-lg p-2 text-muted hover:text-foreground"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex flex-col items-center px-6 pb-6 pt-9 text-center">
          {o.poster ? (
            // eslint-disable-next-line @next/next/no-img-element -- 외부(TMDB·KOPIS) 포스터 한 장
            <img src={o.poster} alt="" className="h-36 w-24 rounded-lg bg-foreground/[0.06] object-cover shadow-lg" />
          ) : (
            <span aria-hidden className="flex h-36 w-24 items-center justify-center rounded-lg bg-foreground/[0.06] text-3xl font-bold text-muted">
              {title.slice(0, 1)}
            </span>
          )}
          <h2 className="mt-4 text-balance text-xl font-bold">{title}</h2>
          <p className="mt-1 text-sm text-muted">
            막을 내렸어요{days ? ` · 함께한 지 ${days}일` : ""}
          </p>

          {pl !== undefined && (
            <p className={`mt-5 text-3xl font-bold tabular-nums tracking-tight ${signClass(pl)}`}>
              {signed(pl)}원
              <span className="ml-2 text-base font-semibold">
                {rate! > 0 ? "+" : ""}
                {rate!.toFixed(1)}%
              </span>
            </p>
          )}

          <dl className="mt-5 grid w-full grid-cols-2 gap-x-4 gap-y-3 rounded-xl bg-foreground/[0.04] p-4 text-left text-sm">
            {o.avg !== undefined && (
              <div>
                <dt className="text-xs text-muted">평균 투자가</dt>
                <dd className="mt-0.5 font-semibold tabular-nums">{won(o.avg)}</dd>
              </div>
            )}
            <div>
              <dt className="text-xs text-muted">마지막 가치</dt>
              <dd className="mt-0.5 font-semibold tabular-nums">{won(price)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">지분</dt>
              <dd className="mt-0.5 font-semibold tabular-nums">{o.qty}주</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">회수 금액</dt>
              <dd className="mt-0.5 font-semibold tabular-nums">{won(price * o.qty)}</dd>
            </div>
          </dl>
          <p className="mt-2 text-xs text-muted">마지막 가치로 전량 회수해서 투자 가능 금액에 넣었어요.</p>

          {orders.length > 1 && (
            <div className="mt-4 flex items-center gap-3 text-sm">
              <button
                type="button"
                onClick={() => setI(i - 1)}
                disabled={i === 0}
                aria-label="이전 작품"
                className="rounded-lg p-2 text-muted hover:text-foreground disabled:opacity-40"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <span className="tabular-nums text-muted">
                {i + 1} / {orders.length}
              </span>
              <button
                type="button"
                onClick={() => setI(i + 1)}
                disabled={i === orders.length - 1}
                aria-label="다음 작품"
                className="rounded-lg p-2 text-muted hover:text-foreground disabled:opacity-40"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
          )}

          <div className="mt-5 grid w-full grid-cols-2 gap-2">
            <Link href="/portfolio" onClick={onClose} className="rounded-xl bg-foreground/[0.06] py-3 text-sm font-semibold hover:bg-foreground/[0.1]">
              내 계좌에서 보기
            </Link>
            <Link href="/explore" onClick={onClose} className="rounded-xl bg-accent py-3 text-sm font-semibold text-background hover:opacity-90">
              다른 작품 둘러보기
            </Link>
          </div>
        </div>
      </div>
    </Sheet>
  );
}
