"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Line, LineChart, Tooltip, XAxis, YAxis } from "recharts";
import { Star } from "lucide-react";
import type { Listing } from "@/app/lib/data";
import { useMarket, type Live } from "@/app/lib/market";
import { openLabel, RATING_LABEL, TEN_MILLION } from "@/app/lib/explore";
import { agoText, newsFor, type Impact } from "@/app/lib/feed";
import { audienceScore, bookingTrend, dailySeries, outlook } from "@/app/lib/series";
import { compactWon, groupDigits, people, won } from "@/app/lib/format";
import { Term } from "@/app/components/Term";
import { TalkTab } from "./TalkTab";
import { QuotesTab } from "./QuotesTab";

const TABS = [
  { key: "info", label: "기본 정보" },
  { key: "quotes", label: "시세" },
  { key: "metrics", label: "투자 지표" },
  { key: "news", label: "뉴스·공시" },
  { key: "talk", label: "관객 토론" },
] as const;
type TabKey = (typeof TABS)[number]["key"];

// 차트 옆(아래)에 놓이는 작품 정보 탭
export function WorkTabs({ listing }: { listing: Listing }) {
  const { lives } = useMarket();
  const live = lives[listing.id];
  const [tab, setTab] = useState<TabKey>("info");

  return (
    <section className="rounded-2xl border border-foreground/10">
      <div role="tablist" className="flex overflow-x-auto border-b border-foreground/10 px-1">
        {TABS.map((t) => (
          <button
            key={t.key}
            role="tab"
            type="button"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={`relative flex-1 shrink-0 whitespace-nowrap px-2.5 py-3.5 text-sm font-semibold transition-colors ${
              tab === t.key ? "text-foreground" : "text-muted hover:text-foreground"
            }`}
          >
            {t.label}
            {tab === t.key && (
              <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-foreground" />
            )}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="p-5">
        {tab === "info" && <InfoTab l={listing} live={live} />}
        {tab === "quotes" && <QuotesTab listing={listing} live={live} />}
        {tab === "metrics" && <MetricsTab l={listing} live={live} />}
        {tab === "news" && <NewsTab l={listing} live={live} />}
        {tab === "talk" && <TalkTab listing={listing} />}
      </div>
    </section>
  );
}

// ── 기본 정보 ──────────────────────────────────────────

function InfoTab({ l, live }: { l: Listing; live: Live }) {
  const i = l.info;
  const score = audienceScore(l);
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h3 className="text-sm font-semibold text-muted">시놉시스</h3>
        <p className="mt-1.5 leading-relaxed">{l.synopsis}</p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Stat label="관람객 평점">
          <span className="flex items-center gap-1">
            <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
            {score.toFixed(1)}
          </span>
        </Stat>
        <Stat label="예매율">{i.booking !== undefined ? `${i.booking.toFixed(1)}%` : "-"}</Stat>
        <Stat label="관람 등급">{i.rating ? RATING_LABEL[i.rating] : "-"}</Stat>
      </div>

      <div>
        <h3 className="text-sm font-semibold text-muted">출연진</h3>
        {i.cast.length > 0 ? (
          <ul className="mt-2 flex flex-wrap gap-2">
            {i.cast.map((c) => (
              <li
                key={c}
                className="flex items-center gap-2 rounded-full bg-foreground/[0.05] py-1 pl-1 pr-3 text-sm"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-foreground/10 text-xs font-bold">
                  {c.slice(0, 1)}
                </span>
                {c}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1.5 text-sm text-muted">
            {l.category === "영화" ? "출연진 정보가 아직 없어요." : "공연 회차마다 캐스트가 달라요."}
          </p>
        )}
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
        <Info label="감독·연출" value={i.director} />
        <Info label="제작·배급" value={i.producer !== "미정" ? i.producer : undefined} />
        <Info label="장르" value={i.genres.join(", ")} />
        <Info label="개봉·개막" value={openLabel(l)} />
        <Info label={<Term k="ticker" align="left" />} value={l.ticker} />
        <Info label={<Term k="shares" align="left" />} value={`${groupDigits(l.sharesTotal)}주`} />
        <Info label={<Term k="prevClose" align="left" />} value={won(live.prevClose)} />
      </dl>
      <p className="text-[11px] text-muted">평점·예매율은 모의 데이터예요.</p>
    </div>
  );
}

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl bg-foreground/[0.04] px-3 py-3">
      <div className="text-xs text-muted">{label}</div>
      <div className="mt-1 font-bold tabular-nums">{children}</div>
    </div>
  );
}

function Info({ label, value }: { label: React.ReactNode; value?: string }) {
  if (!value || value === "-") return null;
  return (
    <div>
      <dt className="text-muted">{label}</dt>
      <dd className="mt-0.5">{value}</dd>
    </div>
  );
}

// ── 투자 지표 ──────────────────────────────────────────

function MetricsTab({ l, live }: { l: Listing; live: Live }) {
  const i = l.info;
  const trend = useMemo(() => bookingTrend(l), [l]);
  const o = outlook(l);
  const range3m = useMemo(() => dailySeries(l, live, 90), [l, live]);
  const hi = Math.max(...range3m.map((p) => p.high));
  const lo = Math.min(...range3m.map((p) => p.low));
  const trendDelta = trend[trend.length - 1].value - trend[0].value;

  return (
    <div className="flex flex-col gap-6">
      {/* 누적 관객 */}
      <div>
        <h3 className="text-sm font-semibold text-muted">누적 관객</h3>
        {i.audience !== undefined ? (
          <>
            <div className="mt-1 text-2xl font-bold tabular-nums">{people(i.audience)}</div>
            <Progress value={i.audience / TEN_MILLION} label={`천만 관객까지 ${Math.min(100, Math.round((i.audience / TEN_MILLION) * 100))}%`} />
          </>
        ) : i.revenue !== undefined ? (
          <>
            <div className="mt-1 text-2xl font-bold tabular-nums">
              {groupDigits(i.revenue)}억 원
            </div>
            <p className="text-xs text-muted">
              {l.category === "영화" ? "OTT 작품이라" : "공연은"} 관객 수 대신 누적 매출로 집계해요.
            </p>
          </>
        ) : (
          <p className="mt-1 text-sm text-muted">아직 집계된 관객이 없어요.</p>
        )}
      </div>

      {/* 예매율 변동 추이 */}
      <div>
        <div className="flex items-baseline justify-between">
          <h3 className="text-sm font-semibold text-muted">예매율 변동 추이 · 14일</h3>
          <span className={`text-sm font-semibold tabular-nums ${trendDelta >= 0 ? "text-red-600" : "text-blue-600"}`}>
            {trendDelta >= 0 ? "+" : ""}
            {trendDelta.toFixed(1)}%p
          </span>
        </div>
        <LineChart
          responsive
          style={{ width: "100%", height: 120 }}
          data={trend}
          margin={{ top: 8, right: 4, bottom: 0, left: 4 }}
        >
          <XAxis dataKey="label" tick={{ fontSize: 10, fill: "var(--muted)" }} tickLine={false} axisLine={false} minTickGap={32} />
          <YAxis hide domain={["dataMin", "dataMax"]} />
          <Tooltip
            formatter={(v) => [`${v}%`, "예매율"]}
            contentStyle={{ background: "var(--background)", border: "1px solid color-mix(in srgb, var(--foreground) 10%, transparent)", borderRadius: 8, fontSize: 12 }}
          />
          <Line type="monotone" dataKey="value" stroke="#f59e0b" strokeWidth={2} dot={false} isAnimationActive={false} />
        </LineChart>
      </div>

      {/* 제작비 대비 수익률 예상 */}
      <div className="rounded-xl bg-foreground/[0.04] p-4">
        <h3 className="text-sm font-semibold">제작비 대비 수익률 예상</h3>
        {o.budget === undefined ? (
          <p className="mt-2 text-sm text-muted">
            해외 작품은 전 세계 흥행으로 제작비를 회수해서, 국내 성적만으로는 수익률을 추정하지 않아요.
          </p>
        ) : (
          <>
            {o.roi !== undefined ? (
              <div
                className={`mt-2 text-3xl font-bold tabular-nums ${o.roi >= 0 ? "text-red-600" : "text-blue-600"}`}
              >
                {o.roi > 0 ? "+" : ""}
                {o.roi}%
              </div>
            ) : (
              <p className="mt-2 text-sm text-muted">개봉·개막 전이라 아직 추정할 수 없어요.</p>
            )}
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              <Info label="제작비 (추정)" value={`${groupDigits(o.budget)}억 원`} />
              <Info label="손익분기 관객" value={o.breakEven !== undefined ? people(o.breakEven) : undefined} />
              <Info label="최종 관객 예상" value={o.projected !== undefined ? people(o.projected) : undefined} />
              <Info
                label="최종 매출 예상"
                value={o.projectedRevenue !== undefined ? `${groupDigits(o.projectedRevenue)}억 원` : undefined}
              />
            </dl>
            {o.breakEven !== undefined && i.audience !== undefined && (
              <Progress
                value={i.audience / o.breakEven}
                label={
                  i.audience >= o.breakEven
                    ? "손익분기 돌파"
                    : `손익분기까지 ${Math.round((i.audience / o.breakEven) * 100)}%`
                }
              />
            )}
          </>
        )}
        <p className="mt-3 text-[11px] text-muted">
          관객 1명당 제작사 몫을 약 4,300원으로 잡은 모의 추정치예요. 실제 정산과 달라요.
        </p>
      </div>

      {/* 시장 지표 */}
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
        <Info label="가치 총액 (시가총액)" value={`${compactWon(live.price * l.sharesTotal)}원`} />
        <Info label={<Term k="volume" align="left" />} value={`${compactWon(live.volume)}원`} />
        <Info label="3개월 최고" value={won(hi)} />
        <Info label="3개월 최저" value={won(lo)} />
      </dl>
    </div>
  );
}

function Progress({ value, label }: { value: number; label: string }) {
  return (
    <div className="mt-2">
      <div className="h-2 overflow-hidden rounded-full bg-foreground/10">
        <div className="h-full rounded-full bg-amber-500" style={{ width: `${Math.min(1, value) * 100}%` }} />
      </div>
      <div className="mt-1 text-xs text-muted">{label}</div>
    </div>
  );
}

// ── 뉴스·공시 ──────────────────────────────────────────

const IMPACT_CLASS: Record<Impact, string> = {
  호재: "bg-red-600/10 text-red-600",
  악재: "bg-blue-600/10 text-blue-600",
  중립: "bg-foreground/10 text-muted",
};

type NewsFilter = "전체" | "호재" | "악재" | "공시";

function NewsTab({ l, live }: { l: Listing; live: Live }) {
  const [filter, setFilter] = useState<NewsFilter>("전체");
  const items = newsFor(l, live);
  const shown = items.filter((n) =>
    filter === "전체" ? true : filter === "공시" ? n.kind === "공시" : n.impact === filter
  );

  return (
    <div>
      <div className="flex gap-1.5">
        {(["전체", "호재", "악재", "공시"] as NewsFilter[]).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`rounded-full px-3 py-1 text-sm transition-colors ${
              filter === f ? "bg-foreground text-background" : "bg-foreground/[0.05] text-muted hover:text-foreground"
            }`}
          >
            {f}
          </button>
        ))}
      </div>
      {shown.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted">해당하는 소식이 없어요.</p>
      ) : (
        <ul className="mt-3 flex flex-col">
          {shown.map((n) => (
            <li key={n.id} className="border-b border-foreground/5 py-3.5 last:border-0">
              <div className="flex items-center gap-1.5 text-xs">
                <span className="rounded bg-foreground/[0.06] px-1.5 py-0.5 font-medium">{n.kind}</span>
                <span className={`rounded px-1.5 py-0.5 font-semibold ${IMPACT_CLASS[n.impact]}`}>
                  {n.impact}
                </span>
                <span className="ml-auto text-muted">{agoText(n.hoursAgo)}</span>
              </div>
              <p className="mt-1.5 font-medium">{n.title}</p>
              {n.body && <p className="mt-1 text-sm leading-relaxed text-muted">{n.body}</p>}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-2 flex items-center justify-between gap-2">
        <p className="text-[11px] text-muted">모의 뉴스예요. 호재·악재는 제목 키워드로 자동 분류해요.</p>
        <Link href="/news" className="shrink-0 text-xs font-medium text-muted hover:text-foreground hover:underline">
          전체 작품 소식 →
        </Link>
      </div>
    </div>
  );
}
