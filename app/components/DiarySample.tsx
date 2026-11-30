// 뮤즈다이어리 예시 (로그인 전 소개·뮤즈닷컴 첫 화면): 기록 한 장이 어떻게 남는지, 연말 결산이 어떻게 생겼는지.
// 실제 작품·배우처럼 보이지 않게 이름은 비워 둔 예시 값만 쓴다

import { Ticket } from "./Ticket";

// 기록 한 장: 내 일지의 기록과 같은 티켓 (Ticket.tsx)
export function DiarySample({ compact = false }: { compact?: boolean }) {
  return (
    <figure aria-label="기록 예시">
      <Ticket
        size={compact ? "sm" : "md"}
        kicker={
          <>
            <span className="rounded bg-[#e0b75a]/15 px-1.5 py-px">예시</span>
            <span className="truncate">뮤지컬 · 좋아하는 공연장</span>
          </>
        }
        title="좋아하는 작품"
        details={
          <>
            <span className="truncate text-foreground/85">배우 A · 배우 B · 배우 C</span>
            <span className="flex items-center gap-1">
              <span aria-hidden className="rounded bg-[#f0a0a0]/15 px-1 text-[11px] font-bold text-[#f0a0a0]">
                R석
              </span>
              R석 1층 B열 12번
            </span>
            {!compact && (
              <span aria-label="별점 4.5개" className="mt-0.5 text-sm text-warn">
                ★★★★½
              </span>
            )}
          </>
        }
        memo={compact ? undefined : "2막 넘버에서 울었다"}
        tags={compact ? undefined : ["소름", "벅참"]}
        badge={compact ? undefined : "통산 50번째"}
        round={3}
        date="11.08"
        when="토 19:30"
      />
    </figure>
  );
}

// 연말 결산 그림 예시
export function RecapSample() {
  return (
    <figure aria-label="연말 결산 예시" className="rounded-2xl border border-foreground/10 bg-[linear-gradient(160deg,rgb(224_183_90/0.14),transparent_55%)] p-5">
      <figcaption className="flex items-center gap-2 text-xs text-muted">
        <span className="rounded bg-foreground/[0.08] px-1.5 py-0.5 font-semibold">예시</span>
        나의 2026 관람 결산
      </figcaption>
      <p className="mt-3 text-4xl font-black tabular-nums">
        24<span className="ml-1 text-base font-semibold text-muted">번 봤어요</span>
      </p>
      <dl className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
        {[
          ["작품", "9편"],
          ["만난 배우", "41명"],
          ["가장 많이 본", "5회"],
        ].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-foreground/[0.05] px-2 py-2.5">
            <dt className="text-muted">{k}</dt>
            <dd className="mt-0.5 text-base font-bold tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-xs text-muted">스토리에 올릴 수 있는 그림으로 저장해요.</p>
    </figure>
  );
}
