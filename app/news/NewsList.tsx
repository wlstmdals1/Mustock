"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ChevronRight, Clapperboard, Megaphone, TrendingUp, X } from "lucide-react";
import { CATEGORY_COLOR, type Category } from "@/app/lib/data";
import { IMPACT_LABEL, kindLabel, type Impact, type NewsKind } from "@/app/lib/feed";

// 소식 목록에 필요한 값만 (작품 전체를 넘기면 가격 기록까지 실려 무겁다)
export interface NewsItem {
  id: string;
  workTitle?: string;
  category?: Category;
  kind: NewsKind;
  impact: Impact;
  impactClass: string;
  title: string;
  body: string;
  iso: string;
  date: string; // 서버에서 한국 시간으로 만든 표시용 날짜
}

type KindKey = "box" | "story";
const kindOf = (i: NewsItem): KindKey => (i.kind === "공시" ? "box" : "story");

const KINDS = [
  { key: "box", Icon: TrendingUp, title: "흥행 발표", desc: "순위 변동·관객 돌파·개봉·개막 소식을 매일 자동으로", tone: "bg-red-600/10 text-up", empty: "아직 흥행 발표가 없어요" },
  { key: "story", Icon: Clapperboard, title: "작품 소식", desc: "캐스팅·일정·관람평 요약", tone: "bg-sky-600/10 text-sky-600", empty: "아직 작품 소식이 없어요" },
] as const;

// 주소의 ?kind= 로 종류를 고른다 (페이지는 미리 그려 두고, 고르기만 브라우저에서)
export function NewsListFromUrl({ items }: { items: NewsItem[] }) {
  return <NewsList items={items} kind={useSearchParams().get("kind")} />;
}

// 같은 날·같은 종류·같은 제목이 이어지면 한 줄로 (같은 날 4편이 개막하면 '개막일 거래 시작'이 4줄 연달아 나왔다)
function groupSame(list: NewsItem[]): NewsItem[][] {
  const out: NewsItem[][] = [];
  for (const a of list) {
    const g = out[out.length - 1];
    if (g && g[0].date === a.date && g[0].kind === a.kind && g[0].title === a.title) g.push(a);
    else out.push([a]);
  }
  return out;
}

// 종류 카드를 누르면 그 종류만 (같은 카드를 다시 누르면 전체)
const PAGE = 20;

