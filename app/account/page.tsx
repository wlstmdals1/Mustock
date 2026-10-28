"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth, type SignInResult } from "@/app/lib/auth-context";
import { AuthGate } from "@/app/components/AuthGate";
import { PinSetup } from "@/app/components/PinSetup";
import {
  bioSupported,
  clearBio,
  clearQuick,
  registerBio,
} from "@/app/lib/quick-auth";

export default function AccountPage() {
  return (
    <main className="mx-auto w-full max-w-xl flex-1 px-4 py-8">
      <h1 className="mb-6 text-2xl font-bold tracking-tight">내 계정</h1>
      <AuthGate>
        <AccountSettings />
      </AuthGate>
    </main>
  );
}

function AccountSettings() {
  const router = useRouter();
  const { user, quick, refreshQuick, logout, signInWithGoogle } = useAuth();
  const [settingPin, setSettingPin] = useState(false);
  const [canBio, setCanBio] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [switchAccount, setSwitchAccount] = useState<(() => Promise<SignInResult>) | null>(null);

  useEffect(() => {
    bioSupported().then(setCanBio);
  }, []);

  if (!user) return null;
  const isGuest = user.provider === "guest";
  const hasPin = Boolean(quick.pinHash);
  const hasBio = Boolean(quick.credId);

  if (settingPin) {
    return (
      <div className="rounded-xl border border-foreground/10 p-6">
        <PinSetup
          onDone={() => {
            setSettingPin(false);
            setMsg("간편 비밀번호를 저장했어요.");
          }}
          onSkip={() => setSettingPin(false)}
          skipLabel="취소"
        />
      </div>
    );
  }

  async function onRegisterBio() {
    const ok = await registerBio(user!);
    refreshQuick();
    setMsg(ok ? "생체 인증을 등록했어요." : "생체 인증 등록이 취소됐어요.");
  }

  // 게스트 → Google 연결 (같은 계정이라 투자 기록이 그대로 이어진다)
  async function onConnect(action: () => Promise<SignInResult> = signInWithGoogle) {
    setSwitchAccount(null);
    const r = await action();
    if (r.ok) {
      setMsg("Google 계정을 연결했어요. 이제 다른 기기에서도 이어서 투자할 수 있어요.");
      return;
    }
    setMsg(r.error);
    if (r.switchAccount) setSwitchAccount(() => r.switchAccount!);
  }

  async function onLogout() {
    if (
      isGuest &&
      !window.confirm(
        "게스트로 로그아웃하면 지금까지의 투자 기록을 다시 찾을 수 없어요. 그래도 로그아웃할까요?\n(기록을 지키려면 먼저 Google 계정을 연결하세요)"
      )
    )
      return;
    await logout();
    router.push("/");
  }

  const row = "flex items-center justify-between gap-3 px-4 py-4";
  const btn =
    "shrink-0 rounded-lg border border-foreground/10 px-3 py-1.5 text-sm hover:bg-accent/10";

  return (
    <div className="flex flex-col gap-6">
      {/* 프로필 */}
      <section className="flex items-center gap-4 rounded-xl border border-foreground/10 p-4">
        {user.avatar ? (
          // eslint-disable-next-line @next/next/no-img-element -- Google 프로필 이미지 (외부 주소)
          <img src={user.avatar} alt="" className="h-12 w-12 rounded-full object-cover" />
        ) : (
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-accent/10 text-xl font-bold">
            {user.name.slice(0, 1)}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <div className="truncate font-semibold">{user.name}</div>
          <div className="text-sm text-muted">
            {isGuest ? "게스트로 이용 중" : "Google 계정으로 로그인"}
          </div>
        </div>
        <button type="button" onClick={onLogout} className={btn}>
          로그아웃
        </button>
      </section>

      {isGuest && (
        <section className="rounded-xl border border-amber-500/30 bg-amber-500/[0.06] p-4">
          <div className="font-semibold">Google 계정을 연결하세요</div>
          <p className="mt-1 text-sm text-muted">
            게스트 기록은 이 브라우저에만 묶여 있어서, 로그아웃하거나 브라우저 데이터를 지우면 사라져요.
            연결하면 지금까지의 투자 기록이 그대로 Google 계정으로 옮겨지고 다른 기기에서도 이어져요.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onConnect()}
              className="rounded-lg bg-accent px-3 py-1.5 text-sm font-semibold text-background hover:opacity-90"
            >
              Google 계정 연결하기
            </button>
            {switchAccount && (
              <button type="button" onClick={() => onConnect(switchAccount)} className={btn}>
                그 계정으로 전환하기
              </button>
            )}
          </div>
          {msg && (
            <p className="mt-3 text-sm text-muted" role="status">
              {msg}
            </p>
          )}
        </section>
      )}

      {/* 간편 인증 (실제 계정을 보호하는 용도라 Google 계정에서만) */}
      {!isGuest && <section>
        <h2 className="mb-2 font-semibold">간편 로그인</h2>
        <div className="divide-y divide-foreground/10 rounded-xl border border-foreground/10">
          <div className={row}>
            <div>
              <div className="font-medium">간편 비밀번호</div>
              <div className="text-sm text-muted">
                {hasPin
                  ? "투자할 때 6자리 비밀번호로 본인 확인해요"
                  : "설정하면 투자 전 6자리로 빠르게 본인 확인해요"}
              </div>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setSettingPin(true)} className={btn}>
                {hasPin ? "변경" : "설정"}
              </button>
              {hasPin && (
                <button
                  type="button"
                  onClick={() => {
                    clearQuick(user.id);
                    refreshQuick();
                    setMsg("간편 비밀번호와 생체 인증을 해제했어요.");
                  }}
                  className={btn}
                >
                  해제
                </button>
              )}
            </div>
          </div>

          <div className={row}>
            <div>
              <div className="font-medium">생체 인증</div>
              <div className="text-sm text-muted">
                {!canBio
                  ? "이 기기·브라우저는 생체 인증을 지원하지 않아요"
                  : !hasPin
                  ? "간편 비밀번호를 먼저 설정해 주세요"
                  : hasBio
                  ? "지문·Face ID·Windows Hello 로 확인해요"
                  : "비밀번호 대신 지문·Face ID 로 확인할 수 있어요"}
              </div>
            </div>
            {canBio && hasPin && (
              <button
                type="button"
                onClick={
                  hasBio
                    ? () => {
                        clearBio(user.id);
                        refreshQuick();
                        setMsg("생체 인증을 해제했어요.");
                      }
                    : onRegisterBio
                }
                className={btn}
              >
                {hasBio ? "해제" : "등록"}
              </button>
            )}
          </div>
        </div>
        {msg && (
          <p className="mt-3 text-sm text-muted" role="status">
            {msg}
          </p>
        )}
        <p className="mt-3 text-xs text-muted">
          간편 비밀번호와 생체 인증 정보는 서버로 보내지 않고 이 기기에만 저장돼요.
          비밀번호를 5회 틀리면 초기화되고 Google 로그인을 다시 해야 해요.
        </p>
      </section>}
    </div>
  );
}
