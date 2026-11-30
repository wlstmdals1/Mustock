import type { CSSProperties, ReactNode } from "react";

// 다이어리 달력의 작은 손그림 (오늘 크레용 동그라미 · 별/하트 스티커 · 검은 도화지 스케치북 판과 분필 줄).
// Rough.js 로 한 번 그려 꺼낸 선을 그대로 둔다 (assets/diary-doodle/paths.html) — 사이트는 그림 라이브러리를 받지 않는다.
// 꾸밈이라 화면 읽기 프로그램에서는 뺀다 (뜻은 달력 칸의 이름표가 글로 말한다)

type Line = { d: string; stroke: string; strokeWidth: number; fill: string };

function Doodle({ lines, viewBox, className, style }: { lines: Line[]; viewBox: string; className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox={viewBox} aria-hidden className={className} style={style} overflow="visible">
      {lines.map((l, i) => (
        <path key={i} d={l.d} stroke={l.stroke} strokeWidth={l.strokeWidth} fill={l.fill} strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </svg>
  );
}

const TODAY: Line[] = [{ d: "M10.5 5.4 C12.1 3.5, 15 1.2, 18.4 1.4 C21.8 1.6, 28.5 4.8, 30.9 6.6 C33.3 8.3, 32.5 9.7, 32.8 11.8 C33.1 13.9, 34.1 16.5, 32.7 19.2 C31.3 21.9, 27.5 26.7, 24.4 27.9 C21.3 29.1, 17.2 27.4, 14.1 26.3 C10.9 25.3, 6.4 23.9, 5.2 21.5 C4 19.1, 6 14.7, 6.8 11.9 C7.6 9.1, 9.1 5.8, 9.9 4.7 C10.8 3.6, 11.6 5, 12.1 5.3 M33 7.5 C34.5 9.7, 35.9 14.6, 35.4 17.3 C34.8 20, 31.6 21.8, 29.8 23.5 C27.9 25.3, 26.8 27.3, 24.2 27.8 C21.7 28.3, 17.3 28.3, 14.2 26.6 C11.1 24.9, 6.5 20.6, 5.7 17.7 C4.9 14.7, 8.4 11.4, 9.3 8.9 C10.2 6.3, 9 3.5, 11.1 2.6 C13.1 1.7, 18.4 2.4, 21.6 3.5 C24.8 4.6, 28.4 8.9, 30.4 9.3 C32.5 9.7, 33.7 5.5, 34 5.8", stroke: "#e2504f", strokeWidth: 2.2, fill: "none" }];
const STAR: Line[] = [{ d: "M9.9 0.9 L13.1 6.6 L19.7 9.7 L16 12.6 L19.6 20 L13.2 17.8 L5 18.3 L9.6 15.9 L1.9 8.5 L10.4 6.9", stroke: "none", strokeWidth: 0, fill: "#ffd54a" },
  { d: "M12.7 1.3 C12.9 3.7, 14.1 5, 14.3 8.5 M12.4 2.5 C13 4, 13.7 5.3, 14.4 8.5 M15.1 8.8 C17.4 9.3, 19.9 9.7, 21.1 8.1 M14.3 8 C17.4 8.9, 19.4 9, 21.8 8.8 M21.3 9.8 C19.3 11.6, 18.4 12.3, 16.4 13.2 M21.3 9.1 C19.2 10.8, 18.4 11.8, 16.4 13.6 M16.3 13.9 C17.8 15.4, 16.8 19.2, 17.1 19.4 M16.5 13.9 C16.4 15.1, 16.5 16.1, 18.3 20.5 M17.8 19.5 C16.8 18.3, 15.7 18.2, 11.3 17.4 M17.4 20.5 C16.1 18.5, 12.9 17.4, 12.4 16.4 M11.5 16.4 C9.8 17.9, 9.5 18.1, 5.2 19.4 M11.6 16.8 C10.1 17.3, 9.1 18.3, 6 20.4 M6.7 19.2 C5.9 18.8, 5.9 17.7, 7.6 13 M5.9 19.8 C7.2 17.3, 6.8 15.2, 7.2 13.8 M8.3 14.4 C6.8 12.8, 4.7 11.2, 2.4 8.4 M7.6 13.2 C5.9 12.4, 4.3 10.6, 2.2 9.4 M1.8 9.5 C4.1 7.8, 6.2 8.4, 9.6 7.5 M2.1 8.7 C4 8.4, 6.9 8.2, 9.1 8.6 M10.1 8.9 C10 5.7, 11.3 4.6, 11.7 2 M9.6 8.5 C10.7 6.2, 10.8 3.2, 12.3 2.2", stroke: "#d49a1c", strokeWidth: 1.4, fill: "none" }];
const HEART: Line[] = [{ d: "M12 21 C8.7 19.3, 0.6 8.8, 4 2.7 C4.8 6.7, 8.2 4.1, 14.2 8.3 C12.5 5.3, 18.1 2.8, 23.5 5 C26.7 7.9, 18.3 12.4, 12.9 19 C12 21, 12 21, 12 21", stroke: "none", strokeWidth: 0, fill: "#ff8fa0" },
  { d: "M12 21 C6.8 13.8, 1.7 10.8, 1.2 3.8 M10.8 22 C6.8 14.3, -2.1 9.8, 6.4 8.7 M4 6 C5.2 4.6, 7.5 0.7, 10.8 5.4 M5.3 5.4 C9.1 3, 12 0.2, 9.7 7 M12 7 C12.1 0.3, 19 2.7, 20 5 M12.3 7.9 C11.3 5.6, 19.5 4.1, 19.6 4.7 M20 6 C20.3 9.3, 21.4 17.4, 10 22.6 M21.7 8 C20.5 10.8, 17 14.6, 14.4 18 M12 21 C12 21, 12 21, 12 21 M12 21 C12 21, 12 21, 12 21", stroke: "#d14a5c", strokeWidth: 1.3, fill: "none" }];

type P = { className?: string; style?: CSSProperties };
export const TodayCircle = (p: P) => <Doodle lines={TODAY} viewBox="0 0 40 30" {...p} />;
export const StarSticker = (p: P) => <Doodle lines={STAR} viewBox="0 0 24 24" {...p} />;
export const HeartSticker = (p: P) => <Doodle lines={HEART} viewBox="0 0 24 24" {...p} />;

// ── 검은 도화지 스케치북 (달력 판) ──
// 종이 결: 아주 옅은 잡음 무늬를 바탕으로 깐다 (파일 없이 SVG 한 줄)
const GRAIN = `url("data:image/svg+xml,${encodeURIComponent(
  "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"160\" height=\"160\"><filter id=\"g\"><feTurbulence type=\"fractalNoise\" baseFrequency=\"0.85\" numOctaves=\"2\" seed=\"9\"/><feColorMatrix values=\"0 0 0 0 0.93  0 0 0 0 0.88  0 0 0 0 0.78  0 0 0 0.07 0\"/></filter><rect width=\"160\" height=\"160\" filter=\"url(#g)\"/></svg>"
)}")`;
// 스프링 고리 하나 (가로로 되풀이) — 위 가장자리에 반쯤 걸쳐 그린다
const RING = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 22 26" width="22" height="26"><path d="M9.8 2.6 C10.5 1.5, 11.9 1.3, 12.5 1.9 C13.1 2.4, 12.9 4.1, 13.4 6 C13.9 7.9, 15.5 10.8, 15.5 13.3 C15.4 15.8, 13.8 19.3, 13 21 C12.3 22.8, 11.5 23.3, 10.9 23.7 C10.3 24.1, 10 24.6, 9.4 23.4 C8.8 22.2, 7.8 18.9, 7.3 16.5 C6.7 14.1, 5.7 11.4, 6.2 8.9 C6.8 6.5, 9.7 2.8, 10.4 1.6 C11.2 0.5, 11.3 1.4, 11 1.8 M9.2 4.2 C9.9 3.3, 10.5 3.3, 11.5 3.6 C12.6 3.9, 14.8 4.2, 15.5 6.1 C16.1 7.9, 15.6 12.2, 15.3 14.8 C15 17.5, 14.2 20.2, 13.6 22 C12.9 23.8, 11.9 25.7, 11.3 25.7 C10.7 25.7, 10.6 23.8, 9.9 22.1 C9.1 20.4, 7.3 17.8, 6.8 15.5 C6.4 13.2, 7.3 10.5, 7.4 8.3 C7.5 6, 7.2 2.7, 7.6 2 C7.9 1.2, 9.4 3.4, 9.5 3.8" stroke="#b9b4aa" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`
)}")`;

export function SketchPaper({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`relative rounded-2xl bg-[#1a1814] px-3 pb-4 pt-7 shadow-[0_10px_28px_rgba(0,0,0,0.55)] sm:px-4 ${className}`}
      style={{ backgroundImage: GRAIN }}
    >
      {/* 스프링 고리: 판 위 가장자리를 따라, 끝 고리가 잘리지 않게 간격을 고르게 (꾸밈) */}
      <span aria-hidden className="pointer-events-none absolute inset-x-5 -top-3 h-[26px]" style={{ backgroundImage: RING, backgroundRepeat: "space no-repeat", backgroundSize: "22px 26px" }} />
      {children}
    </div>
  );
}

// 분필로 그은 칸 줄 (세 가지를 돌려 써 줄마다 조금씩 다르게). 폭에 맞춰 늘어나도 선 굵기는 그대로
const CHALK = ["M1.7 1.1 C61.9 -2.3, 119.5 -0.8, 299.8 4.1 M1 3.1 C88.3 4.2, 174.3 3, 298.7 2.3", "M2.9 3 C59.9 5.5, 120.2 5.6, 299 2.4 M1.2 2.7 C67.7 -0.6, 132.3 -1.1, 297.1 2.8", "M0.5 4.9 C59.3 1.3, 119.1 -0.4, 297.4 3.2 M1.9 3.2 C79.1 6, 157.8 6.3, 298 2.3"];
export function ChalkLine({ variant = 0, className = "" }: { variant?: number; className?: string }) {
  return (
    <svg viewBox="0 0 300 6" preserveAspectRatio="none" aria-hidden className={`block h-1.5 w-full ${className}`}>
      <path d={CHALK[variant % CHALK.length]} stroke="#ededed" strokeOpacity={0.16} strokeWidth={1.2} fill="none" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
