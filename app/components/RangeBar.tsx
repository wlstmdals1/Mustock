// 범위 막대: 최저~최고 사이에서 지금 가치의 위치를 점으로 (폭은 놓는 곳에서 정한다). 점은 좋고 나쁨이 아니라 위치라 중립색
export function RangeBar({ lo, hi, value, className = "" }: { lo: number; hi: number; value: number; className?: string }) {
  const pos = hi > lo ? Math.min(1, Math.max(0, (value - lo) / (hi - lo))) : 0.5;
  return (
    <span className={`relative h-1 rounded-full bg-foreground/15 ${className}`} aria-hidden>
      <span
        className="absolute top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-foreground"
        style={{ left: `${pos * 100}%` }}
      />
    </span>
  );
}
