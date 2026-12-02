"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Camera, Pencil, ShieldCheck } from "lucide-react";
import {
  NICKNAME_MAX,
  nicknameProblem,
  useAuth,
  type SignInResult,
} from "@/app/lib/auth-context";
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
  const [photoMsg, setPhotoMsg] = useState<{ ok: boolean; text: string } | null>(null);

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

  // 게스트 → Google 연결 (같은 계정이라 투자 기록·관람 일지가 그대로 이어진다)
  async function onConnect(action: () => Promise<SignInResult> = signInWithGoogle) {
    setSwitchAccount(null);
    const r = await action();
    if (r.ok) {
      setMsg("Google 계정을 연결했어요. 이제 다른 기기에서도 투자와 관람 일지를 이어서 쓸 수 있어요.");
      return;
    }
    setMsg(r.error);
    if (r.switchAccount) setSwitchAccount(() => r.switchAccount!);
  }

  async function onLogout() {
    if (
      isGuest &&
      !window.confirm(
        "게스트로 로그아웃하면 지금까지의 투자 기록과 관람 일지를 다시 찾을 수 없어요. 그래도 로그아웃할까요?\n(기록을 지키려면 먼저 Google 계정을 연결하세요)"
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
      <section className="rounded-xl border border-foreground/10 p-4">
        <div className="flex items-center gap-4">
          <AvatarEditor onMessage={setPhotoMsg} />
          <div className="min-w-0 flex-1">
            <NicknameField name={user.name} />
            <div className="text-sm text-muted">
              {isGuest ? "게스트로 이용 중" : "Google 계정으로 로그인"}
            </div>
          </div>
          <button type="button" onClick={onLogout} className={btn}>
            로그아웃
          </button>
        </div>
        {photoMsg && (
          <p role="status" className={`mt-3 text-sm ${photoMsg.ok ? "text-muted" : "text-danger"}`}>
            {photoMsg.text}
          </p>
        )}
      </section>

      {user.admin && (
        <Link
          href="/admin"
          className="flex items-center justify-between rounded-xl border border-foreground/10 p-4 hover:bg-accent/[0.04]"
        >
          <span>
            <span className="block font-semibold">관리자 페이지</span>
            <span className="text-sm text-muted">회원 목록·투자 현황, 투자금 지급·초기화</span>
          </span>
          <ShieldCheck className="h-5 w-5 shrink-0 text-muted" />
        </Link>
      )}

      {isGuest && (
        <section className="rounded-xl border border-amber-500/30 bg-amber-500/[0.06] p-4">
          <div className="font-semibold">Google 계정을 연결하세요</div>
          <p className="mt-1 text-sm text-muted">
            게스트 기록은 이 브라우저에만 묶여 있어서, 로그아웃하거나 브라우저 데이터를 지우면 사라져요.
            연결하면 지금까지의 투자 기록과 관람 일지가 그대로 Google 계정으로 옮겨지고 다른 기기에서도 이어져요.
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
                  ? "투자하거나 내 계좌·관람 일지를 열 때 6자리 비밀번호로 본인 확인해요"
                  : "설정하면 투자하거나 내 계좌·관람 일지를 열 때 6자리로 빠르게 본인 확인해요"}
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

      <DeleteAccount />
    </div>
  );
}

// 계정 삭제 (탈퇴): 되돌릴 수 없으니 무엇이 지워지고 남는지 먼저 보여 주고 한 번 더 묻는다
function DeleteAccount() {
  const router = useRouter();
  const { user, deleteAccount } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!user) return null;

  async function onDelete() {
    if (!window.confirm(`정말 계정을 삭제할까요?\n${user!.name}님의 투자 기록·관람 일지(다이어리)·응원 화환이 모두 지워지고 되돌릴 수 없어요.`)) return;
    setBusy(true);
    setError(null);
    const r = await deleteAccount();
    setBusy(false);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    router.push("/");
  }

  return (
    <section className="rounded-xl border border-red-600/25 p-4">
      <h2 className="font-semibold">계정 삭제</h2>
      <p className="mt-1 text-sm text-muted">
        내 계좌(투자 기록)·회원 정보, 관람 일지(기록·예매·올린 사진·다이어리 꾸밈·내가 만든 다이어리), 보낸 응원 화환, 공모주 청약, 고객센터 문의가 지워지고
        되돌릴 수 없어요. 예전 피드·토론 글과 랭킹 기록이 있으면 함께 지워져요. 이름 없이 작품과 수량만 담긴 거래 기록·흥행 예측 선택과, 예전에 다른 사람 글에 단
        댓글은 남아요. Google 계정은 지우기 전에 본인 확인 창이 한 번 떠요.
      </p>
      {error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
      <button
        type="button"
        onClick={onDelete}
        disabled={busy}
        className="mt-3 h-10 rounded-lg border border-red-600/40 px-4 text-sm font-semibold text-danger hover:bg-red-600/10 disabled:opacity-40"
      >
        {busy ? "지우는 중…" : "계정 삭제"}
      </button>
    </section>
  );
}

// 프로필 사진: 사진을 누르면 파일을 고르고, 가운데를 정사각형으로 잘라 저장한다.
// 직접 올린 사진이 있으면 '기본 사진으로'(Google 사진 또는 이름 첫 글자)로 되돌릴 수 있다
function AvatarEditor({ onMessage }: { onMessage: (m: { ok: boolean; text: string } | null) => void }) {
  const { user, updatePhoto } = useAuth();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  if (!user) return null;

  async function run(file: File | null) {
    setBusy(true);
    onMessage(null);
    const r = await updatePhoto(file);
    setBusy(false);
    if (fileRef.current) fileRef.current.value = "";
    onMessage(
      r.ok
        ? { ok: true, text: file ? "프로필 사진을 바꿨어요. 새로 쓰는 글부터 이 사진으로 보여요." : "기본 사진으로 되돌렸어요." }
        : { ok: false, text: r.error }
    );
  }

  return (
    <div className="flex shrink-0 flex-col items-center gap-1">
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        disabled={busy}
        aria-label="프로필 사진 바꾸기"
        title="프로필 사진 바꾸기"
        className="relative h-14 w-14 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        {user.avatar ? (
          // eslint-disable-next-line @next/next/no-img-element -- 직접 올린 사진(data URL) 또는 Google 프로필 사진(외부 주소)
          <img src={user.avatar} alt="" className="h-14 w-14 rounded-full object-cover" />
        ) : (
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-accent/10 text-xl font-bold">
            {user.name.slice(0, 1)}
          </span>
        )}
        <span className="absolute -bottom-0.5 -right-0.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-background bg-foreground text-background">
          <Camera className="h-3.5 w-3.5" />
        </span>
        {busy && (
          <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/50 text-xs font-semibold text-white">
            저장 중
          </span>
        )}
      </button>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) run(f);
        }}
      />
      {user.customPhoto && (
        <button
          type="button"
          onClick={() => run(null)}
          disabled={busy}
          className="text-xs text-muted hover:text-foreground disabled:opacity-40"
        >
          기본 사진으로
        </button>
      )}
    </div>
  );
}

