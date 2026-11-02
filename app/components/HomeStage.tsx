"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useMarket } from "@/app/lib/market";
import { CURTAIN_EVENT, CURTAIN_FLAG } from "@/app/lib/member-hint";

const SLOW_MS = 8000;

// 홈 첫 화면의 막: 실제 작품 목록을 받는 동안 닫힌 막을 보여 주고(예시 작품을 진짜처럼 보여 주지 않게), 받으면 양옆으로 열린다.
// 처음 온 사람은 막이 열리며 홈 소개(HomeIntro)를 먼저 본다. 못 받으면 막 위에서 다시 불러온다.
// 다른 화면에서 홈으로 돌아올 때(이미 받은 뒤)는 막 없이 바로. 움직임 줄이기를 켜면 흔들림 없이 닫혀 있다가 바로 사라진다 (globals.css)
export function HomeStage({ children }: { children: ReactNode }) {
  const { listingsLoaded, listingsFailed, reloadListings } = useMarket();
  const ready = listingsLoaded && !listingsFailed;
  // 소개에서 고르고 왔으면(로그인을 거쳐 와서 이미 받은 뒤여도) 막이 열리는 장면을 한 번 보여 준다
  const [gone, setGone] = useState(() => {
    let flagged = false;
    try {
      flagged = sessionStorage.getItem(CURTAIN_FLAG) === "1";
    } catch {}
    return ready && !flagged;
  });

  useEffect(() => {
    try {
      sessionStorage.removeItem(CURTAIN_FLAG);
    } catch {}
    // 같은 화면의 소개에서 '먼저 둘러보기'를 누르면 (숨어 있는 동안 막을 이미 치웠어도) 다시 연다
    const replay = () => setGone(false);
    window.addEventListener(CURTAIN_EVENT, replay);
    return () => window.removeEventListener(CURTAIN_EVENT, replay);
  }, []);
  const [slow, setSlow] = useState(false);
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    if (listingsLoaded) return;
    const t = setTimeout(() => setSlow(true), SLOW_MS);
    return () => clearTimeout(t);
  }, [listingsLoaded]);

  // 막이 다 열리면(0.9초) 치운다
  useEffect(() => {
    if (!ready || gone) return;
    const t = setTimeout(() => setGone(true), 1000);
    return () => clearTimeout(t);
  }, [ready, gone]);

  async function retry() {
    setRetrying(true);
    await reloadListings();
    setRetrying(false);
  }

  return (
    <div className={`relative ${gone ? "" : "min-h-[calc(100dvh-4rem)]"}`}>
      {/* 막이 덮고 있는 동안은 뒤의 링크로 Tab 이 가지 않게 */}
      <div inert={!ready}>{children}</div>
      {!gone && (
        <div className={`absolute inset-x-0 top-0 z-20 h-[calc(100dvh-4rem)] overflow-hidden ${ready ? "pointer-events-none" : ""}`}>
          <span aria-hidden className={`curtain stage-l ${ready ? "stage-open" : ""}`} />
          <span aria-hidden className={`curtain stage-r ${ready ? "stage-open" : ""}`} />
          {!ready && (
            <>
              <span aria-hidden className="curtain-valance absolute inset-x-0 top-0 h-3" />
              <div role="status" className="absolute inset-0 z-[3] flex flex-col items-center justify-center px-6 text-center text-white">
                {listingsFailed ? (
                  <>
                    <p className="text-xl font-bold">막을 올리지 못했어요</p>
                    <p className="mt-2 max-w-[30ch] text-sm leading-relaxed text-white/85">
                      작품 목록을 불러오지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.
                    </p>
                    <button
                      type="button"
                      onClick={retry}
                      disabled={retrying}
                      className="mt-5 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-red-950 hover:bg-white/90 disabled:opacity-70"
                    >
                      {retrying ? "불러오는 중…" : "다시 불러오기"}
                    </button>
                  </>
                ) : (
                  <>
                    <p className="text-xl font-bold">
                      곧 막이 올라요
                      <span aria-hidden className="stage-dots" />
                    </p>
                    <p className="mt-2 max-w-[30ch] text-sm leading-relaxed text-white/85">
                      {slow ? "실시간 흥행 순위를 처음 받는 중이라 조금 걸려요. 잠시만 기다려 주세요." : "오늘의 흥행 순위를 불러오는 중이에요."}
                    </p>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
