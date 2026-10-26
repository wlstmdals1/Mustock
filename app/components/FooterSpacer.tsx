"use client";

import { usePathname } from "next/navigation";

// 작품 상세는 좁은 화면에서 하단에 주문 바가 떠 있으므로, 그 높이만큼 푸터 아래를 비워 가리지 않게 한다
export function FooterSpacer() {
  const pathname = usePathname();
  if (!pathname.startsWith("/listing/")) return null;
  return <div className="h-24 lg:hidden" style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }} aria-hidden />;
}
