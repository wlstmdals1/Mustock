"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import type { SessionUser } from "./auth";
import {
  isUnlocked,
  loadQuick,
  setUnlocked,
  type QuickConfig,
} from "./quick-auth";
import { LockSheet } from "@/app/components/LockSheet";

interface AuthState {
  user: SessionUser | null;
  ready: boolean; // 세션·간편 인증 설정 로드 완료 여부
  quick: QuickConfig; // 현재 사용자의 PIN/생체 인증 설정
  unlocked: boolean; // 간편 인증이 없거나, 이 탭에서 이미 확인함
  requestUnlock: () => Promise<boolean>; // 필요하면 잠금 해제 시트를 띄운다
  markUnlocked: () => void;
  refreshQuick: () => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [ready, setReady] = useState(false);
  const [quick, setQuick] = useState<QuickConfig>({});
  const [unlockedFor, setUnlockedFor] = useState<string | null>(null);
  const [prompting, setPrompting] = useState(false);
  const resolver = useRef<((ok: boolean) => void) | null>(null);

  useEffect(() => {
    let alive = true;
    async function load() {
      let u: SessionUser | null = null;
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        if (res.ok) u = ((await res.json()) as { user: SessionUser | null }).user;
      } catch {}
      if (!alive) return;
      setUser(u);
      if (u) {
        setQuick(loadQuick(u.id));
        if (isUnlocked(u.id)) setUnlockedFor(u.id);
      }
      setReady(true);
    }
    load();
    return () => {
      alive = false;
    };
  }, []);

  const unlocked = Boolean(user && (!quick.pinHash || unlockedFor === user.id));

  const markUnlocked = useCallback(() => {
    if (!user) return;
    setUnlocked(user.id);
    setUnlockedFor(user.id);
  }, [user]);

  const refreshQuick = useCallback(() => {
    if (user) setQuick(loadQuick(user.id));
  }, [user]);

  const requestUnlock = useCallback((): Promise<boolean> => {
    if (!user) return Promise.resolve(false);
    if (unlocked) return Promise.resolve(true);
    resolver.current?.(false);
    setPrompting(true);
    return new Promise((resolve) => {
      resolver.current = resolve;
    });
  }, [user, unlocked]);

  const settle = useCallback((ok: boolean) => {
    setPrompting(false);
    resolver.current?.(ok);
    resolver.current = null;
  }, []);

  const logout = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {}
    setUnlocked(null);
    setUnlockedFor(null);
    setQuick({});
    setUser(null);
    settle(false);
  }, [settle]);

  return (
    <AuthContext.Provider
      value={{
        user,
        ready,
        quick,
        unlocked,
        requestUnlock,
        markUnlocked,
        refreshQuick,
        logout,
      }}
    >
      {children}
      {prompting && user && (
        <LockSheet
          user={user}
          quick={quick}
          onSuccess={() => {
            markUnlocked();
            settle(true);
          }}
          onCancel={() => settle(false)}
          onRelogin={async (reason) => {
            const next = window.location.pathname;
            await logout();
            router.push(
              `/login?next=${encodeURIComponent(next)}${reason ? `&error=${reason}` : ""}`
            );
          }}
        />
      )}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
