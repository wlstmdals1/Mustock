"use client";

import { createContext, Suspense, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { NotebookPen, Plus, Share2 } from "lucide-react";
import { AuthGate } from "@/app/components/AuthGate";
import { useAuth } from "@/app/lib/auth-context";
import { useDiary, usePlans } from "@/app/lib/diary";
import { bookNo, daysUntil, defaultEntryDate, milestoneBadges, watchRounds, type DiaryEntry, type DiaryPlan } from "@/app/lib/diary-stats";
import { Ticket } from "@/app/components/Ticket";
import { DIARY_NEW_EVENT } from "@/app/lib/section";
import { useKstToday } from "@/app/lib/today";
import { readRecordParams, type RecordParams } from "@/app/lib/diary-share";
import { EntrySheet, type Saved } from "./EntrySheet";
import { TicketShareSheet } from "./ShareImage";
import { Poster } from "./parts";
import { DiarySample, RecapSample } from "@/app/components/DiarySample";

// 다이어리 구역의 모든 화면(내 일지·달력·작품별)이 같이 쓰는 틀:
// 로그인 확인 → 내 기록을 한 번만 불러와 나눠 주고, 기록하기·고치기 시트를 연다 (폰 하단 탭 바의 '기록' 버튼도 여기로)

// entry: 고치기 · date: 그날로 새 기록 · work: 이 작품으로 새 기록, 이름·분야를 다시 적지 않는다 (회전문 관객의 '또 보러 감')
// search: 이 이름·분야를 미리 채워 둔다 (뮤즈증권 작품 화면의 '일지에 기록' → /diary?record=제목&kind=show|movie&category=연극&code=작품코드).
// 같이 본 친구가 보낸 링크면 날짜·시각·공연장·캐스트도 (diary-share.ts shareRecordPath)
// 작품 코드가 있으면 그 작품으로 기록한다 (출연진 목록·포스터·공연장을 받아 오고, 작품별 화면에 아직 못 본 캐스트가 나온다)
export type StartWork = { code: string; title: string; category: DiaryEntry["category"]; poster?: string; venue?: string };
export type StartSearch = RecordParams;
// plan: 예매한 공연 고치기 (그날이 지났으면 관람 기록으로 바꾸기)
export type Editing = { entry?: DiaryEntry; plan?: DiaryPlan; date?: string; work?: StartWork; search?: StartSearch };

// 주소의 ?record= (뮤즈증권에서 넘어올 때)를 읽어 알려 준다.
// Next 가 주는 값(useSearchParams)으로 읽는다: 다른 화면에서 링크로 넘어오면 Next 는 화면을 그린 '뒤에' 주소를 바꿔서,
// 그리는 동안 window.location 을 읽으면 아직 이전 화면 주소였다 (작품 화면의 '일지에 기록'이 시트를 못 열었다).
// useSearchParams 는 Suspense 안에서만 쓸 수 있어 따로 떼어 둔다 (정적으로 그리는 화면)
// 주소 글자 그대로를 열쇠로 (읽은 값은 매번 새 객체라 열쇠로 쓰면 계속 다시 연다)
function RecordFromUrl({ onFound }: { onFound: (s: StartSearch) => void }) {
  const qs = useSearchParams().toString();
  useEffect(() => {
    const s = readRecordParams(new URLSearchParams(qs));
    if (s) onFound(s);
  }, [qs, onFound]);
  return null;
}

interface DiaryPage {
  entries: DiaryEntry[];
  rounds: Map<string, number>; // 기록 id → 몇 번째 관람
  badges: Map<string, string>; // 기록 id → 기념 뱃지(있으면)
  fresh: string | null; // 방금 남긴 기록 id (목록에서 잠깐 표시)
  plans: DiaryPlan[]; // 예매한 공연
  today: string;
  open: (e: Editing) => void;
  // 한 달 다이어리(/diary)은 기록 창을 시트로 띄우지 않고 다이어리 장 안에 직접 펼친다 (Notebook.tsx) — 그때 쓰는 값
  uid: string;
  editing: Editing | null;
  close: () => void;
  saved: (s: Saved) => void;
}

const Ctx = createContext<DiaryPage | null>(null);

export function useDiaryPage(): DiaryPage {
  const v = useContext(Ctx);
  if (!v) throw new Error("useDiaryPage must be used within DiaryShell");
  return v;
}

export function DiaryShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, ready, unlocked, requestUnlock } = useAuth();
  const [editing, setEditing] = useState<Editing | null>(null);
  const [pendingRecord, setPendingRecord] = useState<StartSearch | null>(null);

  // 뮤즈증권에서 '일지에 기록'으로 왔으면: 로그인·잠금이 풀린 뒤 그 작품 이름·분야를 채운 기록하기 시트를 연다.
  // 주소의 ?record= 는 지운다 (새로고침해도 또 열리지 않게)
  useEffect(() => {
    if (!pendingRecord || !ready || !user || !unlocked) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 로그인 확인이 끝난 뒤 한 번 연다
    setEditing({ search: pendingRecord });
    setPendingRecord(null);
    window.history.replaceState(null, "", window.location.pathname);
  }, [pendingRecord, ready, user, unlocked]);

  // 폰 하단 탭 바의 '기록': 로그인 전이면 로그인으로, 잠겨 있으면 잠금부터
  useEffect(() => {
    const onNew = async () => {
      if (!ready) return;
      if (!user) {
        router.push(`/login?next=${encodeURIComponent(pathname)}`);
        return;
      }
      if (unlocked || (await requestUnlock())) setEditing({});
    };
    window.addEventListener(DIARY_NEW_EVENT, onNew);
    return () => window.removeEventListener(DIARY_NEW_EVENT, onNew);
  }, [ready, user, unlocked, requestUnlock, router, pathname]);

  // 로그인 상태를 알기 전(서버가 그린 화면 = 검색엔진이 읽는 화면): 소개와 '불러오는 중'을 같이 그려 두고
  // 이 브라우저에서 로그인한 적 있는 회원(<html data-member>, 첫 페인트 전에 붙는다)은 '불러오는 중'만, 아니면 소개만 보이게 (globals.css).
  // 예전엔 '불러오는 중…' 한 줄만 그려서 검색엔진에 제목도 설명도 없는 빈 화면으로 보였다
  const recordParam = (
    <Suspense fallback={null}>
      <RecordFromUrl onFound={setPendingRecord} />
    </Suspense>
  );

  if (!ready) {
    return (
      <>
        {recordParam}
        <div className="diary-intro">
          <Intro />
        </div>
        <p className="diary-loading py-20 text-center text-sm text-muted">불러오는 중…</p>
      </>
    );
  }

  return (
    <>
      {recordParam}
      <AuthGate preview={<Intro />}>
        <Loaded editing={editing} setEditing={setEditing}>
          {children}
        </Loaded>
      </AuthGate>
    </>
  );
}

