"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { useMarket, type Live } from "@/app/lib/market";
import { daysToListing, type Listing } from "@/app/lib/data";
import { Term } from "@/app/components/Term";
import { signClass } from "@/app/components/ChangeBadge";
import { IMPACT_CLASS } from "./WorkSections";
import { IMPACT_LABEL } from "@/app/lib/feed";
import { pct, won } from "@/app/lib/format";
import { explainMove, flowFactor, kstDayStart, mergeFlows, newsFactor } from "@/app/lib/impact";
import { DRIFT_PER_BIAS } from "@/app/lib/sim";
import { HIGH_DAYS, highBreak } from "@/app/lib/series";
import type { Disclosure } from "@/app/lib/data";

// 가장 최근 소식: 공시·실제 뉴스 + 오늘 가치로 만드는 신고가 돌파 (series.ts highBreak)
function latestNews(listing: Listing, live: Live): Disclosure | undefined {
  const hb = highBreak(listing, live);
  const high: Disclosure[] = hb ? [{ id: "d-high", at: hb.at, title: `${HIGH_DAYS}일 신고가 돌파 · ${won(hb.high)}`, impact: "호재" }] : [];
  return [...(listing.disclosures ?? []), ...(listing.newsImpacts ?? []), ...high].sort((a, b) => b.at - a.at)[0];
}

// 가치가 왜 이렇게 움직이는지 (실제 순위·예매율 · 객석 반응 · 최근 공시·소식). 폰은 차트 아래, 넓은 화면은 주문 창 위에 펼친 채로
// side: 주문 열(좁은 열)에 (두 칸으로)
export function WhyCard({ listing, side = false }: { listing: Listing; side?: boolean }) {
  const { lives, fundamentals, notices, liveFlows } = useMarket();
  const live = lives[listing.id];
  if (!live) return null;
  const fund = fundamentals[listing.id];
  const pressure = buyPressure(live.history);
  const latest = latestNews(listing, live);
  const booking = listing.info.booking;
  // 개봉·개막 전에는 거래가 없어 거래 규모(0원)·오늘 범위·객석 반응(100%)가 틀린 신호가 된다 → 숨긴다
  const trading = daysToListing(listing) === undefined;
  const body = (
    <>
      {!trading && (
        <p className="mt-2 text-sm leading-relaxed">
          {listing.category === "영화" ? "개봉" : "개막"} 전이라 거래가 없어요. 지금 가치는 예매가{" "}
          <b className="tabular-nums">{won(listing.basePrice)}</b>이고, 예매가는 {listing.category === "영화" ? "TMDB 인기도" : "KOPIS 예매 순위"}로 본 기대 순위가
          높을수록 높게 정해요.
        </p>
      )}
      {trading && <TodayMove listing={listing} live={live} notices={notices} flows={liveFlows[listing.id]} rankText={fund ? `${fund.source === "KOBIS" ? "박스오피스" : "예매"} ${fund.rank}위` : undefined} short={side} />}
      {/* 옆 열 + 높이 1000px 이하(1920×1080 모니터 브라우저 포함): 순위·예매율·객석 칸은 접는다 — 실제 순위는 머리글 칩에도 있다 */}
      <dl className={`grid grid-cols-2 gap-x-4 text-sm ${side ? "mt-2 gap-y-2 [@media(max-height:1000px)]:hidden" : "mt-3 gap-y-3 @page-lg:grid-cols-3"}`}>
        {fund && (
          <div>
            <dt className="text-xs text-muted">실제 순위 · {fund.source === "KOBIS" ? "어제" : "최근 7일"} ({fund.source})</dt>
            <dd className="mt-0.5 font-semibold">
              {fund.source === "KOBIS" ? "박스오피스" : "예매"} {fund.rank}위
            </dd>
          </div>
        )}
        {booking !== undefined && (
          <div>
            <dt className="text-xs text-muted">예매율 · 순위로 어림</dt>
            <dd className="mt-0.5 font-semibold tabular-nums">{booking.toFixed(1)}%</dd>
          </div>
        )}
        {trading && (
          <div className={side ? "" : "col-span-2 @page-lg:col-span-1"}>
            <dt className="text-xs text-muted">
              <Term k="pressure" align="left" />
            </dt>
            <dd className="mt-0.5">
              <span className="font-semibold">
                {side ? (pressure >= 100 ? "사려는 쪽이 많아요" : "팔려는 쪽이 많아요") : pressure >= 100 ? "최근 몇 분은 사려는 사람이 더 많아요" : "최근 몇 분은 팔려는 사람이 더 많아요"}
              </span>
              <span className="tabular-nums text-muted"> · {pressure.toFixed(0)}%</span>
            </dd>
          </div>
        )}
      </dl>
      {latest && (
        <Link
          href={`/listing/${listing.id}/news`}
          className={`flex items-start gap-2 rounded-xl bg-foreground/[0.04] p-3 text-sm hover:bg-foreground/[0.07] ${side ? "mt-2 [@media(max-height:700px)]:hidden" : "mt-3"}`}
        >
          <span className={`shrink-0 rounded px-1.5 py-0.5 text-xs font-semibold ${IMPACT_CLASS[latest.impact]}`}>{IMPACT_LABEL[latest.impact]}</span>
          <span className="min-w-0 flex-1">
            {latest.title.replace(/^\[공시\]\s*/, "")}
            <span className="ml-1.5 whitespace-nowrap text-xs tabular-nums text-muted">{MD.format(latest.at)}</span>
          </span>
          <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden />
        </Link>
      )}
      {/* 실데이터 배지 옆에서 가격이 4초마다 움직여 헷갈리지 않게: 무엇이 실제이고 무엇이 모의인지 */}
      <p className={`text-xs leading-relaxed text-muted ${side ? "mt-2 [@media(max-height:1000px)]:hidden" : "mt-3"}`}>
        {side ? "순위는 실제 데이터(KOBIS·KOPIS), 가치는 그 흐름을 따라가는 모의 가치예요." : "순위는 하루 한 번 실제 데이터(KOBIS·KOPIS)로 바뀌고, 예매율은 그 순위로 어림한 값이에요. "}
        {side
          ? ""
          : trading
            ? "4초마다 움직이는 가치는 그 흐름과 회원 거래를 따라가는 모의 가치예요."
            : `${listing.category === "영화" ? "개봉" : "개막"}일부터 가치가 그 흐름을 따라 움직여요.`}
      </p>
    </>
  );
  return (
    <section aria-labelledby={`why-title${side ? "-side" : ""}`} className={`rounded-2xl border border-foreground/10 ${side ? "px-4 py-3" : "p-4"}`}>
      <h2 id={`why-title${side ? "-side" : ""}`} className={`font-bold ${side ? "" : "text-lg"}`}>
        왜 이 가치?
      </h2>
      {body}
    </section>
  );
}

