"use client";

import { useState } from "react";
import { daysToListing, type Listing } from "@/app/lib/data";
import { useIpoDemand } from "@/app/lib/ipo";
import { IPO_OFFER, rateText } from "@/app/lib/orders";
import { groupDigits, won } from "@/app/lib/format";

// 개봉·개막 전 작품: 아직 거래가 없어 차트가 점 하나뿐이라, 그 자리에 사전 예매 무대 —
// 언제 막이 오르는지(D-n), 지금까지 예매가 얼마나 몰렸는지, 배정은 어떻게 되는지
export function PresaleStage({ listing }: { listing: Listing }) {
  const demand = useIpoDemand(listing.id);
  const [openedAt] = useState(() => Date.now());
  const dday = daysToListing(listing) ?? 0;
  const verb = listing.category === "영화" ? "개봉" : "개막";
  const date = new Date(openedAt + dday * 86400000).toLocaleDateString("ko-KR", { month: "long", day: "numeric", timeZone: "Asia/Seoul" });
  const total = demand?.total ?? 0;
  const people = demand?.people ?? 0;
  const fill = Math.min(1, total / IPO_OFFER);

  return (
    <section aria-labelledby="presale-title" className="relative flex flex-col overflow-hidden rounded-2xl border border-foreground/10 p-5 @3xl:p-6">
      <span aria-hidden className="curtain-valance absolute inset-x-0 top-0 h-2" />
      <h2 id="presale-title" className="mt-1 text-sm font-semibold text-muted">
        {verb}까지
      </h2>
      <p className="mt-1 text-4xl font-bold tabular-nums tracking-tight">D-{dday}</p>
      <p className="mt-1 text-sm text-muted">
        {date} {verb}일부터 거래가 시작돼요. 그 전까지는 예매가 {won(listing.basePrice)}으로 사전 예매할 수 있어요.
      </p>

      {/* 아직 아무도 신청하지 않았으면 빈 막대 대신 아래 3단계 설명이 바로 온다 (빈 곳을 앞세우지 않게) */}
      {total > 0 && (
      <div className="mt-6">
        <div className="flex items-baseline justify-between gap-3 text-sm">
          <span className="font-semibold">사전 예매 현황</span>
          <span className="tabular-nums text-muted">
            {groupDigits(total)}주 / 물량 {groupDigits(IPO_OFFER)}주
          </span>
        </div>
        <div
          role="meter"
          aria-label="예매 물량 대비 신청"
          aria-valuemin={0}
          aria-valuemax={IPO_OFFER}
          aria-valuenow={Math.min(total, IPO_OFFER)}
          className="mt-2 h-2 overflow-hidden rounded-full bg-foreground/10"
        >
          <div className="h-full rounded-full bg-foreground/70" style={{ width: `${fill * 100}%` }} />
        </div>
        {people > 0 && (
          <p className="mt-2 text-sm text-muted">
            {groupDigits(people)}명이 신청했어요 · {rateText(total)}
          </p>
        )}
      </div>
      )}

      <ol className="mt-6 flex flex-col gap-2 border-t border-foreground/10 pt-4 text-sm leading-relaxed text-muted">
        <li>
          <span className="font-semibold text-foreground">1.</span> {verb} 전날까지 신청해요. 예매금은 그동안 묶여 있어요.
        </li>
        <li>
          <span className="font-semibold text-foreground">2.</span> {verb}일에 신청이 물량보다 많으면 신청한 만큼 나눠 배정해요 (최소 1주).
        </li>
        <li>
          <span className="font-semibold text-foreground">3.</span> 배정받은 뒤부터는 흥행에 따라 가치가 오르내려요.
        </li>
      </ol>
    </section>
  );
}
