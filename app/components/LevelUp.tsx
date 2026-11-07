"use client";

import { titleOf, type LevelUp as LevelUpInfo } from "@/app/lib/game";
import { compactWon } from "@/app/lib/format";
import { Sheet } from "./Sheet";

// 받침이 있으면 '을', 없으면 '를' (단골을 · 평론가를)
const josa = (w: string) => ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? "을" : "를");

// 레벨 업: 붉은 막 사이로 새 레벨 (움직임 없는 그림이라 동작 줄이기와 상관없다)
export function LevelUp({ up, onClose }: { up: LevelUpInfo; onClose: () => void }) {
  const title = titleOf(up.to);
  const newTitle = title !== titleOf(up.from);
  return (
    <Sheet label={`레벨 업 · Lv.${up.to} ${title}`} onClose={onClose} center>
      <div className="overflow-hidden rounded-2xl border border-foreground/10 bg-background text-center shadow-2xl">
        <div aria-hidden className="relative h-36 overflow-hidden bg-[radial-gradient(ellipse_at_50%_0%,rgb(251_191_36/0.28),transparent_65%)]">
          <span className="curtain-valance absolute inset-x-0 top-0 h-2" />
          {/* 막 무늬만 빌린다 (.curtain 은 커튼콜용 자리·움직임이 붙어 있다) */}
          <span className="curtain-valance absolute inset-y-0 -left-[6%] w-[34%] rounded-br-[60%]" />
          <span className="curtain-valance absolute inset-y-0 -right-[6%] w-[34%] rounded-bl-[60%]" />
          <span className="absolute left-1/2 top-7 z-10 flex h-24 w-24 -translate-x-1/2 flex-col items-center justify-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#fde68a,#f59e0b_60%,#92400e)] text-[#2a1c00] shadow-[0_0_0_6px_rgb(251_191_36/0.18),0_10px_30px_rgb(0_0_0/0.5)]">
            <span className="text-xs font-extrabold">Lv.</span>
            <span className="text-4xl font-black leading-none">{up.to}</span>
          </span>
        </div>
        <div className="px-5 pb-5 pt-2">
          <p className="text-sm text-muted">막이 올랐어요</p>
          <h2 className="mt-1 text-2xl font-black">
            Lv.{up.to} {title}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            {newTitle ? `새 칭호 '${title}'${josa(title)} 얻었어요.` : "레벨이 올랐어요."} 거래·예측 적중·출석·업적·오늘의 미션으로 경험치가 쌓여요.
          </p>
          <p className="mt-4 rounded-xl bg-amber-500/10 px-3 py-2.5 text-sm text-warn">
            레벨 보상 <b>+{compactWon(up.reward)} 원</b>이 투자 가능 금액에 들어왔어요
          </p>
          <button type="button" onClick={onClose} className="mt-4 w-full rounded-xl bg-foreground py-3 font-bold text-background hover:opacity-90">
            좋아요
          </button>
        </div>
      </div>
    </Sheet>
  );
}