export function NewsList({ items, kind }: { items: NewsItem[]; kind?: string | null }) {
  const [limit, setLimit] = useState(PAGE);
  const active = KINDS.find((k) => k.key === kind);
  // 개수·'더 보기'는 묶은 줄 기준
  const count = (key: KindKey) => groupSame(items.filter((i) => kindOf(i) === key)).length;
  const shown = groupSame(active ? items.filter((i) => kindOf(i) === active.key) : items);
  return (
    <>
      <ul className="mt-5 grid gap-2 sm:grid-cols-2">
        {KINDS.map(({ key, Icon, title, desc, tone }) => {
          const on = active?.key === key;
          return (
            <li key={key}>
              <Link
                href={on ? "/news" : `/news?kind=${key}`}
                scroll={false}
                aria-current={on ? "true" : undefined}
                title={on ? "전체 소식 보기" : `${title}만 보기`}
                className={`flex h-full items-start gap-3 rounded-2xl p-3.5 transition-colors ${
                  on
                    ? "bg-foreground/[0.09] ring-2 ring-foreground/25"
                    : `bg-foreground/[0.04] hover:bg-foreground/[0.07] ${active ? "opacity-60 hover:opacity-100" : ""}`
                }`}
              >
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${tone}`}>
                  <Icon className="h-[18px] w-[18px]" />
                </span>
                <span className="min-w-0">
                  <span className="flex items-baseline gap-1.5">
                    <span className="text-sm font-bold">{title}</span>
                    <span className="text-xs tabular-nums text-muted">{count(key).toLocaleString("ko-KR")}건</span>
                  </span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-muted">{desc}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
        <p className="text-xs text-muted">
          흥행 발표는 영화진흥위원회(KOBIS)·공연예술통합전산망(KOPIS) 집계를 바탕으로 해요. 모의투자용 정보이며 투자 권유가 아니에요.
        </p>
        <Link
          href="/notices"
          className="flex min-h-8 shrink-0 items-center gap-1 text-xs font-medium text-amber-600 hover:underline"
        >
          <Megaphone className="h-3.5 w-3.5" />
          운영 공지는 공지사항에서
          <ChevronRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {active && (
        <div className="mt-6 flex items-center justify-between gap-3 text-sm">
          <span>
            <span className="font-bold">{active.title}</span>
            <span className="ml-1.5 tabular-nums text-muted">{shown.length.toLocaleString("ko-KR")}건</span>
          </span>
          <Link href="/news" scroll={false} className="flex items-center gap-1 rounded-full bg-foreground/[0.06] px-3 py-1 text-muted hover:text-foreground">
            <X className="h-3.5 w-3.5" />
            전체 보기
          </Link>
        </div>
      )}

      {shown.length === 0 && <p className="py-16 text-center text-sm text-muted">{active?.empty ?? "아직 소식이 없어요"}</p>}
      <ul className={`flex flex-col ${active ? "mt-2" : "mt-6"}`}>
        {shown.slice(0, limit).map((g) => {
          const a = g[0];
          return g.length === 1 ? (
          <li key={a.id} className="border-b border-foreground/10 py-4 last:border-0">
            {/* 좁은 화면에서는 날짜가 다음 줄로 (배지·날짜 글자는 쪼개지지 않게) */}
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs">
              {a.category && <span role="img" aria-label={a.category} title={a.category} className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: CATEGORY_COLOR[a.category] }} />}
              <span className="min-w-0 truncate font-medium">{a.workTitle ?? "뮤즈증권 공지"}</span>
              <span className="shrink-0 whitespace-nowrap rounded bg-foreground/[0.06] px-1.5 py-0.5">{kindLabel(a.kind)}</span>
              <span className={`shrink-0 whitespace-nowrap rounded px-1.5 py-0.5 font-semibold ${a.impactClass}`}>{IMPACT_LABEL[a.impact]}</span>
              <time className="ml-auto whitespace-nowrap text-muted" dateTime={a.iso}>
                {a.date}
              </time>
            </div>
            <Link href={`/news/${a.id}`} className="mt-1.5 block font-semibold hover:underline">
              {a.title}
            </Link>
            <p className="mt-1 line-clamp-2 text-sm text-muted">{a.body}</p>
          </li>
          ) : (
          // 묶은 줄: 제목은 한 번, 작품은 칩으로 (칩마다 그 작품 기사로)
          <li key={a.id} className="border-b border-foreground/10 py-4 last:border-0">
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs">
              <span className="font-medium tabular-nums">작품 {g.length}편</span>
              <span className="shrink-0 whitespace-nowrap rounded bg-foreground/[0.06] px-1.5 py-0.5">{kindLabel(a.kind)}</span>
              <span className={`shrink-0 whitespace-nowrap rounded px-1.5 py-0.5 font-semibold ${a.impactClass}`}>{IMPACT_LABEL[a.impact]}</span>
              <time className="ml-auto whitespace-nowrap text-muted" dateTime={a.iso}>
                {a.date}
              </time>
            </div>
            <p className="mt-1.5 font-semibold">{a.title}</p>
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {g.map((x) => (
                <li key={x.id}>
                  <Link href={`/news/${x.id}`} className="flex min-h-8 items-center gap-1.5 rounded-full bg-foreground/[0.06] px-3 text-xs font-medium hover:bg-foreground/[0.1]">
                    {x.category && <span role="img" aria-label={x.category} title={x.category} className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: CATEGORY_COLOR[x.category] }} />}
                    {x.workTitle ?? "뮤즈증권 공지"}
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-2 line-clamp-2 text-sm text-muted">{a.body}</p>
          </li>
          );
        })}
      </ul>
      {shown.length > limit && (
        <button type="button" onClick={() => setLimit((n) => n + PAGE)} className="mt-3 w-full rounded-xl bg-foreground/[0.04] py-3 text-sm font-medium hover:bg-foreground/[0.07]">
          더 보기 <span className="tabular-nums text-muted">{limit} / {shown.length}건</span>
        </button>
      )}
    </>
  );
}
