"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { NotebookPen, Plus } from "lucide-react";
import { AuthGate } from "@/app/components/AuthGate";
import { useAuth } from "@/app/lib/auth-context";
import { useDiary } from "@/app/lib/diary";
import { watchRounds, type DiaryEntry } from "@/app/lib/diary-stats";
import { DIARY_NEW_EVENT } from "@/app/lib/section";
import { useKstToday } from "@/app/lib/today";
import { EntrySheet } from "./EntrySheet";

// 다이어리 구역의 모든 화면(내 일지·달력·작품별)이 같이 쓰는 틀:
// 로그인 확인 → 내 기록을 한 번만 불러와 나눠 주고, 기록하기·고치기 시트를 연다 (폰 하단 탭 바의 '기록' 버튼도 여기로)

// entry: 고치기 · date: 그날로 새 기록 · work: 이 작품으로 새 기록 (작품 찾기를 건너뛴다 — 회전문 관객의 '또 보러 감')
export type StartWork = { code: string; title: string; category: DiaryEntry["category"]; poster?: string; venue?: string };
type Editing = { entry?: DiaryEntry; date?: string; work?: StartWork };

interface DiaryPage {
  entries: DiaryEntry[];
  rounds: Map<string, number>; // 기록 id → 몇 번째 관람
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
  if (!ready) {
    return (
      <>
        <div className="diary-intro">
          <Intro />
        </div>
        <p className="diary-loading py-20 text-center text-sm text-muted">불러오는 중…</p>
      </>
    );
  }

  return (
    <AuthGate preview={<Intro />}>
      <Loaded editing={editing} setEditing={setEditing}>
        {children}
      </Loaded>
    </AuthGate>
  );
}

function Loaded({ editing, setEditing, children }: { editing: Editing | null; setEditing: (e: Editing | null) => void; children: ReactNode }) {
  const { user } = useAuth();
  const entries = useDiary(user?.id);
  const today = useKstToday();
  const rounds = useMemo(() => watchRounds(entries ?? []), [entries]);
  const value = useMemo(() => (entries ? { entries, rounds, today, open: setEditing } : null), [entries, rounds, today, setEditing]);

  if (!user) return null;
  if (!value) return <p className="py-16 text-center text-sm text-muted">불러오는 중…</p>;
  return (
    <Ctx.Provider value={value}>
      {children}
      {editing && (
        <EntrySheet
          uid={user.id}
          entry={editing.entry}
          startWork={editing.work}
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
  const points = [
    { title: "n회차 자동 계산", desc: "같은 작품을 다시 보면 몇 번째 관람인지 세어 드려요. 회전문 관객이라면 시즌·지역 공연이 달라도 한 작품으로 이어져요." },
    { title: "그날의 캐스트", desc: "KOPIS·KOBIS 출연진 목록에서 그날 본 배우를 골라 남겨요. 캐스트 조합별 관람 횟수와 아직 못 본 캐스트도 알려 드려요." },
    { title: "달력과 작품별 모아 보기", desc: "달력에 포스터로 모아 보고, 작품마다 몇 번 봤는지·어떤 배우를 봤는지 확인해요." },
    { title: "연말 결산", desc: "올해 몇 번 봤는지, 티켓값은 얼마였는지, 가장 많이 본 작품·배우는 누구인지 정리해 스토리용 결산 그림으로 만들어 드려요." },
  ];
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
      <div className="mt-6 rounded-2xl border border-foreground/10 p-6">
        <ul className="flex flex-col gap-4">
          {points.map((p) => (
            <li key={p.title}>
              <p className="font-semibold">{p.title}</p>
              <p className="mt-0.5 text-sm text-muted">{p.desc}</p>
            </li>
          ))}
        </ul>
        <p className="mt-5 text-sm text-muted">무료이고, 일지는 나만 볼 수 있어요. 게스트로도 바로 시작할 수 있어요.</p>
        <Link
          href={`/login?next=${encodeURIComponent(pathname)}`}
          className="mt-4 inline-block rounded-xl bg-accent px-5 py-2.5 font-semibold text-background hover:opacity-90"
        >
          로그인하고 기록하기
        </Link>
      </div>
    </>
  );
}
