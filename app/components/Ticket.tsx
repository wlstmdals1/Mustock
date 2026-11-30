import type { CSSProperties, ReactNode } from "react";

// 뮤즈다이어리 기록 한 장: 따뜻한 검정 티켓 (왼쪽 본문 · 펀치 홈과 절취선 · 오른쪽 꼬리표에 회차)
// 쓰는 곳: 내 일지·달력·작품별의 기록 줄(diary/parts.tsx EntryRow), 소개 예시(DiarySample), 티켓북 한 장(lg — 제목·메모를 자르지 않는다)
// 펀치 홈은 mask 로 뚫는다 — 초점 테두리가 잘리지 않게 mask 는 안쪽 상자에만 건다 (바깥 버튼·figure 는 그대로)

const STUB = { lg: 104, md: 84, sm: 72 }; // 꼬리표 폭(px)

export function Ticket({
  kicker,
  title,
  poster,
  details,
  memo,
  tags,
  badge,
  round,
  stubText,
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
  badge?: string; // 기념 뱃지 ("통산 100번째"·"회전문 기념" 등) — 도장처럼 오른쪽 위에 비스듬히
  round?: number;
  stubText?: { big: string; label: string }; // 회차 대신 꼬리표에 (예매한 공연: "D-12" · "예매")
  date: string; // "11.08" (올해가 아니면 "25.11.08")
  when?: string; // "토 19:30"
  size?: "lg" | "md" | "sm";
}) {
  const stub = STUB[size];
  const lg = size === "lg";
  // 절취선 위아래에 반지름 8px 반원 구멍
  const hole = `radial-gradient(circle 8px at calc(100% - ${stub}px) 0, #0000 98%, #000) top/100% 51% no-repeat, radial-gradient(circle 8px at calc(100% - ${stub}px) 100%, #0000 98%, #000) bottom/100% 51% no-repeat`;
  const style: CSSProperties = { mask: hole, WebkitMask: hole };
  return (
    <div className="flex overflow-hidden rounded-xl bg-[#17130d] text-left" style={style}>
      <div className={`relative min-w-0 flex-1 ${lg ? "p-4 sm:p-5" : size === "sm" ? "p-3" : "p-3.5"}`}>
        {badge && (
          <span
            data-badge
            className="absolute right-2 top-2 -rotate-6 whitespace-nowrap rounded border border-[#e0b75a]/60 bg-[#17130d] px-1.5 py-0.5 text-[11px] font-bold text-[#e0b75a]"
          >
            <span className="sr-only">기념 도장: </span>
            {badge}
          </span>
        )}
        {/* 도장이 있으면 머리말이 도장 밑으로 들어가지 않게 오른쪽을 비운다 */}
        <div className={`flex min-w-0 items-center gap-1.5 truncate font-semibold text-[#e0b75a] ${lg ? "text-xs" : "text-[11px]"} ${badge ? "pr-24" : ""}`}>{kicker}</div>
        <div className={`flex ${lg ? "mt-3 gap-4" : "mt-1 gap-3"}`}>
          {poster}
          <div className="min-w-0 flex-1">
            <p className={`font-bold leading-tight ${lg ? "text-xl [overflow-wrap:anywhere] [text-wrap:balance] sm:text-2xl" : size === "sm" ? "truncate text-base" : "truncate text-[17px]"}`}>{title}</p>
            {details && <div className={`mt-1 flex flex-col text-muted ${lg ? "gap-0.5 text-sm" : "text-xs"}`}>{details}</div>}
          </div>
        </div>
        {memo && <p className={`mt-2 italic text-muted ${lg ? "whitespace-pre-line text-sm leading-relaxed [overflow-wrap:anywhere]" : "line-clamp-2 text-xs"}`}>“{memo}”</p>}
        {tags && tags.length > 0 && (
          <div className="mt-1.5 flex flex-wrap gap-1">
            {tags.map((t) => (
              <span key={t} className={`rounded-full border border-[#e0b75a]/30 px-1.5 py-0.5 font-medium text-[#e0b75a] ${lg ? "text-xs" : "text-[11px]"}`}>
                {t}
              </span>
            ))}
          </div>
        )}
      </div>
      <div aria-hidden data-perf className="my-3 border-l-[1.5px] border-dashed border-[#e0b75a]/30" />
      <div className="flex shrink-0 flex-col items-center justify-center px-1 text-center" style={{ width: stub - 2 }}>
        {stubText ? (
          <>
            {/* 세리프는 숫자에만 (D-12). "오늘"·"기록" 같은 한글은 본문 글꼴로 */}
            <span data-round className={`whitespace-nowrap leading-none tabular-nums text-[#e0b75a] ${/\d/.test(stubText.big) ? "font-[family-name:var(--font-ticket)] text-[26px]" : "text-xl font-bold"}`}>
              {stubText.big}
            </span>
            <span className="mt-1 text-[11px] font-semibold text-muted">{stubText.label}</span>
          </>
        ) : (
          <>
            <span data-round className={`font-[family-name:var(--font-ticket)] leading-none tabular-nums ${lg ? "text-[56px]" : size === "sm" ? "text-[34px]" : "text-[42px]"}`}>
              {round}
            </span>
            <span className="mt-0.5 text-[11px] font-semibold text-muted">회차</span>
          </>
        )}
        <span className={`mt-2 font-[family-name:var(--font-ticket)] tabular-nums text-muted ${lg ? "text-base" : "text-sm"}`}>{date}</span>
        {when && <span className="text-[11px] tabular-nums text-muted">{when}</span>}
      </div>
    </div>
  );
}
