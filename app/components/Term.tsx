"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { TERMS, type TermKey } from "@/app/lib/terms";
import { useKeepInView } from "@/app/lib/keep-in-view";

const ALIGN = {
  center: "left-1/2 -translate-x-1/2",
  left: "left-0",
  right: "right-0",
};

// 컬쳐 용어 + 마우스를 올리거나 포커스하면 원래 주식 용어를 알려주는 툴팁.
// 설명 위로 마우스를 옮겨도 남아 있고(그 사이 틈은 투명한 띠로 잇는다), Esc 로 닫힌다 (확대해서 읽는 사람용)
export function Term({
  k,
  children,
  align = "center",
  note,
  bare = false,
}: {
  k?: TermKey;
  children?: ReactNode;
  align?: keyof typeof ALIGN;
  note?: ReactNode; // 용어 사전 대신 보여 줄 풀이 (예: 최종 막 조건)
  bare?: boolean; // 점선 밑줄 없이 (칩처럼 모양이 따로 있는 것)
}) {
  const t = k ? TERMS[k] : undefined;
  const [active, setActive] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  // 폰에서 화면 오른쪽(또는 왼쪽) 끝의 용어는 설명이 화면 밖으로 나가 잘린다 → 열릴 때 화면 안으로 민다
  const tip = useRef<HTMLSpanElement>(null);
  const tipId = useId();
  useKeepInView(tip, active && !dismissed);
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDismissed(true);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active]);
  const on = () => setActive(true);
  const off = () => {
    setActive(false);
    setDismissed(false);
  };

  return (
    <span
      tabIndex={0}
      aria-describedby={tipId}
      onMouseEnter={on}
      onMouseLeave={off}
      onFocus={on}
      onBlur={off}
      // 키보드 포커스 테두리는 브라우저 기본 그대로 (Esc 로 설명을 닫아도 어디 있는지 보이게)
      className={`group/term hit-44 relative inline-block cursor-help rounded-sm ${bare ? "" : "underline decoration-muted/50 decoration-dotted underline-offset-4"}`}
    >
      {children ?? t?.label}
      <span
        ref={tip}
        id={tipId}
        role="tooltip"
        // 평소에는 그리지 않아야(display:none) 화면 끝에서 페이지 폭을 넓히지 않는다.
        // 그룹 이름(term)을 따로 둔다: 이름 없는 group 은 바깥의 다른 group(예: 접는 '왜 이 가치?')에 마우스만 올려도 풀이가 열렸다
        // whitespace-normal: 줄바꿈 금지(whitespace-nowrap)인 묶음 안에 있어도 설명은 상자 안에서 줄을 바꾼다
        className={`absolute top-full z-30 mt-1.5 w-56 max-w-[calc(100vw-2rem)] whitespace-normal rounded-lg border border-foreground/10 bg-background p-2.5 text-left text-xs font-normal leading-relaxed text-foreground shadow-lg before:absolute before:inset-x-0 before:-top-2 before:h-2 before:content-[''] ${
          dismissed ? "hidden" : "hidden group-hover/term:block group-focus/term:block"
        } ${ALIGN[align]}`}
      >
        {note ?? (
          t && (
            <>
              {/* 용어 이름은 바로 앞 글자와 같아서 화면 읽기 프로그램에는 한 번만 */}
              <span aria-hidden className="font-semibold">{t.label}</span>
              <span className="text-muted"> = 주식의 ‘{t.stock}’</span>
              <span className="mt-1 block text-muted">{t.desc}</span>
            </>
          )
        )}
      </span>
    </span>
  );
}
