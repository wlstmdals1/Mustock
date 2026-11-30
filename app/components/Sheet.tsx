"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

// 아래에서 올라오는 시트: 브라우저 기본 모달(<dialog> showModal)이라 뒤 화면을 막고, 포커스를 시트 안으로 옮기고,
// Esc 로 닫히고, 닫으면 눌렀던 버튼으로 포커스를 돌려준다. 바깥 어두운 곳을 눌러도 닫힌다
export function Sheet({
  label,
  onClose,
  children,
  center = false,
}: {
  label: string;
  onClose: () => void;
  children: React.ReactNode;
  center?: boolean | "sm"; // 아래에 붙이지 않고 화면 가운데에 (커튼콜). "sm": 폰에서는 아래, 넓은 화면에서는 가운데 (주문 확인·간편 인증)
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const fit = useVisibleFit();
  // layout effect: 화면에서 빠지기 직전에 close() 해야 브라우저가 포커스를 돌려준다
  useLayoutEffect(() => {
    const d = ref.current;
    d?.showModal();
    return () => d?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={label}
      // Esc 는 'cancel' 로 받는다. 'close' 는 화면에서 빠질 때(아래 close())에도 와서, 개발 모드처럼 붙였다 뗐다 다시 붙이면
      // 열리자마자 닫혀 버린다. 기본 닫기는 막고 상태로 닫는다 (빠지면서 close() 가 된다)
      onCancel={(e) => {
        e.preventDefault();
        // 시트 안에 연 시트(기록 창 위 티켓 그림·사진 크게 보기)에서 Esc 를 누르면 위 시트만 닫는다 (React 이벤트는 바깥 시트로도 올라간다)
        e.stopPropagation();
        onClose();
      }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className={`max-h-[90dvh] max-w-md overflow-y-auto overscroll-contain bg-transparent text-foreground backdrop:bg-black/50 ${
        center === true
          ? "m-auto w-[calc(100%-2rem)] rounded-2xl"
          : `mx-auto mb-0 mt-auto w-full rounded-t-2xl ${center === "sm" ? "sm:m-auto sm:w-[calc(100%-2rem)] sm:rounded-2xl" : ""}`
      }`}
      style={{
        paddingBottom: "env(safe-area-inset-bottom, 0px)",
        ...(fit && { maxHeight: fit.maxHeight }),
        // 아래에 붙는 시트는 가려진 아래쪽(키보드 등)만큼 올린다
        ...(fit && fit.covered > 0 && center !== true && { marginBottom: fit.covered }),
      }}
    >
      {children}
    </dialog>
  );
}

// 실제로 보이는 화면 높이 (window.visualViewport). 삼성 인터넷은 북마크 표시줄이 있어도 dvh 가 줄지 않아
// 시트 윗부분(투자하기·닫기 X)이 화면 위로 잘렸다 → 보이는 높이의 90% 까지만
function useVisibleFit() {
  const [fit, setFit] = useState<{ maxHeight: number; covered: number } | null>(null);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const update = () => {
      const visible = Math.min(vv.height, window.innerHeight);
      setFit({
        maxHeight: Math.round(visible * 0.9),
        covered: Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)),
      });
    };
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
    };
  }, []);
  return fit;
}
