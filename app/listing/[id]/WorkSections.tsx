"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Line, LineChart, Tooltip, XAxis, YAxis } from "recharts";
import { Star } from "lucide-react";
import type { Listing } from "@/app/lib/data";
import { useMarket, type Live } from "@/app/lib/market";
import { openLabel, RATING_LABEL, TEN_MILLION } from "@/app/lib/explore";
import { agoText, IMPACT_LABEL, kindLabel, newsFor, newsLinkItems, noticeItems, type Impact } from "@/app/lib/feed";
import { FLOW_CAP, FLOW_FADE_HOURS, FLOW_MEMBER_CAP, flowFactor, mergeFlows, SHOCK_FADE_HOURS } from "@/app/lib/impact";
import { subscribeNotices, type Notice } from "@/app/lib/notices";
import { firebaseConfigured } from "@/app/lib/firebase";
import type { NewsLink } from "@/app/lib/naver-news";
import { audienceScore, bookingTrend, dailySeries, outlook } from "@/app/lib/series";
import { compactWon, groupDigits, people, won } from "@/app/lib/format";
import { Term } from "@/app/components/Term";
import { WreathBox } from "@/app/components/Wreath";
import { SECTIONS, type SectionKey } from "./sections";
import { signClass } from "@/app/components/ChangeBadge";

// 작품 정보 페이지(/listing/[id]/info·metrics·news·wreath) 본문.
// 작품을 못 찾으면 레이아웃 머리글이 안내하므로 여기서는 비워 둔다.
export function WorkSection({ kind }: { kind: SectionKey }) {
  const { id } = useParams<{ id: string }>();
  const { listings, lives } = useMarket();
  const listing = listings.find((l) => l.id === id);
  const live = lives[id];
  if (!listing || !live) return null;

  return (
    <section className="rounded-2xl border border-foreground/10 p-5 sm:p-6">
      <h2 className="mb-5 text-lg font-bold">{SECTIONS.find((s) => s.key === kind)?.label}</h2>
      {kind === "info" && <InfoTab l={listing} live={live} />}
      {kind === "metrics" && <MetricsTab l={listing} live={live} />}
      {kind === "news" && <NewsTab l={listing} live={live} />}
      {/* 응원 화환: 이 작품에 놓인 화환 · 이번 주 순위 · 화환 보내기 (관객 토론 탭이 있던 자리) */}
      {kind === "wreath" && <WreathBox listing={listing} />}
    </section>
  );
}

// ── 기본 정보 ──────────────────────────────────────────

function InfoTab({ l, live }: { l: Listing; live: Live }) {
  const i = l.info;
  // 실데이터 작품은 실제 평점만 (표가 적어 없으면 "-"), 샘플 작품은 모의 평점
  const score = l.source ? i.score : audienceScore(l);
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h3 className="text-sm font-semibold text-muted">시놉시스</h3>
        <p className="mt-1.5 leading-relaxed">{l.synopsis}</p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Stat label="관람객 평점">
          {score !== undefined ? (
            <span className="flex items-center gap-1">
              <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
              {score.toFixed(1)}
            </span>
          ) : (
            "-"
          )}
        </Stat>
        <Stat label="예매율">{i.booking !== undefined ? `${i.booking.toFixed(1)}%` : "-"}</Stat>
        {/* 공연은 "만 7세 이상"처럼 연령이 제각각이라 원문 그대로 */}
        <Stat label={i.age ? "관람 연령" : "관람 등급"}>{i.age ?? (i.rating ? RATING_LABEL[i.rating] : "-")}</Stat>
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
        <Info label={l.source === "KOPIS" ? "창작진" : "감독·연출"} value={i.director} />
        <Info label="제작·배급" value={i.producer !== "미정" ? i.producer : undefined} />
        <Info label="장르" value={i.genres.join(", ")} />
        <Info label="개봉·개막" value={openLabel(l)} />
        <Info label={l.category === "영화" ? "상영 시간" : "공연 시간"} value={i.runtime ? `${i.runtime}분` : undefined} />
        <Info label="공연장" value={i.venue} />
        <Info label="공연 기간" value={i.period} />
        <Info label={<Term k="ticker" align="left" />} value={l.ticker} />
        <Info label={<Term k="shares" align="left" />} value={`${groupDigits(l.sharesTotal)}주`} />
        <Info label={<Term k="prevClose" align="left" />} value={won(live.prevClose)} />
      </dl>
      <p className="text-xs text-muted">
        {l.source === "KOBIS"
          ? "작품 정보는 KOBIS, 줄거리·평점은 TMDB 이용자 평가(10표 이상일 때)예요. 예매율은 흥행 순위·상영 상태로 어림한 모의 값이에요."
          : l.source === "TMDB"
            ? "작품 정보·줄거리·평점은 TMDB(평점은 10표 이상일 때)예요. 예매율은 기대 인기도로 어림한 모의 값이에요."
            : l.source === "KOPIS"
              ? "작품 정보는 KOPIS(공연예술통합전산망)예요. 공연은 공식 평점이 없어 비워 두고, 예매율은 예매 순위로 어림한 모의 값이에요."
              : l.source
                ? "예매율은 박스오피스 순위로 어림한 모의 값이에요."
              : "평점·예매율은 모의 데이터예요."}
      </p>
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
          <span className={`text-sm font-semibold tabular-nums ${signClass(trendDelta)}`}>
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
                className={`mt-2 text-3xl font-bold tabular-nums ${signClass(o.roi)}`}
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
        <p className="mt-3 text-xs text-muted">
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

      <MemberFlow l={l} />
    </div>
  );
}

