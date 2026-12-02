import { DiarySample } from "@/app/components/DiarySample";

// 로그인 전 다이어리 소개의 미리 보기: 달마다 한 권씩 꽂히는 작은 책장 + 티켓을 스크랩하고 손글씨 메모를 적은 다이어리 한 장.
// 지금 다이어리가 실제로 어떻게 생겼는지 먼저 보여 준다 (그림은 꾸밈이라 화면 읽기에는 figure 이름으로 한 번에 말한다)
const SPINES = [
  { label: "9월", color: "#8fb39a", h: 128 },
  { label: "10월", color: "#7fa7c9", h: 140 },
  { label: "가을 회전문", color: "#e8a87c", h: 122 },
  { label: "12월", color: "#d4949a", h: 148 },
];

export function DiaryPreview() {
  return (
    <figure aria-label="뮤즈다이어리 미리 보기: 달마다 한 권씩 꽂히는 책장과, 티켓을 스크랩하고 메모를 적은 다이어리 한 장" className="mt-6 max-w-2xl">
      <div aria-hidden className="grid items-end gap-4 sm:grid-cols-[176px_minmax(0,1fr)]">
        {/* 작은 책장: 나무 판 위에 책 네 권 */}
        <div
          className="flex h-[176px] items-end gap-[3px] rounded-md border-[8px] border-[#3d2a1b] px-2 pb-[18px] shadow-[inset_0_0_30px_rgb(0_0_0/0.65)]"
          style={{
            backgroundColor: "#1f1610",
            backgroundImage: "linear-gradient(to bottom, transparent calc(100% - 18px), #9a6d48 calc(100% - 18px) calc(100% - 15px), #6b4a2f calc(100% - 15px) calc(100% - 4px), rgb(0 0 0 / 0.55) calc(100% - 4px))",
          }}
        >
          {SPINES.map((s) => (
            <span key={s.label} className="nb-spine flex w-9 flex-col items-center rounded-[3px] px-1 pb-1.5 pt-2" style={{ height: s.h, backgroundColor: s.color }}>
              <span className="block h-[4px] w-full border-y border-[#e0b75a]/60" />
              <span className="my-1.5 flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden rounded-[2px] bg-[#f4efe6] py-1 text-[11px] font-bold leading-tight text-[#17130d] [text-orientation:upright] [writing-mode:vertical-rl]">
                {s.label}
              </span>
              <span className="block h-[4px] w-full border-y border-[#e0b75a]/60" />
            </span>
          ))}
        </div>
        {/* 다이어리 한 장: 테이프로 붙인 티켓 + 손글씨 메모 */}
        <div className="nb-paper nb-single relative rounded-2xl px-4 pb-3 pt-3 sm:px-5">
          <p className="text-sm font-bold">
            11월 8일 <span className="font-normal text-muted">(토) 19:30</span>
          </p>
          <div className="relative mx-1 mt-3 -rotate-[1.2deg]">
            <span className="nb-tape absolute -left-3 -top-2.5 z-10 h-5 w-14 -rotate-[24deg]" />
            <span className="nb-tape absolute -right-3 -top-2.5 z-10 h-5 w-14 rotate-[20deg]" />
            <div className="drop-shadow-[0_6px_10px_rgba(0,0,0,0.45)]">
              <DiarySample compact />
            </div>
          </div>
          <p className="mt-3 border-b border-dashed border-foreground/15 pb-1 font-[family-name:var(--font-hand)] text-[22px] leading-snug text-foreground/95">벌써 세 번째! 다음엔 2층에서 보기</p>
        </div>
      </div>
      <figcaption className="mt-2 text-sm text-muted">달마다 한 권씩 책장에 꽂히고, 본 공연은 티켓으로 스크랩돼요.</figcaption>
    </figure>
  );
}
