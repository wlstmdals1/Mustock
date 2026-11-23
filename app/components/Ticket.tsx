import type { CSSProperties, ReactNode } from "react";

// 뮤즈다이어리 기록 한 장: 따뜻한 검정 티켓 (왼쪽 본문 · 펀치 홈과 절취선 · 오른쪽 꼬리표에 회차)
// 쓰는 곳: 내 일지·달력·작품별의 기록 줄(diary/parts.tsx EntryRow), 소개 예시(DiarySample)
// 펀치 홈은 mask 로 뚫는다 — 초점 테두리가 잘리지 않게 mask 는 안쪽 상자에만 건다 (바깥 버튼·figure 는 그대로)

const STUB = { md: 84, sm: 72 }; // 꼬리표 폭(px)

export function Ticket({
  kicker,
  title,
  poster,
  details,
  memo,
  tags,
  badge,
  round,
  date,
  when,
  size = "md",
}: {
  kicker: ReactNode; // 분야 · 공연장
  title: string;
  poster?: ReactNode;
  details?: ReactNode; // 캐스트 · 좌석 · 별점 줄
  memo?: string;
  tags?: string[]; // 감정 태그 (최대 3개)
  badge?: string; // 기념 뱃지 ("100번째 관람" 등) — 도장처럼 오른쪽 위에 비스듬히
  round: number;
  date: string; // "11.08"
  when?: string; // "토 19:30"
  size?: "md" | "sm";
}) {
  const stub = STUB[size];
  // 절취선 위아래에 반지름 8px 반원 구멍
  const hole = `radial-gradient(circle 8px at calc(100% - ${stub}px) 0, #0000 98%, #000) top/100% 51% no-repeat, radial-gradient(circle 8px at calc(100% - ${stub}px) 100%, #0000 98%, #000) bottom/100% 51% no-repeat`;
  const style: CSSProperties = { mask: hole, WebkitMask: hole };
  return (
    <div className="flex overflow-hidden rounded-xl bg-[#17130d] text-left" style={style}>
      <div className={`relative min-w-0 flex-1 ${size === "sm" ? "p-3" : "p-3.5"}`}>
        {badge && (
          <span
            aria-hidden
            className="absolute right-2 top-2 -rotate-6 whitespace-nowrap rounded border border-[#e0b75a]/50 px-1.5 py-0.5 text-[10px] font-bold text-[#e0b75a]/80"
          >
            {badge}
          </span>
        )}
        <div className="flex min-w-0 items-center gap-1.5 truncate text-[11px] font-semibold text-[#e0b75a]">{kicker}</div>
        <div className="mt-1 flex gap-3">
          {poster}
          <div className="min-w-0 flex-1">
            <p className={`truncate font-bold leading-tight ${size === "sm" ? "text-base" : "text-[17px]"}`}>{title}</p>
            {details && <div className="mt-1 flex flex-col text-xs text-muted">{details}</div>}
          </div>
        </div>
        {memo && <p className="mt-2 line-clamp-2 text-xs italic text-muted">“{memo}”</p>}
        {tags && tags.length > 0 && (
          <div className="mt-1.5 flex flex-wrap gap-1">
            {tags.map((t) => (
              <span key={t} className="rounded-full border border-[#e0b75a]/25 px-1.5 py-0.5 text-[10px] font-medium text-[#e0b75a]/70">
                {t}
              </span>
            ))}
          </div>
        )}
      </div>
      <div aria-hidden className="my-3 border-l-[1.5px] border-dashed border-[#e0b75a]/30" />
      <div className="flex shrink-0 flex-col items-center justify-center px-1 text-center" style={{ width: stub - 2 }}>
        <span className={`font-[family-name:var(--font-ticket)] leading-none tabular-nums ${size === "sm" ? "text-[34px]" : "text-[42px]"}`}>{round}</span>
        <span className="mt-0.5 text-[11px] font-semibold text-muted">회차</span>
        <span className="mt-2 font-[family-name:var(--font-ticket)] text-sm tabular-nums text-muted">{date}</span>
        {when && <span className="text-[11px] tabular-nums text-muted">{when}</span>}
      </div>
    </div>
  );
}