// 회원 거래: 최근 24시간 실제 회원들이 사고판 수량과, 그 때문에 움직인 가치
function MemberFlow({ l }: { l: Listing }) {
  const { liveFlows } = useMarket();
  const [mountedAt] = useState(() => Date.now());
  const flows = mergeFlows(l.orderFlow, liveFlows[l.id]);
  // 화면을 연 뒤 들어온 체결까지 보이도록 가장 최근 체결 시각 기준
  const now = Math.max(mountedAt, ...flows.map((t) => t.at));
  const recent = flows.filter((t) => now - t.at < FLOW_FADE_HOURS * 3600000);
  const qty = (side: "buy" | "sell") => recent.filter((t) => t.side === side).reduce((s, t) => s + t.qty, 0);
  const buy = qty("buy");
  const sell = qty("sell");
  const effect = (flowFactor(l, recent, now) - 1) * 100;
  return (
    <div className="rounded-xl bg-foreground/[0.04] p-4">
      <h3 className="text-sm font-semibold">회원 거래 · 최근 {FLOW_FADE_HOURS}시간</h3>
      <dl className="mt-3 grid grid-cols-3 gap-x-4 text-sm">
        <div>
          <dt className="text-muted">투자</dt>
          <dd className="mt-0.5 font-semibold tabular-nums text-up">{groupDigits(buy)}주</dd>
        </div>
        <div>
          <dt className="text-muted">회수</dt>
          <dd className="mt-0.5 font-semibold tabular-nums text-down">{groupDigits(sell)}주</dd>
        </div>
        <div>
          <dt className="text-muted">가치 영향</dt>
          <dd className={`mt-0.5 font-semibold tabular-nums ${effect > 0 ? "text-up" : effect < 0 ? "text-down" : ""}`}>
            {effect > 0 ? "+" : ""}
            {effect.toFixed(1)}%
          </dd>
        </div>
      </dl>
      <p className="mt-3 text-xs text-muted">
        회원이 사면 오르고 팔면 내려요. 발행 지분의 0.1%(대개 100주)만큼 투자가 회수보다 많으면 약 +1%이고, 효과는 {FLOW_FADE_HOURS}시간에 걸쳐
        사라져요. 한 사람은 ±{FLOW_MEMBER_CAP * 100}%, 회원 거래로 움직이는 폭은 모두 합쳐 ±{FLOW_CAP * 100}%까지예요.
      </p>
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

export const IMPACT_CLASS: Record<Impact, string> = {
  호재: "bg-red-600/10 text-up",
  악재: "bg-blue-600/10 text-down",
  중립: "bg-foreground/10 text-muted",
};

type NewsFilter = "전체" | "뉴스" | "호재" | "악재" | "공시";

function NewsTab({ l, live }: { l: Listing; live: Live }) {
  const [filter, setFilter] = useState<NewsFilter>("전체");
  // 실제 뉴스 (네이버, 서버에서 1시간씩 저장). 어느 작품 것인지 같이 기억해 작품을 옮겨도 섞이지 않게
  const [real, setReal] = useState<{ id: string; items: NewsLink[] } | null>(null);
  useEffect(() => {
    let alive = true;
    fetch(`/api/news/${l.id}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { items?: NewsLink[] } | null) => alive && setReal({ id: l.id, items: j?.items ?? [] }))
      .catch(() => alive && setReal({ id: l.id, items: [] }));
    return () => {
      alive = false;
    };
  }, [l.id]);
  // 관리자 공시 (Firestore, 올리면 바로 보인다)
  const [notices, setNotices] = useState<{ id: string; items: Notice[] }>({ id: "", items: [] });
  useEffect(() => {
    if (!firebaseConfigured) return;
    return subscribeNotices(
      l.id,
      (items) => setNotices({ id: l.id, items }),
      () => setNotices({ id: l.id, items: [] })
    );
  }, [l.id]);
  const realNews = real?.id === l.id ? newsLinkItems(real.items) : [];
  const adminNotices = notices.id === l.id ? noticeItems(notices.items) : [];
  // 실데이터 작품은 실제 뉴스가 있으면 모의 소식 대신 실제 뉴스 + 공시
  const base = newsFor(l, live).filter((n) => !(l.source && realNews.length > 0 && n.kind !== "공시"));
  const items = [...adminNotices, ...realNews, ...base].sort((a, b) => a.hoursAgo - b.hoursAgo || (b.at ?? 0) - (a.at ?? 0));
  const loading = real?.id !== l.id;
  const shown = items.filter((n) =>
    filter === "전체" ? true : filter === "공시" || filter === "뉴스" ? n.kind === filter : n.impact === filter
  );

  return (
    <div>
      <div className="flex gap-1.5">
        {(["전체", "뉴스", "호재", "악재", "공시"] as NewsFilter[]).map((f) => (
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
        <p className="py-10 text-center text-sm text-muted">
          {loading && filter === "뉴스" ? "뉴스를 불러오는 중…" : "해당하는 소식이 없어요."}
        </p>
      ) : (
        <ul className="mt-3 flex flex-col">
          {shown.map((n) => (
            <li key={n.id} className="border-b border-foreground/5 py-3.5 last:border-0">
              <div className="flex items-center gap-1.5 text-xs">
                <span className="rounded bg-foreground/[0.06] px-1.5 py-0.5 font-medium">{kindLabel(n.kind)}</span>
                <span className={`rounded px-1.5 py-0.5 font-semibold ${IMPACT_CLASS[n.impact]}`}>
                  {IMPACT_LABEL[n.impact]}
                </span>
                {/* 가치에 반영 중인 공시: 나온 순간의 충격 (사흘에 걸쳐 사라진다) */}
                {n.shock && n.hoursAgo < SHOCK_FADE_HOURS ? (
                  <span
                    title={`공시가 나온 순간 가치가 ${n.shock > 0 ? "올랐어요" : "내렸어요"}. 효과는 ${SHOCK_FADE_HOURS / 24}일에 걸쳐 서서히 사라져요.`}
                    className={`whitespace-nowrap font-semibold tabular-nums ${n.shock > 0 ? "text-up" : "text-down"}`}
                  >
                    가치 {n.shock > 0 ? "▲" : "▼"}
                    {Math.round(Math.abs(n.shock) * 100)}%
                  </span>
                ) : null}
                {n.dividend ? (
                  <span
                    title="이 공시가 나올 때 지분을 가진 회원은 1주당 흥행 보너스를 받아요."
                    className="whitespace-nowrap rounded bg-amber-500/15 px-1.5 py-0.5 font-semibold text-amber-600"
                  >
                    보너스 1주당 {groupDigits(n.dividend)}원
                  </span>
                ) : null}
                {n.source && <span className="truncate text-muted">{n.source}</span>}
                <span className="ml-auto shrink-0 text-muted">{agoText(n.hoursAgo)}</span>
              </div>
              {n.url ? (
                // 실제 뉴스: 제목을 누르면 언론사 원문 (본문은 가져오지 않는다)
                <a href={n.url} target="_blank" rel="noopener noreferrer" className="mt-1.5 block font-medium hover:underline">
                  {n.title}
                </a>
              ) : (
                <p className="mt-1.5 font-medium">{n.title}</p>
              )}
              {n.body && <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-muted">{n.body}</p>}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-2 flex items-center justify-between gap-2">
        <p className="text-xs text-muted">
          {realNews.length > 0
            ? "뉴스는 네이버 뉴스 검색 결과예요. 제목을 누르면 언론사 원문으로 이동해요. 호재·악재는 제목 키워드로 자동 분류해요."
            : "모의 뉴스예요. 호재·악재는 제목 키워드로 자동 분류해요."}
        </p>
        <Link href="/news" className="shrink-0 text-xs font-medium text-muted hover:text-foreground hover:underline">
          전체 작품 소식 →
        </Link>
      </div>
    </div>
  );
}
