"use client";

import { usePathname } from "next/navigation";

// 좁은 화면 하단에 떠 있는 바(작품 상세는 주문 바, 그 밖은 하단 탭 바)만큼 푸터 아래를 비워 가리지 않게 한다
export function FooterSpacer() {
  const pathname = usePathname();
  const safe = { paddingBottom: "env(safe-area-inset-bottom, 0px)" };
  if (pathname.startsWith("/listing/")) return <div className="h-24 lg:hidden" style={safe} aria-hidden />;
  return <div className="h-16 md:hidden" style={safe} aria-hidden />;
}