// 별명: 연필 버튼을 누르면 그 자리에서 고친다 (Enter 저장, Esc 취소)
function NicknameField({ name }: { name: string }) {
  const { updateNickname } = useAuth();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(name);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const problem = nicknameProblem(text);

  function start() {
    setText(name);
    setError(null);
    setEditing(true);
  }

  async function save() {
    if (problem) {
      setError(problem);
      return;
    }
    if (text.trim() === name) {
      setEditing(false);
      return;
    }
    setSaving(true);
    const r = await updateNickname(text);
    setSaving(false);
    if (r.ok) setEditing(false);
    else setError(r.error);
  }

  if (!editing) {
    return (
      <div className="flex min-w-0 items-center gap-1">
        <span className="truncate font-semibold">{name}</span>
        <button
          type="button"
          onClick={start}
          aria-label="별명 수정"
          title="별명 수정"
          className="shrink-0 rounded-md p-1 text-muted hover:bg-accent/10 hover:text-foreground"
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div className="mb-1">
      <div className="flex items-center gap-1.5">
        <input
          autoFocus
          value={text}
          maxLength={NICKNAME_MAX + 4}
          onChange={(e) => {
            setText(e.target.value);
            setError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") save();
            if (e.key === "Escape") setEditing(false);
          }}
          aria-label="별명"
          aria-invalid={Boolean(error)}
          className="h-8 min-w-0 flex-1 rounded-lg border border-foreground/15 bg-transparent px-2.5 text-sm font-semibold outline-none focus:border-foreground/40"
        />
        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="h-8 shrink-0 rounded-lg bg-accent px-3 text-sm font-semibold text-background hover:opacity-90 disabled:opacity-50"
        >
          {saving ? "저장 중" : "저장"}
        </button>
        <button
          type="button"
          onClick={() => setEditing(false)}
          className="h-8 shrink-0 rounded-lg px-2 text-sm text-muted hover:text-foreground"
        >
          취소
        </button>
      </div>
      <p className={`mt-1 text-xs ${error ? "text-danger" : "text-muted"}`} role={error ? "alert" : undefined}>
        {error ?? `${text.trim().length}/${NICKNAME_MAX}자 · 응원 화환에 이 별명으로 표시돼요`}
      </p>
    </div>
  );
}
