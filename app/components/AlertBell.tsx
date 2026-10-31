"use client";

import { useEffect, useRef, useState } from "react";
import { useKeepInView } from "@/app/lib/keep-in-view";
import Link from "next/link";
import { Bell } from "lucide-react";
import { useAlertItems, useAlertsSeen, type AlertItem } from "@/app/lib/alerts";
import { timeAgo } from "@/app/lib/feed";

const TONE: Record<AlertItem["tone"], string> = {
  up: "bg-red-600/10 text-red-600",
  down: "bg-blue-600/10 text-blue-600",
  neutral: "bg-foreground/10 text-muted",
};

// 머리글 🔔: 관심 작품 소식·목표가·내 계좌 소식. 안 읽은 개수를 배지로, 탭을 안 보고 있을 땐 (허락하면) 브라우저 알림으로
export function AlertBell() {
  const items = useAlertItems();
  const [seen, markSeen] = useAlertsSeen();
  const [open, setOpen] = useState(false);
  const [now, setNow] = useState(0);
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");
  const box = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  useKeepInView(panel, open);
  const unread = items.filter((i) => i.at > seen).length;

  // 브라우저 알림: 처음 본 목록은 건너뛰고, 그 뒤 새로 생긴 것만
  const notified = useRef<number | null>(null);
  useEffect(() => {
    const newest = items[0]?.at ?? 0;
    if (notified.current === null) {
      notified.current = newest;
      return;
    }
    const fresh = items.filter((i) => i.at > notified.current!);
    notified.current = Math.max(notified.current, newest);
    if (!fresh.length || typeof Notification === "undefined" || Notification.permission !== "granted" || !document.hidden) return;
    for (const i of fresh.slice(0, 3)) new Notification(`뮤즈증권 · ${i.title}`, { body: i.body, tag: i.id });
  }, [items]);

  // 바깥을 누르거나 Esc 면 닫는다
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function toggle() {
    if (!open) {
      setNow(Date.now());
      setPermission(typeof Notification === "undefined" ? "unsupported" : Notification.permission);
      if (items[0]) markSeen(items[0].at); // 열면 읽은 것으로
    }
    setOpen(!open);
  }

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        title={unread ? `알림 ${unread}개` : "알림"}
        aria-label={unread ? `알림, 안 읽은 알림 ${unread}개` : "알림"}
        className={`relative flex h-8 w-8 items-center justify-center rounded-full border border-foreground/10 hover:bg-accent/10 hover:text-foreground ${
          open ? "bg-accent/10 text-foreground" : "text-muted"
        }`}
      >
        <Bell className="h-4 w-4" />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold leading-none text-white ring-2 ring-background">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div ref={panel} className="absolute right-0 top-10 z-30 w-[min(22rem,calc(100vw-1rem))] overflow-hidden rounded-2xl border border-foreground/10 bg-background shadow-2xl">
          <div className="flex items-center justify-between border-b border-foreground/10 px-4 py-3">
            <span className="font-semibold">알림</span>
            {permission === "default" && (
              <button
                type="button"
                onClick={() => Notification.requestPermission().then(setPermission)}
                className="text-xs text-muted underline-offset-2 hover:text-foreground hover:underline"
              >
                브라우저 알림 켜기
              </button>
            )}
            {permission === "granted" && <span className="text-xs text-muted">브라우저 알림 켜짐</span>}
          </div>
          {items.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm leading-relaxed text-muted">
              최근 7일 동안 알림이 없어요.
              <br />
              작품에 ♡ 관심을 누르거나 🔔 목표가를 걸어 보세요.
            </p>
          ) : (
            <ul className="max-h-[60vh] divide-y divide-foreground/5 overflow-y-auto">
              {items.map((i) => (
                <li key={i.id}>
                  <Link href={i.href} onClick={() => setOpen(false)} className={`block px-4 py-3 hover:bg-foreground/[0.03] ${i.at > seen ? "bg-amber-500/[0.05]" : ""}`}>
                    <div className="flex items-center gap-1.5 text-[11px]">
                      <span className={`rounded px-1.5 py-0.5 font-semibold ${TONE[i.tone]}`}>{i.kind}</span>
                      <span className="ml-auto text-muted">{now ? timeAgo(i.at, now) : ""}</span>
                    </div>
                    <p className="mt-1 text-sm font-medium leading-snug">{i.title}</p>
                    <p className="mt-0.5 truncate text-xs text-muted">{i.body}</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