function Loaded({ editing, setEditing, children }: { editing: Editing | null; setEditing: (e: Editing | null) => void; children: ReactNode }) {
  const { user } = useAuth();
  const pathname = usePathname();
  const notebook = pathname === "/diary"; // 한 달 다이어리: 기록 창·방금 남긴 티켓을 다이어리가 직접 그린다
  const { entries, error, retry } = useDiary(user?.id);
  const plans = usePlans(user?.id);
  const today = useKstToday();
  const rounds = useMemo(() => watchRounds(entries ?? []), [entries]);
  const badges = useMemo(() => milestoneBadges(entries ?? []), [entries]);
  const [saved, setSaved] = useState<Saved | null>(null);
  const [sharing, setSharing] = useState<DiaryEntry | null>(null); // 방금 남긴 기록을 티켓 그림으로
  // 기념 도장 순간의 손그림은 저장 직후 바로 떠야 해서 미리 받아 둔다 (15KB)
  useEffect(() => {
    new Image().src = CHEER;
  }, []);
  const value = useMemo(
    () =>
      entries && user
        ? { entries, rounds, badges, fresh: saved?.id ?? null, plans, today, open: setEditing, uid: user.id, editing, close: () => setEditing(null), saved: setSaved }
        : null,
    [entries, rounds, badges, saved, plans, today, setEditing, user, editing]
  );

  if (!user) return null;
  if (error) {
    return (
      <div role="alert" className="mx-auto max-w-sm py-16 text-center">
        <p className="font-semibold">관람 기록을 불러오지 못했어요</p>
        <p className="mt-1 text-sm text-muted">기록은 그대로 있어요. 네트워크를 확인하고 다시 불러와 주세요.</p>
        <button type="button" onClick={retry} className="mt-4 rounded-xl bg-accent px-5 py-2.5 font-semibold text-background hover:opacity-90">
          다시 불러오기
        </button>
      </div>
    );
  }
  if (!value) return <p className="py-16 text-center text-sm text-muted">불러오는 중…</p>;
  return (
    <Ctx.Provider value={value}>
      {children}
      {editing && !notebook && (
        <EntrySheet
          uid={user.id}
          entries={entries ?? []}
          entry={editing.entry}
          round={editing.entry && rounds.get(editing.entry.id)}
          badge={editing.entry && badges.get(editing.entry.id)}
          plan={editing.plan}
          startWork={editing.work}
          startSearch={editing.search}
          defaultDate={editing.date ?? defaultEntryDate(today)}
          today={today}
          onClose={() => setEditing(null)}
          onSaved={setSaved}
        />
      )}
      <SavedStamp saved={saved} value={value} quiet={notebook} onDone={() => setSaved(null)} onShare={setSharing} />
      {sharing && (
        <TicketShareSheet
          e={sharing}
          round={rounds.get(sharing.id) ?? 1}
          badge={badges.get(sharing.id)}
          no={bookNo(entries ?? [], sharing.id)}
          onClose={() => setSharing(null)}
        />
      )}
    </Ctx.Provider>
  );
}

