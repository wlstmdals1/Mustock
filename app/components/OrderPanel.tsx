"use client";

import { useState, type ReactNode } from "react";
import { TradePanel } from "./TradePanel";
import { IpoPanel } from "./IpoPanel";
import { useMarket } from "@/app/lib/market";
import { daysToListing } from "@/app/lib/data";
import { useAuth } from "@/app/lib/auth-context";

// 주문 창: 기본 주문(지금 가치로 몇 주)만. 가격 지정·빠른 주문(가격 사다리)·예약 주문(기준 가격에 닿으면 주문)은 뺐다 —
// 처음 온 사람에게 고를 것이 많았다. 이미 걸어 둔 예약 주문은 주문 내역(MyPanel '예약 주문')에서 보고 취소할 수 있고, 조건에 닿으면 그대로 체결된다
// controls: 오른쪽 위 버튼 (차트·호가 화면에서 창 닫기·추가)
export function OrderPanel({ id, controls }: { id: string; controls?: ReactNode }) {
  const { listings, orders } = useMarket();
  const { user } = useAuth();
  // 처음 보는 사람(로그인 전·아직 거래 안 함): 금액·슬라이더·비율 대신 '몇 주 → 투자하기'만. 아래 버튼으로 펼친다
  const [advanced, setAdvanced] = useState(false);
  const simple = !advanced && (!user || orders.length === 0);
  const listing = listings.find((l) => l.id === id);
  const dday = listing && daysToListing(listing);

  // 상장 전: 주문 대신 공모주 청약
  if (dday !== undefined) return <IpoPanel id={id} controls={controls} />;

  return (
    <section id="order" tabIndex={-1} aria-label="주문" className="group/panel relative scroll-mt-24 rounded-2xl border border-foreground/10 bg-background">
      <h2 className="sr-only">주문</h2>
      {/* 창 닫기·추가 버튼은 오른쪽 위에 겹쳐 띄운다 (아래 '투자하기'가 제목) */}
      {controls && <div className="absolute right-2 top-0 z-[1] flex h-11 items-center">{controls}</div>}
      <div>
        <TradePanel id={id} embedded simple={simple} />
        {simple && (
          <button
            type="button"
            onClick={() => setAdvanced(true)}
            className="w-full border-t border-foreground/10 px-4 py-3 text-left text-sm text-muted hover:text-foreground"
          >
            다른 주문 방식 보기 <span className="text-xs">(금액으로 · 비율로)</span>
          </button>
        )}
        {/* 펼쳐 본 처음 보는 사람은 다시 접을 수 있게 */}
        {advanced && (!user || orders.length === 0) && (
          <button
            type="button"
            onClick={() => setAdvanced(false)}
            className="w-full border-t border-foreground/10 px-4 py-3 text-left text-sm text-muted hover:text-foreground"
          >
            간단히 보기
          </button>
        )}
      </div>
    </section>
  );
}