// 체결강도: 최근 20틱 중 오른 틱 / 내린 틱 × 100 (100 이상이면 사려는 힘이 강함)
function buyPressure(history: number[]): number {
  let up = 0;
  let down = 0;
  // 최근 틱 전부(최대 90틱 ≈ 6분): 21틱(80초)만 보면 몇 분 사이에 53% → 122% 로 출렁여 읽을 수가 없다
  const h = history;
  for (let i = 1; i < h.length; i++) {
    if (h[i] > h[i - 1]) up++;
    else if (h[i] < h[i - 1]) down++;
  }
  return down === 0 ? (up === 0 ? 100 : 200) : Math.min(500, (up / down) * 100);
}

const MD = new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric" });

// 오늘 등락이 어디서 왔는지 네 몫으로 (impact.ts explainMove): 실제 순위 · 오늘 순위 흐름 · 공시·뉴스·회원 거래 · 모의 흔들림.
// "예매 1위인데 왜 내리지?"에 답한다 — 실제 흥행 몫과 모의 흔들림 몫을 따로 보여 주고, 둘의 방향이 다르면 한 문장으로 짚는다
function TodayMove({
  listing,
  live,
  notices,
  flows,
  rankText,
  short = false,
  head = false,
}: {
  listing: Listing;
  live: Live;
  notices: Parameters<typeof newsFactor>[1];
  flows?: Parameters<typeof mergeFlows>[1];
  rankText?: string;
  short?: boolean; // 주문 열(옆 열)에서: 높이가 낮은 화면이면 몫 줄을 접는다 (주문하기까지 스크롤 없이 보이게)
  head?: boolean; // 작품 머리글(WhyHead)에서: 상자 없이 글로, 몫 네 줄은 두 칸으로 (머리글 높이 안에 들어가게)
}) {
  // 지금 = 마지막 체결 시각 (그리는 중에 시계를 읽지 않게 — 체결은 4초마다 온다)
  const now = live.trades[live.trades.length - 1]?.at ?? live.since;
  if (!now) return null;
  const day0 = kstDayStart(now);
  const all = mergeFlows(listing.orderFlow, flows);
  const factor = (t: number) => newsFactor(listing, notices, t) * flowFactor(listing, all, t);
  const m = explainMove({
    price: live.price,
    prevClose: live.prevClose,
    open: live.minutes?.[0]?.open ?? live.prevClose,
    trendFactor: Math.exp((listing.bias ?? 0) * DRIFT_PER_BIAS * ((now - day0) / 86_400_000)),
    newsNow: factor(now),
    newsDayStart: factor(day0),
  });
  const members = all.filter((t) => t.at >= day0).length;
  const real = m.base + m.trend + m.news; // 실제 흥행·소식이 만든 몫 (대략 더해서)
  const rows = [
    { label: "실제 순위 반영", note: "어젯밤 바뀐 오늘 기준", v: m.base },
    { label: "오늘 순위 흐름", note: rankText ? `${rankText} · 상위권일수록 하루 동안 올라요` : "상위권일수록 하루 동안 올라요", v: m.trend, hide: !listing.bias },
    { label: "공시·뉴스·회원 거래", note: members ? `오늘 회원 거래 ${members}건` : "오늘 회원 거래 없음", v: m.news, hide: Math.abs(m.news) < 0.005 && !members },
    { label: "모의 시장 흔들림", note: "몇십 분이면 평균으로 돌아와요", v: m.noise },
  ].filter((r) => !r.hide);
  const verdict =
    real > 0.05 && m.total < 0
      ? "실제 흥행은 가치를 올리는 쪽인데, 지금은 모의 흔들림이 더 커서 내려 있어요."
      : real < -0.05 && m.total > 0
        ? "실제 흥행은 가치를 내리는 쪽인데, 지금은 모의 흔들림 덕에 올라 있어요."
        : undefined;
  if (head)
    return (
      <div className="mt-0.5">
        <p className="text-sm">
          오늘 <span className={`font-semibold tabular-nums ${signClass(m.total)}`}>{pct(m.total)}</span>, 이렇게 움직였어요
        </p>
        <dl className="mt-1 grid grid-cols-2 gap-x-6 gap-y-0.5 text-[13px]">
          {rows.map((r) => (
            <div key={r.label} title={r.note} className="flex min-w-0 items-baseline gap-1.5">
              <dt className="truncate text-muted">{r.label}</dt>
              <dd className={`shrink-0 font-semibold tabular-nums ${signClass(r.v)}`}>{pct(r.v)}</dd>
            </div>
          ))}
        </dl>
        {verdict && (
          <p title={verdict} className="mt-1 truncate text-xs text-foreground/85">
            {verdict}
          </p>
        )}
      </div>
    );
  return (
    <div className="mt-3 rounded-xl bg-foreground/[0.04] p-3">
      <p className="text-sm font-semibold">
        오늘 <span className={`tabular-nums ${signClass(m.total)}`}>{pct(m.total)}</span>, 이렇게 움직였어요
      </p>
      <dl className={`mt-2 flex flex-col gap-1.5 text-sm ${short ? "[@media(max-height:820px)]:hidden" : ""}`}>
        {rows.map((r) => (
          <div key={r.label} className="flex items-baseline justify-between gap-3">
            <dt className="min-w-0">
              {r.label}
              <span className="block text-xs text-muted sm:ml-1.5 sm:inline">{r.note}</span>
            </dt>
            <dd className={`shrink-0 font-semibold tabular-nums ${signClass(r.v)}`}>{pct(r.v)}</dd>
          </div>
        ))}
      </dl>
      {verdict && <p className={`mt-2 text-xs leading-relaxed text-foreground/85 ${short ? "[@media(max-height:700px)]:hidden" : ""}`}>{verdict}</p>}
    </div>
  );
}

