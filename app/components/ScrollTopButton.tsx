"use client";

import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";

// 긴 화면(이용 안내 등)의 '맨 위로' 버튼: 한 화면쯤 내려가면 오른쪽 아래에 나타난다.
// 폰에서는 하단 탭 바(h-14) 위로 띄운다. 움직임 줄이기 설정이면 부드럽게 올리지 않고 바로 간다.
// 올린 뒤에는 맨 위 '본문 바로가기' 다음, 본문 첫 제목(h1)으로 포커스를 옮겨 키보드로도 이어서 읽을 수 있게 한다
export function ScrollTopButton({ after = 600 }: { after?: number }) {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const update = () => setShown(window.scrollY > after);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [after]);

  const toTop = () => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
    const h1 = document.querySelector<HTMLElement>("#main h1");
    if (h1) {
      h1.tabIndex = -1;
      h1.focus({ preventScroll: true });
    }
  };

  return (
    <button
      type="button"
      onClick={toTop}
      aria-label="맨 위로"
      title="맨 위로"
      aria-hidden={!shown}
      tabIndex={shown ? 0 : -1}
      className={`fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom,0px))] right-4 z-20 flex h-12 w-12 items-center justify-center rounded-full border border-foreground/15 bg-background/90 text-foreground shadow-lg backdrop-blur transition-all hover:bg-foreground/[0.08] md:bottom-8 md:right-8 ${
        shown ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-2 opacity-0"
      }`}
    >
      <ArrowUp className="h-5 w-5" aria-hidden />
    </button>
  );
}
