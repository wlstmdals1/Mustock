import type { ReactNode } from "react";
import { TERMS, type TermKey } from "@/app/lib/terms";

const ALIGN = {
  center: "left-1/2 -translate-x-1/2",
  left: "left-0",
  right: "right-0",
};

// 컬쳐 용어 + 마우스를 올리거나 포커스하면 원래 주식 용어를 알려주는 툴팁
export function Term({
  k,
  children,
  align = "center",
}: {
  k: TermKey;
  children?: ReactNode;
  align?: keyof typeof ALIGN;
}) {
  const t = TERMS[k];
  return (
    <span
      tabIndex={0}
      className="group relative inline-block cursor-help underline decoration-muted/50 decoration-dotted underline-offset-4 outline-none"
    >
      {children ?? t.label}
      <span
        role="tooltip"
        // 평소에는 그리지 않아야(display:none) 화면 끝에서 페이지 폭을 넓히지 않는다
        className={`pointer-events-none absolute top-full z-30 mt-1.5 hidden w-56 max-w-[calc(100vw-2rem)] rounded-lg border border-foreground/10 bg-background p-2.5 text-left text-xs font-normal leading-relaxed text-foreground shadow-lg group-hover:block group-focus:block ${ALIGN[align]}`}
      >
        <span className="font-semibold">{t.label}</span>
        <span className="text-muted"> = 주식의 ‘{t.stock}’</span>
        <span className="mt-1 block text-muted">{t.desc}</span>
      </span>
    </span>
  );
}
