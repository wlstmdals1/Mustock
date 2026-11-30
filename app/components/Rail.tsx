"use client";

// 옆으로 넘기는 포스터 줄: 양옆 화살표로 한 화면씩 (넓은 화면), 폰은 손가락으로 민다. 쓰는 곳: 내 카드 모음(portfolio/collection)

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export function Rail({ label, children, arrowTop = "top-[96px] @3xl:top-[120px]" }: { label: string; children: ReactNode; arrowTop?: string }) {
  const ref = useRef<HTMLUListElement>(null);
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null);
  const [edge, setEdge] = useState({ prev: false, next: false });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setEdge({ prev: el.scrollLeft > 4, next: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
    update();
    el.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      ro.disconnect();
    };
  }, []);

  function page(dir: 1 | -1) {
    const el = ref.current;
    if (!el) return;
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: smooth ? "smooth" : "auto" });
  }

  const arrow = `absolute ${arrowTop} z-[1] hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-foreground/15 bg-background/90 shadow-lg backdrop-blur hover:bg-background pointer-fine:flex`;
  return (
    <div className="relative">
      {/* 폰에서는 화면 끝까지 넘겨 보고 다음 포스터가 살짝 보인다 (더 있다는 표시) */}
      <ul
        ref={ref}
        aria-label={label}
        className="-mx-4 mt-3 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:-mx-8 sm:scroll-px-8 sm:px-8 pointer-fine:cursor-grab"
        onPointerDown={(e) => {
          if (e.pointerType !== "mouse" || e.button !== 0 || !ref.current) return;
          drag.current = { x: e.clientX, left: ref.current.scrollLeft, moved: false };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          const el = ref.current;
          if (!d || !el) return;
          const dx = e.clientX - d.x;
          if (!d.moved && Math.abs(dx) < 5) return;
          if (!d.moved) {
            d.moved = true;
            el.setPointerCapture(e.pointerId);
            el.style.scrollSnapType = "none"; // 끄는 동안 칸에 달라붙지 않게
            el.style.cursor = "grabbing";
          }
          el.scrollLeft = d.left - dx;
        }}
        onPointerUp={(e) => {
          const el = ref.current;
          if (el?.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
          if (el) {
            el.style.scrollSnapType = "";
            el.style.cursor = "";
          }
          // 끈 뒤에 오는 click 은 링크를 열지 않는다 (onClickCapture 에서 확인하고 지운다)
          if (!drag.current?.moved) drag.current = null;
        }}
        onClickCapture={(e) => {
          if (drag.current?.moved) {
            e.preventDefault();
            e.stopPropagation();
          }
          drag.current = null;
        }}
        onDragStart={(e) => e.preventDefault()} // 포스터 이미지·링크를 끌어 옮기는 브라우저 기본 동작 대신 넘기기
      >
        {children}
      </ul>
      {edge.prev && (
        <button type="button" onClick={() => page(-1)} aria-label={`${label} 이전`} className={`${arrow} -left-2`}>
          <ChevronLeft className="h-5 w-5" />
        </button>
      )}
      {edge.next && (
        <button type="button" onClick={() => page(1)} aria-label={`${label} 다음`} className={`${arrow} -right-2`}>
          <ChevronRight className="h-5 w-5" />
        </button>
      )}
    </div>
  );
}
