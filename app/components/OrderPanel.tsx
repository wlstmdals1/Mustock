"use client";

import type { ReactNode } from "react";
import { TradePanel } from "./TradePanel";
import { IpoPanel } from "./IpoPanel";
import { useMarket } from "@/app/lib/market";
import { daysToListing } from "@/app/lib/data";

// 주문 창: 기본 주문(지금 가치로 몇 주)만. 가격 지정·빠른 주문(가격 사다리)·예약 주문(기준 가격에 닿으면 주문)은 뺐다 —
// 처음 온 사람에게 고를 것이 많았다. 이미 걸어 둔 예약 주문은 주문 내역(MyPanel '예약 주문')에서 보고 취소할 수 있고, 조건에 닿으면 그대로 체결된다.
// 넓은 화면 오른쪽 열에서 '왜 이 가치?'와 함께 스크롤 없이 보이게 짧게 (수량·금액 전환은 늘 보이고 '다른 주문 방식 보기' 줄은 없다)
// controls: 오른쪽 위 버튼 (차트·호가 화면에서 창 닫기·추가)
export function OrderPanel({ id, controls }: { id: string; controls?: ReactNode }) {
  const { listings } = useMarket();
  const listing = listings.find((l) => l.id === id);
  const dday = listing && daysToListing(listing);

  // 상장 전: 주문 대신 공모주 청약
  if (dday !== undefined) return <IpoPanel id={id} controls={controls} />;

  return (
    <section id="order" tabIndex={-1} aria-label="주문" className="group/panel relative scroll-mt-24 rounded-2xl border border-foreground/10 bg-background">
      <h2 className="sr-only">주문</h2>
      <TradePanel id={id} embedded controls={controls} />
    </section>
  );
}
