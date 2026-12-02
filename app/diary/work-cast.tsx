"use client";

import { useEffect, useMemo, useState } from "react";
import { ImageIcon, Star } from "lucide-react";
import { loadWork } from "@/app/lib/diary";
import { castCombos, stampTier, type CastCombo, type WorkGroup } from "@/app/lib/diary-stats";
import { stampBoard, toStampCard } from "@/app/lib/diary-share";
import { ShareImageSheet } from "./ShareImage";

// 다이어리 뒷장의 작품 한 줄을 펼치면: 캐스트 조합 · 회전문 도장판(아직 못 본 캐스트는 점선 빈 칸, 그림으로 공유).
// 지금까지 본 모든 기록 기준 (그 달만이 아니라). 예전 작품별 화면(works/DiaryWorks.tsx)에서 옮겨 왔다
const dot = (date: string) => date.replaceAll("-", ".");

export function WorkCast({ w }: { w: WorkGroup }) {
  const combos = useMemo(() => castCombos(w.entries), [w.entries]);
  // 출연진은 가장 최근 기록의 공연(작품 코드)으로 — 시즌·지역이 바뀌면 출연진도 바뀐다
  const latest = w.entries.find((e) => e.code);
  return (
    <div className="flex flex-col gap-4 pb-3 pt-1">
      {combos.length > 0 && w.count >= 2 && <Combos combos={combos} />}
      <StampSection w={w} code={w.category !== "영화" ? latest?.code : undefined} combos={combos} />
    </div>
  );
}

// 캐스트 조합: 같은 배우들로 몇 번 봤는지 (많은 순, 5개까지 + 더 보기)
function Combos({ combos }: { combos: ReturnType<typeof castCombos> }) {
  const [all, setAll] = useState(false);
  const shown = all ? combos : combos.slice(0, 5);
  return (
    <section aria-label="캐스트 조합">
      <h2 className="text-sm font-semibold text-muted">캐스트 조합</h2>
      <ul className="mt-2 flex flex-col divide-y divide-foreground/10 rounded-xl bg-foreground/[0.03]">
        {shown.map((c) => (
          <li key={c.names.join("|")} className="flex items-center gap-3 px-3 py-2.5">
            <span className="min-w-0 flex-1 text-sm">{c.names.join(" × ")}</span>
            <span className="shrink-0 text-right">
              <span className="block text-sm font-bold tabular-nums">{c.count}번</span>
              <span className="block text-xs text-muted">{dot(c.last)}</span>
            </span>
          </li>
        ))}
      </ul>
      {combos.length > 5 && (
        <button type="button" onClick={() => setAll((v) => !v)} className="mt-1.5 text-sm text-muted hover:text-foreground hover:underline">
          {all ? "접기" : `조합 ${combos.length - 5}개 더 보기`}
        </button>
      )}
    </section>
  );
}

const STAMP_CLASS = {
  0: "",
  1: "border-2 border-[#e0b75a] text-[#e0b75a]",
  2: "bg-[#e0b75a] text-[#17130d]",
  3: "bg-[#e0b75a] text-[#17130d] ring-2 ring-[#e0b75a] ring-offset-2 ring-offset-background",
} as const;
const LEGEND_CLASS = [
  "border-[1.5px] border-[#e0b75a]",
  "bg-[#e0b75a]",
  "bg-[#e0b75a] ring-[1.5px] ring-[#e0b75a] ring-offset-[1.5px] ring-offset-background",
];