const CHEER = "/diary/cheer.webp"; // 티켓을 흔들며 폴짝 뛰는 아이 (첫 화면 그림일기의 '나', 원본 assets/diary-doodle/extras.html)

// 방금 남긴 기록: 티켓이 올라오고 절취선이 그어진 뒤 회차 숫자가 도장처럼 찍힌다 (globals.css ticket-stamp).
// 화면 읽기 프로그램에는 늘 붙어 있는 알림 칸으로 '3회차 기록을 남겼어요'. 연결이 느리면 '연결되면 저장돼요'
// quiet: 한 달 다이어리는 방금 남긴 티켓을 다이어리 장에 스크랩하는 모습으로 보여 주므로 떠 있는 티켓은 그리지 않는다 (알림 글은 그대로)
function SavedStamp({ saved, value, quiet, onDone, onShare }: { saved: Saved | null; value: DiaryPage | null; quiet: boolean; onDone: () => void; onShare: (e: DiaryEntry) => void }) {
  const e = saved && value?.entries.find((x) => x.id === saved.id);
  const plan = saved && !e ? value?.plans.find((x) => x.id === saved.id) : undefined;
  const round = e ? (value?.rounds.get(e.id) ?? 1) : 0;
  const isEntry = Boolean(e); // 기록이 다시 불려 와도(저장 확인) 타이머를 새로 걸지 않게
  const left = plan && value ? daysUntil(plan.date, value.today) : 0;
  // 손가락·마우스가 닿아 있거나 초점이 안에 있으면 사라지지 않는다 (공유 버튼을 누르려는 사람을 시간으로 쫓지 않게)
  // 붙잡은 기록 id 로 기억한다 (알림이 닫히면 pointerleave 가 오지 않아도 다음 알림은 다시 저절로 닫히게)
  const [holdFor, setHoldFor] = useState<string | null>(null);
  const hold = Boolean(saved) && holdFor === saved?.id;
  useEffect(() => {
    if (!saved || hold) return;
    // 관람 기록은 '티켓 그림으로 공유'를 누를 틈을 넉넉히
    const t = setTimeout(onDone, saved.slow ? 6000 : isEntry ? 8000 : 3200);
    return () => clearTimeout(t);
  }, [saved, onDone, isEntry, hold]);
  const message = !saved
    ? ""
    : saved.slow
      ? "연결이 느려요. 기록은 이 기기에 두었다가 연결되면 저장돼요."
      : e
        ? `${e.title} ${round}회차 기록을 남겼어요.`
        : plan
          ? `${plan.title} 예매를 남겼어요. ${left > 0 ? `${left}일 남았어요.` : "오늘이에요."}`
          : "기록을 저장했어요.";
  const [y, m, d] = e ? e.date.split("-") : [];
  return (
    <>
      <p role="status" className="sr-only">
        {message}
      </p>
      {saved && plan && (
        <button
          type="button"
          onClick={onDone}
          aria-hidden
          tabIndex={-1}
          className="fixed inset-x-4 bottom-24 z-40 mx-auto block max-w-sm text-left md:bottom-8"
        >
          <div className="ticket-stamp">
            <Ticket
              size="sm"
              kicker={saved.slow ? "연결되면 저장돼요" : "예매를 남겼어요"}
              title={plan.title}
              poster={<Poster e={plan} />}
              details={<span>{[plan.category, plan.venue].filter(Boolean).join(" · ")}</span>}
              stubText={left > 0 ? { big: `D-${left}`, label: "예매" } : { big: "오늘", label: "관람일" }}
              date={`${plan.date.slice(5, 7)}.${plan.date.slice(8, 10)}`}
              when={plan.time}
            />
          </div>
        </button>
      )}
      {saved && e && !quiet && (
        // 아래 목록 티켓과 겹쳐 보이지 않게 화면 아래를 어둡게 가린다
        <div aria-hidden className="pointer-events-none fixed inset-x-0 bottom-0 z-30 h-80 bg-gradient-to-t from-background via-background/85 to-transparent" />
      )}
      {saved && e && !quiet && (
        <div
          className="fixed inset-x-4 bottom-24 z-40 mx-auto max-w-sm md:bottom-8"
          onPointerEnter={() => setHoldFor(saved.id)}
          onPointerLeave={() => setHoldFor(null)}
          onFocus={() => setHoldFor(saved.id)}
          onBlur={() => setHoldFor(null)}
        >
          {/* 기념 도장(통산 n번째·회전문 기념·첫 연극…)이 찍힐 때만 티켓 위에서 아이가 함께 기뻐한다 */}
          {!saved.slow && value?.badges.get(e.id) && (
            // eslint-disable-next-line @next/next/no-img-element -- 작은 정적 손그림, 꾸밈이라 화면 읽기에서 뺀다
            <img src={CHEER} width={300} height={258} alt="" aria-hidden className="ticket-stamp pointer-events-none absolute -top-[92px] right-20 h-[86px] w-auto" />
          )}
        <button type="button" onClick={onDone} aria-hidden tabIndex={-1} className="block w-full text-left">
          {/* 펀치 홈(mask) 모양을 따라 그림자가 지게 drop-shadow — 떠 있는 티켓 */}
          <div className="ticket-stamp drop-shadow-[0_14px_28px_rgba(0,0,0,0.75)]">
            <Ticket
              size="sm"
              kicker={saved.slow ? "연결되면 저장돼요" : "기록했어요"}
              title={e.title}
              poster={<Poster e={e} />}
              details={<span>{[e.category, e.venue].filter(Boolean).join(" · ")}</span>}
              badge={value?.badges.get(e.id)}
              round={round}
              date={`${m}.${d}`}
              when={y !== new Date().getFullYear().toString() ? y : undefined}
            />
          </div>
        </button>
        {/* 연결이 느려 아직 저장 전이면 그림을 만들 수 없어 감춘다 */}
        {!saved.slow && (
          <button
            type="button"
            onClick={() => {
              onShare(e);
              onDone();
            }}
            className="ticket-stamp mx-auto mt-2 flex h-11 items-center gap-1.5 rounded-full bg-[#e0b75a] px-5 text-sm font-semibold text-[#17130d] hover:opacity-90"
          >
            <Share2 className="h-4 w-4" aria-hidden />
            티켓 그림으로 공유
          </button>
        )}
        </div>
      )}
    </>
  );
}

