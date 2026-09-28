"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CATEGORIES, CATEGORY_COLOR, type Category } from "@/app/lib/data";
import { useMarket } from "@/app/lib/market";
import { won } from "@/app/lib/format";
import { Sparkline } from "./Sparkline";
import { ChangeBadge } from "./ChangeBadge";

type Filter = "전체" | Category;
type Sort = "change" | "price" | "name";

export function MarketBoard() {
  const { listings, lives, ready, live, fundamentals } = useMarket();
  const [filter, setFilter] = useState<Filter>("전체");
  const [sort, setSort] = useState<Sort>("change");
  const matched = Object.keys(fundamentals).length;

  const rows = useMemo(() => {
    const list = listings
      .filter((l) => filter === "전체" || l.category === filter)
      .map((l) => {
        const lv = lives[l.id];
        if (!lv) return null;
        const rate = ((lv.price - lv.prevClose) / lv.prevClose) * 100;
        return { l, live: lv, rate };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null);
    list.sort((a, b) => {
      if (sort === "change") return b.rate - a.rate;
      if (sort === "price") return b.live.price - a.live.price;
      return a.l.title.localeCompare(b.l.title, "ko");
    });
    return list;
  }, [listings, lives, filter, sort]);

  // 시장 요약(전체 평균 등락률)
  const avg = useMemo(() => {
    const all = listings
      .map((l) => lives[l.id])
      .filter(Boolean)
      .map((lv) => ((lv.price - lv.prevClose) / lv.prevClose) * 100);
    return all.length ? all.reduce((s, v) => s + v, 0) / all.length : 0;
  }, [listings, lives]);

  return (
    <div className="flex flex-col gap-4">
      {/* 마켓 요약 */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border border-foreground/10 bg-foreground/[0.02] px-4 py-3 text-sm">
        <span className="flex items-center gap-1.5">
          <span
            className={`inline-block h-2 w-2 rounded-full ${
              ready ? "bg-red-500 animate-pulse" : "bg-muted"
            }`}
          />
          {ready ? "LIVE" : "연결 중"}
        </span>
        <span className="text-muted">
          MUSTOCK 지수{" "}
          <span
            className={`font-semibold tabular-nums ${
              avg >= 0 ? "text-red-600" : "text-blue-600"
            }`}
          >
            {avg >= 0 ? "+" : ""}
            {avg.toFixed(2)}%
          </span>
        </span>
        <span className="text-muted">상장 종목 {listings.length}개</span>
        <span className="text-muted">
          {live ? (
            <>
              <span className="font-semibold text-green-600">실데이터 라이브</span>{" "}
              · 오늘 박스오피스 {matched}종목
            </>
          ) : (
            "시드 모드 (실데이터 미연동)"
          )}
        </span>
      </div>

      {/* 필터 바 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 rounded-full border border-foreground/10 p-1 text-sm">
          {(["전체", ...CATEGORIES] as Filter[]).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setFilter(c)}
              className={`rounded-full px-3 py-1 transition-colors ${
                filter === c
                  ? "bg-accent text-background"
                  : "text-muted hover:text-foreground"
              }`}
            >
              {c}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-sm text-muted">
          정렬
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as Sort)}
            className="rounded-md border border-foreground/10 bg-background px-2 py-1 text-foreground"
          >
            <option value="change">등락률순</option>
            <option value="price">가격순</option>
            <option value="name">이름순</option>
          </select>
        </label>
      </div>

      {/* 종목 리스트 */}
      <div className="overflow-hidden rounded-xl border border-foreground/10">
        <table className="w-full text-sm">
          <thead className="border-b border-foreground/10 bg-foreground/[0.02] text-muted">
            <tr>
              <th className="px-4 py-2.5 text-left font-medium">종목</th>
              <th className="px-4 py-2.5 text-right font-medium">현재가</th>
              <th className="px-4 py-2.5 text-right font-medium">등락률</th>
              <th className="hidden px-4 py-2.5 text-right font-medium sm:table-cell">
                차트
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ l, live }) => (
              <tr
                key={l.id}
                className="border-b border-foreground/5 transition-colors last:border-0 hover:bg-accent/[0.06]"
              >
                <td className="px-4 py-3">
                  <Link href={`/listing/${l.id}`} className="flex items-center gap-2.5">
                    <span
                      className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: CATEGORY_COLOR[l.category] }}
                    />
                    <span className="font-medium">{l.title}</span>
                    <span className="text-xs text-muted">
                      {l.ticker} · {l.category}
                    </span>
                    {fundamentals[l.id] && (
                      <span
                        className="rounded-full border border-green-600/40 px-1.5 py-0.5 text-[10px] font-medium text-green-600"
                        title="실제 흥행 데이터로 방향이 정해진 종목"
                      >
                        실데이터 {fundamentals[l.id].source} #{fundamentals[l.id].rank}
                      </span>
                    )}
                  </Link>
                </td>
                <td className="px-4 py-3 text-right tabular-nums">{won(live.price)}</td>
                <td className="px-4 py-3 text-right">
                  <ChangeBadge current={live.price} base={live.prevClose} showAbs />
                </td>
                <td className="hidden px-4 py-3 text-right sm:table-cell">
                  <div className="flex justify-end">
                    <Sparkline data={live.history} base={live.prevClose} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
