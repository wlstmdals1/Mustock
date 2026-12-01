"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Check, Headset, Megaphone, NotebookPen, TrendingUp } from "lucide-react";
import { Logo } from "./Logo";
import { DiarySample } from "./DiarySample";
import { PosterThumb } from "./PosterThumb";
import { signClass } from "./ChangeBadge";
import { useAuth } from "@/app/lib/auth-context";
import { useMarket } from "@/app/lib/market";
import { loadDiaryPeek } from "@/app/lib/diary";
import type { DiaryEntry } from "@/app/lib/diary-stats";
import { changeRate } from "@/app/lib/explore";
import { pct } from "@/app/lib/format";
import { useKstToday } from "@/app/lib/today";
import { markIntroSeen } from "@/app/lib/member-hint";

// 뮤즈닷컴 첫 화면: 중심 메시지 한 문장 + 두 서비스로 들어가는 카드 (메시지 순서대로 기록 → 응원: 다이어리가 앞) + 서비스마다 지금 상황 한 줄
// 카드가 나란히 놓이는 넓은 화면(@3xl)은 스크롤 없이 한 화면에: 높이 820px 이하면 간격·제목을 줄이고 아래 도움말 줄(머리글 메뉴와 같다)을 접고
// 거래 활발은 2편만, 700px 이하면 기능 목록(체크 세 줄)도 접는다 — 서비스 한 줄 소개는 카드 제목 아래에 남는다. 폰은 원래처럼 스크롤
export function PortalHome() {
  // 여기서 두 서비스를 이미 소개했으니, 증권으로 가면 같은 소개(막)를 다시 보여 주지 않는다 (주소로 /stock 에 바로 온 사람은 그대로 소개)
  useEffect(() => markIntroSeen(false), []);
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 @3xl:py-10 @3xl:[@media(max-height:820px)]:py-6 @3xl:[@media(max-height:700px)]:py-4">
      <div className="text-center">
        <h1 className="flex items-center justify-center gap-2 text-3xl font-extrabold tracking-tight @3xl:text-5xl @3xl:[@media(max-height:820px)]:text-4xl">
          <Logo className="h-[0.96em] w-[1.3em]" />
          뮤즈닷컴
        </h1>
        <p className="mt-3 text-balance text-[15px] text-muted @3xl:text-lg @3xl:[@media(max-height:820px)]:mt-2 @3xl:[@media(max-height:820px)]:text-base">본 작품은 기록하고, 좋아하는 작품은 응원하세요</p>
      </div>

      <div className="mt-10 grid gap-4 @3xl:mt-8 @3xl:grid-cols-2 @3xl:[@media(max-height:820px)]:mt-6">
        <ServiceCard
          href="/diary"
          name="뮤즈다이어리"
          tagline="본 작품을 티켓으로 남기는 관람 일지"
          Icon={NotebookPen}
          tint="#e0b75a"
          features={["회전문 관객을 위한 n회차 자동 계산", "그날 본 캐스트·좌석·감정·내 사진 기록", "캐스트 조합 · 달력 · 연말 결산"]}
          peek={<DiaryPeek />}
        />
        <ServiceCard
          href="/stock"
          name="뮤즈증권"
          tagline="좋아하는 작품의 흥행을 응원하는 모의투자"
          Icon={TrendingUp}
          tint="#f04452"
          features={["가상 1,000만 원으로 무료로 시작", "흥행할수록 오르는 가치 · 응원 화환", "화환 순위 · 포스터 카드 수집"]}
          peek={<MarketPeek />}
        />
      </div>

      <nav aria-label="도움말" className="mt-10 flex flex-wrap justify-center gap-2 text-sm @3xl:mt-8 @3xl:[@media(max-height:820px)]:hidden">
        {[
          { href: "/notices", label: "공지사항", Icon: Megaphone },
          { href: "/guide", label: "이용 안내", Icon: BookOpen },
          { href: "/support", label: "고객센터", Icon: Headset },
        ].map(({ href, label, Icon }) => (
          <Link key={href} href={href} className="hit-44 flex h-10 items-center gap-1.5 rounded-full border border-foreground/10 px-4 text-muted hover:text-foreground">
            <Icon className="h-4 w-4" aria-hidden />
            {label}
          </Link>
        ))}
      </nav>
    </div>
  );
}

