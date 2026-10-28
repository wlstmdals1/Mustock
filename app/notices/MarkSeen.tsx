"use client";

import { useEffect } from "react";
import { markNoticesSeen } from "@/app/lib/notices";

// 공지사항을 열면 지금 보이는 가장 최근 공지까지 읽은 것으로 → 머리글 📣 빨간 점이 꺼진다
export function MarkSeen({ latest }: { latest: number }) {
  useEffect(() => {
    if (latest) markNoticesSeen(latest);
  }, [latest]);
  return null;
}
