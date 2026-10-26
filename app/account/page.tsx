"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/app/lib/auth-context";
import { AuthGate } from "@/app/components/AuthGate";
import { PinSetup } from "@/app/components/PinSetup";
import {
  bioSupported,
  clearBio,
  clearQuick,
  registerBio,
} from "@/app/lib/quick-auth";

const PROVIDER_LABEL = { kakao: "카카오", naver: "네이버", google: "Google" };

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
  const { user, quick, refreshQuick, logout } = useAuth();
  const [settingPin, setSettingPin] = useState(false);
  const [canBio, setCanBio] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    bioSupported().then(setCanBio);
  }, []);

  if (!user) return null;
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

  const row = "flex items-center justify-between gap-3 px-4 py-4";
  const btn =
    "shrink-0 rounded-lg border border-foreground/10 px-3 py-1.5 text-sm hover:bg-accent/10";

  return (
    <div className="flex flex-col gap-6">
      {/* 프로필 */}
      <section className="flex items-center gap-4 rounded-xl border border-foreground/10 p-4">
        {user.avatar ? (
          // eslint-disable-next-line @next/next/no-img-element -- 제공자별 외부 프로필 이미지
          <img src={user.avatar} alt="" className="h-12 w-12 rounded-full object-cover" />
        ) : (
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-accent/10 text-xl font-bold">
            {user.name.slice(0, 1)}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <div className="truncate font-semibold">{user.name}</div>
          <div className="text-sm text-muted">
            {PROVIDER_LABEL[user.provider]} 계정으로 로그인
            {user.demo && " · 체험 계정"}
          </div>
        </div>
        <button
          type="button"
          onClick={async () => {
            await logout();
            router.push("/");
          }}
          className={btn}
        >
          로그아웃
        </button>
      </section>

      {/* 간편 인증 */}
      <section>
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
          비밀번호를 5회 틀리면 초기화되고 소셜 로그인을 다시 해야 해요.
        </p>
      </section>
    </div>
  );
}