function ServiceCard({
  href,
  name,
  tagline,
  Icon,
  tint,
  features,
  peek,
}: {
  href: string;
  name: string;
  tagline: string;
  Icon: typeof TrendingUp;
  tint: string;
  features: string[];
  peek: ReactNode;
}) {
  return (
    <section aria-labelledby={`svc-${href}`} className="flex flex-col rounded-3xl border border-foreground/10 bg-foreground/[0.02] p-6 @3xl:[@media(max-height:820px)]:p-5">
      <div className="flex items-center gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl" style={{ backgroundColor: `${tint}26`, color: tint }}>
          <Icon className="h-6 w-6" aria-hidden />
        </span>
        <div>
          <h2 id={`svc-${href}`} className="text-xl font-bold">
            {name}
          </h2>
          <p className="text-sm text-muted">{tagline}</p>
        </div>
      </div>
      <ul className="mt-5 flex flex-col gap-2 text-[15px] @3xl:[@media(max-height:820px)]:mt-4 @3xl:[@media(max-height:820px)]:gap-1.5 @3xl:[@media(max-height:700px)]:hidden">
        {features.map((f) => (
          <li key={f} className="flex items-start gap-2">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-good" aria-hidden />
            {f}
          </li>
        ))}
      </ul>
      <div className="mt-5 flex-1 @3xl:[@media(max-height:820px)]:mt-4">{peek}</div>
      <Link
        href={href}
        onClick={href === "/stock" ? () => markIntroSeen(true) : undefined}
        className="mt-6 flex h-12 items-center justify-center gap-1.5 rounded-xl bg-accent font-semibold text-background hover:opacity-90 @3xl:[@media(max-height:820px)]:mt-4 @3xl:[@media(max-height:820px)]:h-11"
      >
        {name} 들어가기
        <ArrowRight className="h-4 w-4" aria-hidden />
      </Link>
    </section>
  );
}

// 뮤즈증권: 지금 거래가 활발한 작품 3개
function MarketPeek() {
  const { listings, lives } = useMarket();
  const hot = useMemo(
    () =>
      listings
        .filter((l) => lives[l.id])
        .sort((a, b) => lives[b.id].heat - lives[a.id].heat)
        .slice(0, 3),
    [listings, lives]
  );
  if (!hot.length) return null;
  return (
    <div className="rounded-2xl bg-foreground/[0.04] p-3">
      <p className="px-1 text-xs font-semibold text-muted">지금 거래 활발</p>
      <ul className="mt-2 flex flex-col gap-1">
        {hot.map((l, i) => {
          const rate = changeRate(lives[l.id]);
          return (
            <li key={l.id} className={i === 2 ? "@3xl:[@media(max-height:820px)]:hidden" : ""}>
              <Link href={`/listing/${l.id}`} className="flex items-center gap-3 rounded-xl p-1.5 hover:bg-foreground/[0.06]">
                <PosterThumb l={l} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{l.title}</span>
                  <span className="block text-xs text-muted">{l.category}</span>
                </span>
                <span className={`shrink-0 text-sm font-semibold tabular-nums ${signClass(rate)}`}>{pct(rate)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// 뮤즈다이어리: 로그인했고 잠금이 풀려 있으면 올해 관람 수·최근 기록, 아니면 안내 한 줄
// 일지 전체를 실시간으로 읽지 않고 그해 횟수(세기만)와 최근 기록 하나만 한 번 읽는다 (loadDiaryPeek)
function DiaryPeek() {
  const { user, unlocked } = useAuth();
  const today = useKstToday();
  const year = today.slice(0, 4);
  const uid = user && unlocked ? user.id : undefined;
  const [peek, setPeek] = useState<{ key: string; count: number; last?: DiaryEntry } | null>(null);
  const key = `${uid}|${year}`;
  useEffect(() => {
    if (!uid) return;
    let alive = true;
    loadDiaryPeek(uid, year)
      .then((p) => alive && setPeek({ key, ...p }))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [uid, year, key]);
  const mine = uid && peek?.key === key ? peek : null;
  if (!mine) {
    return (
      <div className="flex flex-col gap-2">
        <DiarySample compact />
        <p className="px-1 text-xs text-muted">일지는 나만 볼 수 있어요. Google 계정이나 게스트로 바로 시작해요.</p>
      </div>
    );
  }
  const last = mine.last;
  return (
    <div className="rounded-2xl bg-foreground/[0.04] p-4">
      <p className="text-sm text-muted">{year}년 내 관람</p>
      <p className="mt-1">
        <span className="text-3xl font-extrabold tabular-nums">{mine.count}</span>
        <span className="ml-1 text-muted">번</span>
      </p>
      <p className="mt-1 truncate text-sm text-muted">{last ? `최근: ${last.title} (${last.date.slice(5).replace("-", "/")})` : "아직 기록이 없어요. 첫 관람을 남겨 보세요."}</p>
    </div>
  );
}
