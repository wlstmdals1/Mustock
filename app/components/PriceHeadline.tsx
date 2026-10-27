"use client";

import { useMarket } from "@/app/lib/market";
import { won } from "@/app/lib/format";
import { ChangeBadge } from "./ChangeBadge";

export function PriceHeadline({ id }: { id: string }) {
  const { lives } = useMarket();
  const live = lives[id];
  return (
    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
      <span className="text-xl font-bold tabular-nums">{won(live.price)}</span>
      <span className="text-sm">
        <ChangeBadge current={live.price} base={live.prevClose} showAbs />
      </span>
    </div>
  );
}