// 화면 제목 + 기록하기 버튼 (폰에서는 아래 탭 바의 '기록'이 같은 일을 해서 숨긴다)
export function PageHead({ title, desc }: { title: string; desc: string }) {
  const { open } = useDiaryPage();
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        <p className="mt-0.5 text-[15px] text-muted">{desc}</p>
      </div>
      <button
        type="button"
        onClick={() => open({})}
        className="hidden h-11 shrink-0 items-center gap-1.5 rounded-xl bg-accent px-4 font-semibold text-background hover:opacity-90 md:flex"
      >
        <Plus className="h-4 w-4" aria-hidden />
        기록하기
      </button>
    </div>
  );
}

// 로그인 전: 다이어리로 무엇을 할 수 있는지 + 로그인
function Intro() {
  const pathname = usePathname();
  // 로그인하고 돌아올 주소 (뮤즈증권에서 온 ?record= 도 그대로 — 서버 화면과 어긋나지 않게 그린 뒤에 붙인다)
  const [next, setNext] = useState(pathname);
  const [fromFriend, setFromFriend] = useState<StartSearch | null>(null); // 같이 본 친구가 보낸 링크로 왔으면
  // 주소를 확인했는지: 친구 링크면 그림일기를 쓰지 않으므로, 확인 전에는 그림을 그리지 않는다 (안 쓸 그림 213KB 를 받고 잠깐 보였다 사라졌다)
  const [checked, setChecked] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 주소의 검색어는 브라우저에서만 안다
    setNext(window.location.pathname + window.location.search);
    const s = readRecordParams(new URLSearchParams(window.location.search));
    if (s?.shared) setFromFriend(s);
    setChecked(true);
  }, []);
  const points = [
    { title: "n회차 자동 계산", desc: "같은 작품을 다시 보면 몇 번째 관람인지 세어 드려요. 회전문 관객이라면 시즌·지역 공연이 달라도 한 작품으로 이어져요." },
    { title: "그날의 캐스트·좌석·감정", desc: "그날 본 배우와 좌석, 별점, 감정 태그, 한 줄 메모, 내 사진까지 티켓 한 장에 남겨요. 뮤즈증권에서 넘어온 작품은 출연진 목록에서 골라, 캐스트 조합별 관람 횟수와 아직 못 본 캐스트까지 알려 드려요." },
    { title: "한 달짜리 다이어리", desc: "첫 장의 달력에 본 날마다 금빛 펀치가 찍히고, 본 공연마다 티켓이 다이어리에 스크랩돼요. 장을 넘기며 읽고, 스티커로 꾸미고, 맨 뒷장에서 이달 작품별 횟수를 봐요. 한 달이 지나면 새 다이어리가 생기고 지난 다이어리는 책장에 꽂혀요." },
    { title: "연말 결산", desc: "올해 몇 번 봤는지, 티켓값은 얼마였는지, 가장 많이 본 작품·배우는 누구인지 정리해 스토리용 결산 그림으로 만들어 드려요." },
  ];
  // 연말 결산 화면에서는 결산 설명을 맨 위로
  const lead: Record<string, string> = { "/diary/recap": "연말 결산" };
  const shown = [...points].sort((x, y) => Number(y.title === lead[pathname]) - Number(x.title === lead[pathname]));
  const recap = pathname === "/diary/recap";
  const cta = (
    <div className={`flex flex-wrap items-center gap-x-4 gap-y-2 ${fromFriend?.shared || recap ? "mt-4" : "mt-5"}`}>
      <Link
        href={`/login?next=${encodeURIComponent(next)}`}
        className="inline-block rounded-xl bg-accent px-5 py-2.5 font-semibold text-background hover:opacity-90"
      >
        {fromFriend?.shared ? "로그인하고 이 기록 받기" : "기록 시작하기"}
      </Link>
      <p className="text-sm text-muted">무료 · 일지는 나만 봐요 · Google 계정이나 게스트로 바로 시작</p>
    </div>
  );
  return (
    <>
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#e0b75a]/15 text-[#e0b75a]">
          <NotebookPen className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">뮤즈다이어리</h1>
          <p className="mt-0.5 text-[15px] text-muted">뮤지컬·연극 관극 일지와 영화 관람 기록을 한곳에 남기는 나만의 일지예요.</p>
        </div>
      </div>
      {fromFriend?.shared ? (
        // 친구가 보낸 링크로 왔으면: 예시 대신 그 공연이 내 티켓이 된 모습 (회차는 로그인하면 내 일지로 세어 준다)
        <section aria-label="친구가 보낸 관람 기록" className="mt-6 max-w-md">
          <p role="status" className="font-semibold">
            같이 본 친구가 이 공연을 보냈어요
          </p>
          <div className="mt-3">
            <Ticket
              kicker={<span className="truncate">{[fromFriend.category ?? (fromFriend.kind === "movie" ? "영화" : "공연"), fromFriend.shared.venue].filter(Boolean).join(" · ")}</span>}
              title={fromFriend.q}
              details={fromFriend.shared.cast.length > 0 ? <span>{fromFriend.shared.cast.join(" · ")}</span> : undefined}
              stubText={{ big: "?", label: "내 회차" }}
              date={`${fromFriend.shared.date.slice(5, 7)}.${fromFriend.shared.date.slice(8, 10)}`}
              when={fromFriend.shared.time}
            />
          </div>
          <p className="mt-2 text-sm text-muted">로그인하면 이 공연이 채워진 기록 창이 열려요. 내 좌석과 별점만 더하면 몇 번째 관람인지 세어 드려요.</p>
        </section>
      ) : recap ? (
        /* 연말 결산 화면: 결산 그림 예시 */
        <div className="mt-6">
          <RecapSample />
        </div>
      ) : null}
      {cta}
      {!fromFriend?.shared && !recap && (
        <>
          {/* 이렇게 남아요: 무엇을 받는지 먼저 (예시 티켓) */}
          <div className="mt-6 max-w-md">
            <DiarySample />
          </div>
          {/* 그림일기: 관람 일지의 분위기를 보태는 작은 보조 그림 (예시보다 앞서지 않게).
              원본은 Rough.js·개구 글꼴로 그린 뒤 한 장(public/diary/doodle.webp)으로 구웠다 — 사이트는 라이브러리·글꼴을 받지 않는다.
              lazy: 이미 로그인한 회원에게는 이 소개가 숨겨져 그려지므로(globals.css diary-intro) 그림을 받지 않게 */}
          {checked && (
            <figure className="mt-6 flex justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element -- 한 장짜리 정적 그림, 크기를 정해 두어 자리가 밀리지 않는다 */}
              <img
                src="/diary/doodle.webp"
                width={960}
                height={1266}
                loading="lazy"
                decoding="async"
                alt="크레용으로 그린 관극 그림일기: 붉은 막이 열린 무대에서 노래하는 배우와 티켓을 든 관객, 아래에 '벌써 세 번째 봤다! 또 보고 싶다.' 손글씨"
                className="h-auto w-full max-w-[240px]"
              />
            </figure>
          )}
        </>
      )}
      <div className="mt-6 rounded-2xl border border-foreground/10 p-6">
        <ul className="flex flex-col gap-4">
          {shown.map((p) => (
            <li key={p.title}>
              <p className="font-semibold">{p.title}</p>
              <p className="mt-0.5 text-sm text-muted">{p.desc}</p>
            </li>
          ))}
        </ul>
        <Link href="/diary-guide" className="mt-5 inline-flex min-h-11 items-center text-sm font-semibold text-[#e0b75a] hover:underline">
          관극 일지 쓰는 법·회전문 회차 세는 법 보기 →
        </Link>
      </div>
    </>
  );
}
