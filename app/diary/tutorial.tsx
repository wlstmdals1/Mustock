"use client";

import { FINISH_CLASS, Tutorial, type TutorialStep } from "@/app/components/Tutorial";
import { inkOn } from "@/app/lib/notebook";
import { useDiaryPage } from "./DiaryShell";

const GOLD = "#e0b75a";

const STEPS: TutorialStep[] = [
  {
    title: "본 작품을 한 장씩 남겨요",
    body: "영화·뮤지컬·연극을 본 날 기록하면 다이어리에 티켓이 한 장 붙어요. 기록은 나만 볼 수 있어요.",
    art: (
      <div className="flex w-full max-w-[15rem] items-stretch overflow-hidden rounded-xl border border-foreground/15 bg-background text-left">
        <div className="flex-1 px-3 py-2.5">
          <p className="text-xs text-muted">뮤지컬 · 12월 3일</p>
          <p className="mt-0.5 font-bold">오늘 본 작품</p>
          <p className="mt-1 text-sm" style={{ color: GOLD }}>
            ★★★★☆
          </p>
        </div>
        <div className="flex w-14 items-center justify-center border-l border-dashed border-foreground/20 text-xs font-semibold text-muted">
          1회차
        </div>
      </div>
    ),
  },
  {
    title: "작품 이름과 날짜만 있으면 돼요",
    body: "‘기록하기’(폰에서는 아래 가운데 +)를 눌러 작품을 적고 날짜를 골라요. 별점·캐스트·좌석·티켓값·사진은 남기고 싶을 때만 더해요.",
    art: (
      <div className="flex w-full max-w-[15rem] flex-col gap-2 text-sm">
        <span className="rounded-xl border border-foreground/15 bg-background px-3 py-2">작품 이름</span>
        <span className="rounded-xl border border-foreground/15 bg-background px-3 py-2 text-muted">본 날짜 · 오늘</span>
        <span className="text-center text-xs text-muted">+ 더 남기기</span>
      </div>
    ),
  },
  {
    title: "다시 보면 n회차가 찍혀요",
    body: "같은 작품을 또 보면 ‘2회차’, ‘3회차’를 저절로 세고, 작품마다 만난 배우와 캐스트 조합을 모아 줘요.",
    art: (
      <span
        className="flex h-24 w-24 -rotate-12 flex-col items-center justify-center rounded-full border-[3px] font-bold"
        style={{ borderColor: GOLD, color: GOLD }}
      >
        <span className="text-3xl tabular-nums leading-none">3</span>
        <span className="mt-1 text-sm">회차</span>
      </span>
    ),
  },
  {
    title: "한 달에 한 권, 책장에 꽂혀요",
    body: "다이어리는 한 달에 한 권이에요. 지난 달은 책장에 꽂히고, 제목·색·스티커로 꾸밀 수 있어요. 연말에는 한 해 결산 그림도 만들어 줘요.",
    art: (
      <div className="flex items-end gap-1.5">
        {/* 다이어리 제목 꾸미기의 책 색 (notebook.ts) */}
        {[
          ["#5f9e94", "10월", "h-24"],
          ["#a493cf", "11월", "h-28"],
          ["#e0b75a", "12월", "h-[7.5rem]"],
        ].map(([bg, label, h]) => (
          <span key={label} className={`flex w-10 ${h} items-end justify-center rounded-sm pb-2 text-xs font-semibold`} style={{ background: bg, color: inkOn(bg) }}>
            {label}
          </span>
        ))}
      </div>
    ),
  },
];

// 뮤즈다이어리 처음 안내: 아직 기록이 하나도 없는 사람에게 다이어리에 처음 들어왔을 때 한 번
export function DiaryTutorial() {
  const { entries, open } = useDiaryPage();
  return (
    <Tutorial
      id="diary"
      service="뮤즈다이어리"
      steps={STEPS}
      eligible={entries.length === 0}
      finish={(close) => (
        <button
          type="button"
          onClick={() => {
            close();
            open({});
          }}
          className={FINISH_CLASS}
        >
          첫 기록 남기기
        </button>
      )}
    />
  );
}