// 회전문 도장판: 출연진(공연은 KOPIS 출연진 전체, 영화·직접 입력은 내가 본 배우만)을 칸으로, 본 배우는 금빛 도장(×본 횟수),
// 아직 못 본 배우는 점선 빈 칸. 그대로 스토리 그림으로 저장·공유 (회전문 관객이 손으로 만들어 쓰던 도장판)
function StampSection({ w, code, combos }: { w: WorkGroup; code?: string; combos: CastCombo[] }) {
  const [cast, setCast] = useState<{ code: string; list: string[] | null } | null>(null);
  const [sharing, setSharing] = useState(false);
  useEffect(() => {
    if (!code) return;
    let alive = true;
    loadWork(code, "show").then((x) => alive && setCast({ code, list: x ? x.cast : null }));
    return () => {
      alive = false;
    };
  }, [code]);
  const loaded = !code || cast?.code === code;
  const full = useMemo(() => (code && cast?.code === code ? (cast.list ?? []) : []), [code, cast]);
  const board = useMemo(() => stampBoard(full, w.entries), [full, w.entries]);
  const { total, seen } = toStampCard(w, full, combos);
  if (loaded && board.length === 0) return null;

  return (
    <section aria-label="회전문 도장판" aria-busy={!loaded}>
      <h2 className="flex items-baseline justify-between text-sm font-semibold text-muted">
        회전문 도장판
        {total > 0 && (
          <span className="text-xs font-medium">
            출연진 {total}명 중 <span className="font-bold text-foreground tabular-nums">{seen}명</span> 만났어요
          </span>
        )}
      </h2>
      {!loaded ? (
        <p className="mt-2 text-sm text-muted">출연진을 불러오는 중…</p>
      ) : (
        <>
          {/* 본 횟수가 모양으로 보이게 (그림 share-image.tsx Stamp 와 같은 단계): 한두 번 금빛 고리 · 세네 번 꽉 찬 금빛 · 다섯 번 이상 바깥 고리와 별 */}
          <ul className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(68px,1fr))] gap-3 p-1">
            {board.map((s, i) =>
              s.count > 0 ? (
                <li
                  key={s.name}
                  className={`flex aspect-square flex-col items-center justify-center rounded-full px-1 text-center ${STAMP_CLASS[stampTier(s.count)]}`}
                  // 찍은 도장은 조금씩 비뚤게 (그림과 같은 각도)
                  style={{ rotate: `${((i * 37) % 17) - 8}deg` }}
                >
                  {stampTier(s.count) === 3 && <Star className="h-3 w-3 fill-current" aria-hidden />}
                  <span className="line-clamp-2 break-keep text-[13px] font-extrabold leading-tight">{s.name}</span>
                  <span className="text-[11px] font-bold tabular-nums">×{s.count}</span>
                </li>
              ) : (
                <li key={s.name} className="flex aspect-square items-center justify-center rounded-full border-2 border-dashed border-foreground/20 text-muted">
                  <span className="line-clamp-2 break-keep px-1 text-center text-[13px] leading-tight">{s.name}</span>
                  <span className="sr-only"> (아직 못 봄)</span>
                </li>
              )
            )}
          </ul>
          <p aria-hidden className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
            {(["1~2번", "3~4번", "5번 이상"] as const).map((label, t) => (
              <span key={label} className="flex items-center gap-1.5">
                <span className={`h-3 w-3 rounded-full ${LEGEND_CLASS[t]}`} />
                {label}
              </span>
            ))}
          </p>
          {code && cast?.list === null && <p className="mt-2 text-xs text-muted">출연진을 불러오지 못해 내가 본 배우만 보여요.</p>}
          {total > 0 && (
            <p className="mt-2 text-xs text-muted">
              {seen >= total ? "출연진을 모두 만났어요! " : ""}KOPIS 출연진 기준이에요. 회차마다 바뀌는 캐스트는 실제와 다를 수 있어요.
            </p>
          )}
          <button
            type="button"
            onClick={() => setSharing(true)}
            className="mt-3 flex h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-[#e0b75a]/40 text-sm font-semibold text-[#e0b75a] hover:bg-[#e0b75a]/10"
          >
            <ImageIcon className="h-4 w-4" aria-hidden />
            도장판 그림으로 저장·공유
          </button>
        </>
      )}
      {sharing && (
        <ShareImageSheet
          kind="stamps"
          heading="회전문 도장판 그림"
          alt={`${w.title} 회전문 도장판 그림: ${w.count}회 관람`}
          fileName={`뮤즈다이어리-${w.title.replace(/[\\/:*?"<>|\s]+/g, "")}-도장판.png`}
          shareTitle={`${w.title} 회전문 도장판`}
          card={(name) => toStampCard(w, full, combos, name)}
          note="그림은 저장되지 않아요. 좌석·메모·날짜별 기록은 들어가지 않아요."
          onClose={() => setSharing(false)}
        />
      )}
    </section>
  );
}

