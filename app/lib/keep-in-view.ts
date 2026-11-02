"use client";

import { useLayoutEffect, type RefObject } from "react";

// 버튼 옆에 펼치는 창이 화면 밖으로 나가면 안쪽으로 밀어 넣는다.
// 폰처럼 좁은 화면에서는 버튼이 어디 있느냐에 따라 창이 왼쪽·오른쪽으로 잘리고, 오른쪽으로 넘치면 페이지까지 옆으로 밀린다.
// 그리기 전에(useLayoutEffect) 재서 옮기므로 잘린 모습이 깜빡이지 않는다. 열린 채 화면 크기가 바뀌면(폰 회전) 다시 잰다
export function useKeepInView(ref: RefObject<HTMLElement | null>, open: boolean, margin = 8) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!open || !el) return;
    const fit = () => {
      el.style.translate = "";
      const r = el.getBoundingClientRect();
      if (!r.width) return; // 아직 안 보이는(display:none) 창
      const vw = document.documentElement.clientWidth;
      const shift = r.left < margin ? margin - r.left : r.right > vw - margin ? vw - margin - r.right : 0;
      if (!shift) return;
      // 원래 옮겨 둔 만큼(가운데 맞춤 -translate-x-1/2 등)에 더해서 민다 — 덮어쓰면 가운데 맞춤이 풀린다
      const parent = el.offsetParent as HTMLElement | null;
      const base = parent ? r.left - (parent.getBoundingClientRect().left + parent.clientLeft + el.offsetLeft) : 0;
      el.style.translate = `${base + shift}px 0`;
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [ref, open, margin]);
}
