"use client";

import { createContext, Suspense, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { NotebookPen, Plus } from "lucide-react";
import { AuthGate } from "@/app/components/AuthGate";
import { useAuth } from "@/app/lib/auth-context";
import { useDiary } from "@/app/lib/diary";
import { milestoneBadges, watchRounds, type DiaryEntry } from "@/app/lib/diary-stats";
import { DIARY_NEW_EVENT } from "@/app/lib/section";
import { useKstToday } from "@/app/lib/today";
import { EntrySheet } from "./EntrySheet";
import { DiarySample, RecapSample } from "@/app/components/DiarySample";

// 다이어리 구역의 모든 화면(내 일지·달력·작품별)이 같이 쓰는 틀:
// 로그인 확인 → 내 기록을 한 번만 불러와 나눠 주고, 기록하기·고치기 시트를 연다 (폰 하단 탭 바의 '기록' 버튼도 여기로)

// entry: 고치기 · date: 그날로 새 기록 · work: 이 작품으로 새 기록, 이름·분야를 다시 적지 않는다 (회전문 관객의 '또 보러 감')
// search: 이 이름·분야를 직접 입력 칸에 미리 채워 둔다 (뮤즈증권 작품 화면의 '일지에 기록' → /diary?record=제목&kind=show|movie)
export type StartWork = { code: string; title: string; category: DiaryEntry["category"]; poster?: string; venue?: string };
export type StartSearch = { q: string; kind: "show" | "movie" };
type Editing = { entry?: DiaryEntry; date?: string; work?: StartWork; search?: StartSearch };

// 주소의 ?record= (뮤즈증권에서 넘어올 때)를 읽어 알려 준다.
// Next 가 주는 값(useSearchParams)으로 읽는다: 다른 화면에서 링크로 넘어오면 Next 는 화면을 그린 '뒤에' 주소를 바꿔서,
// 그리는 동안 window.location 을 읽으면 아직 이전 화면 주소였다 (작품 화면의 '일지에 기록'이 시트를 못 열었다).
// useSearchParams 는 Suspense 안에서만 쓸 수 있어 따로 떼어 둔다 (정적으로 그리는 화면)
function RecordFromUrl({ onFound }: { onFound: (s: StartSearch) => void }) {
  const params = useSearchParams();
  const q = params.get("record")?.trim().slice(0, 50);
  const kind = params.get("kind") === "movie" ? "movie" : "show";
  useEffect(() => {
    if (q) onFound({ q, kind });
  }, [q, kind, onFound]);
  return null;
}

interface DiaryPage {
  entries: DiaryEntry[];
  rounds: Map<string, number>; // 기록 id → 몇 번째 관람
  badges: Map<string, string>; // 기록 id → 기념 뱃지(있으면)
  today: string;
  open: (e: Editing) => void;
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
  const { entries, error, retry } = useDiary(user?.id);
  const today = useKstToday();
  const rounds = useMemo(() => watchRounds(entries ?? []), [entries]);
  const badges = useMemo(() => milestoneBadges(entries ?? []), [entries]);
  const value = useMemo(
    () => (entries ? { entries, rounds, badges, today, open: setEditing } : null),
    [entries, rounds, badges, today, setEditing]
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
      {editing && (
        <EntrySheet
          uid={user.id}
          entry={editing.entry}
          startWork={editing.work}
          startSearch={editing.search}
          defaultDate={editing.date ?? today}
          today={today}
          onClose={() => setEditing(null)}
        />
      )}
    </Ctx.Provider>
  );
}

// 화면 제목 + 기록하기 버튼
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
        className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-accent px-4 font-semibold text-background hover:opacity-90"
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
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 주소의 검색어는 브라우저에서만 안다
    setNext(window.location.pathname + window.location.search);
  }, []);
  const points = [
    { title: "n회차 자동 계산", desc: "같은 작품을 다시 보면 몇 번째 관람인지 세어 드려요. 회전문 관객이라면 시즌·지역 공연이 달라도 한 작품으로 이어져요." },
    { title: "그날의 캐스트", desc: "KOPIS·KOBIS 출연진 목록에서 그날 본 배우를 골라 남겨요. 캐스트 조합별 관람 횟수와 아직 못 본 캐스트도 알려 드려요." },
    { title: "달력과 작품별 모아 보기", desc: "달력에 포스터로 모아 보고, 작품마다 몇 번 봤는지·어떤 배우를 봤는지 확인해요." },
    { title: "연말 결산", desc: "올해 몇 번 봤는지, 티켓값은 얼마였는지, 가장 많이 본 작품·배우는 누구인지 정리해 스토리용 결산 그림으로 만들어 드려요." },
  ];
  // 지금 화면(달력·작품별·연말 결산)에 맞는 설명을 맨 위로 — 탭마다 같은 소개만 나와 고장 난 것처럼 보였다
  const lead: Record<string, string> = { "/diary/calendar": "달력과 작품별 모아 보기", "/diary/works": "달력과 작품별 모아 보기", "/diary/recap": "연말 결산" };
  const shown = [...points].sort((x, y) => Number(y.title === lead[pathname]) - Number(x.title === lead[pathname]));
  const recap = pathname === "/diary/recap";
  return (
    <>
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent/15 text-accent">
          <NotebookPen className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">뮤즈다이어리</h1>
          <p className="mt-0.5 text-[15px] text-muted">뮤지컬·연극 관극 일지와 영화 관람 기록을 한곳에 남기는 나만의 일지예요.</p>
        </div>
      </div>
      {/* 이렇게 남아요: 기록 한 장(또는 결산 그림) 예시 */}
      <div className="mt-6">{recap ? <RecapSample /> : <DiarySample />}</div>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Link
          href={`/login?next=${encodeURIComponent(next)}`}
          className="inline-block rounded-xl bg-accent px-5 py-2.5 font-semibold text-background hover:opacity-90"
        >
          기록 시작하기
        </Link>
        <p className="text-sm text-muted">무료 · 일지는 나만 봐요 · Google 계정이나 게스트로 바로 시작</p>
      </div>
      <div className="mt-6 rounded-2xl border border-foreground/10 p-6">
        <ul className="flex flex-col gap-4">
          {shown.map((p) => (
            <li key={p.title}>
              <p className="font-semibold">{p.title}</p>
              <p className="mt-0.5 text-sm text-muted">{p.desc}</p>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
