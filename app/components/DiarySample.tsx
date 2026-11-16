// 뮤즈다이어리 예시 (로그인 전 소개·뮤즈닷컴 첫 화면): 기록 한 장이 어떻게 남는지, 연말 결산이 어떻게 생겼는지.
// 실제 작품·배우처럼 보이지 않게 이름은 비워 둔 예시 값만 쓴다

// 기록 한 장: 티켓 모양 (왼쪽 정보 · 점선 · 오른쪽 n회차)
export function DiarySample({ compact = false }: { compact?: boolean }) {
  return (
    <figure aria-label="기록 예시" className="relative flex overflow-hidden rounded-2xl border border-foreground/10 bg-foreground/[0.03]">
      <div className={`min-w-0 flex-1 ${compact ? "p-3" : "p-4"}`}>
        <figcaption className="flex items-center gap-2 text-xs text-muted">
          <span className="rounded bg-foreground/[0.08] px-1.5 py-0.5 font-semibold">예시</span>
          뮤지컬 · 11/8 (토) 19:30
        </figcaption>
        <p className={`mt-1.5 truncate font-bold ${compact ? "text-base" : "text-lg"}`}>좋아하는 작품</p>
        <dl className={`mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs ${compact ? "" : "sm:text-sm"}`}>
          <dt className="text-muted">캐스트</dt>
          <dd className="truncate">배우 A · 배우 B · 배우 C</dd>
          <dt className="text-muted">좌석</dt>
          <dd>1층 B열 12번</dd>
          {!compact && (
            <>
              <dt className="text-muted">별점</dt>
              <dd className="text-warn">★★★★½</dd>
              <dt className="text-muted">메모</dt>
              <dd className="truncate">2막 넘버에서 울었다</dd>
            </>
          )}
        </dl>
      </div>
      {/* 티켓 절취선 */}
      <div aria-hidden className="my-3 border-l border-dashed border-foreground/20" />
      <div className={`flex shrink-0 flex-col items-center justify-center ${compact ? "w-20" : "w-24"}`}>
        <span className={`font-black tabular-nums leading-none ${compact ? "text-3xl" : "text-4xl"}`}>3</span>
        <span className="mt-1 text-xs text-muted">회차</span>
      </div>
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