// 넓은 화면(본문 1000px~, 사이드 탭을 펼쳐도) 작품 머리글: 제목 오른쪽 빈자리에 '왜 이 가치?'를 글로 — 차트 화면 오른쪽 열에는 주문하기만 남긴다 (카드는 그보다 좁을 때만)
export function WhyHead({ listing }: { listing: Listing }) {
  const { lives, fundamentals, notices, liveFlows } = useMarket();
  const live = lives[listing.id];
  if (!live) return null;
  const fund = fundamentals[listing.id];
  const latest = latestNews(listing, live);
  const trading = daysToListing(listing) === undefined;
  return (
    <section aria-labelledby="why-head" className="min-w-0 max-w-lg border-l border-foreground/10 pl-5">
      <h2 id="why-head" className="text-sm font-bold">
        왜 이 가치?
      </h2>
      {trading ? (
        <TodayMove listing={listing} live={live} notices={notices} flows={liveFlows[listing.id]} rankText={fund ? `${fund.source === "KOBIS" ? "박스오피스" : "예매"} ${fund.rank}위` : undefined} head />
      ) : (
        <p className="mt-0.5 line-clamp-2 text-sm text-muted">
          {listing.category === "영화" ? "개봉" : "개막"} 전이라 거래가 없어요. 지금 가치는 예매가 <b className="tabular-nums text-foreground">{won(listing.basePrice)}</b>이고, 기대 순위가 높을수록 높게 정해요.
        </p>
      )}
      {latest && (
        <Link href={`/listing/${listing.id}/news`} className="mt-1.5 flex min-w-0 items-center gap-2 text-[13px] hover:underline">
          <span className={`shrink-0 rounded px-1.5 py-0.5 text-xs font-semibold ${IMPACT_CLASS[latest.impact]}`}>{IMPACT_LABEL[latest.impact]}</span>
          <span className="truncate">{latest.title.replace(/^[공시]s*/, "")}</span>
          <span className="shrink-0 text-xs tabular-nums text-muted">{MD.format(latest.at)}</span>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted" aria-hidden />
        </Link>
      )}
    </section>
  );
}
