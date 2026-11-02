"use client";

// 로그인: Firebase Authentication (Google 로그인 + 게스트 = 익명 로그인)
// - 게스트도 Firebase 계정(uid)이 있어서 투자 기록이 Firestore 에 저장된다
// - 게스트가 나중에 Google 로 로그인하면 같은 계정에 Google 을 '연결'해서 기록이 그대로 이어진다
// - 로그인 상태는 Firebase SDK 가 브라우저에 보관한다 (서버 세션·쿠키 없음)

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
import { MEMBER_KEY } from "./member-hint";
import { FirebaseError } from "firebase/app";
import {
  deleteUser,
  GoogleAuthProvider,
  linkWithPopup,
  reauthenticateWithPopup,
  onAuthStateChanged,
  signInAnonymously,
  signInWithCredential,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { deleteField, doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { isAdminEmail } from "./admin";
import { squareAvatar } from "./avatar";
import { firebaseAuth, firebaseConfigured, firestore, USERS } from "./firebase";
import { deleteMyData } from "./delete-account";
import {
  clearQuick,
  isUnlocked,
  loadQuick,
  setUnlocked,
  type QuickConfig,
} from "./quick-auth";
import { LockSheet } from "@/app/components/LockSheet";

export type Provider = "google" | "guest";

export interface SessionUser {
  id: string; // Firebase uid (게스트가 Google 을 연결해도 그대로)
  name: string;
  provider: Provider;
  avatar?: string; // 직접 올린 프로필 사진이 있으면 그것, 없으면 Google 프로필 사진
  customPhoto?: boolean; // 직접 올린 사진을 쓰는 중
  email?: string; // Google 계정만
  admin: boolean; // 관리자 메뉴 표시용 (실제 권한은 firestore.rules 가 확인)
}

// 실패하면 화면에 보여줄 문구. 게스트가 이미 가입된 Google 계정으로 로그인하면
// switchAccount 로 그 계정으로 옮겨 갈 수 있다 (게스트 기록은 이어지지 않는다)
export type SignInResult =
  | { ok: true }
  | { ok: false; error: string; switchAccount?: () => Promise<SignInResult> };

interface AuthState {
  user: SessionUser | null;
  ready: boolean; // 로그인 상태·간편 인증 설정 로드 완료 여부
  configured: boolean; // Firebase 설정(.env.local) 여부
  quick: QuickConfig; // 현재 사용자의 PIN/생체 인증 설정
  unlocked: boolean; // 간편 인증이 없거나, 이 탭에서 이미 확인함
  requestUnlock: () => Promise<boolean>; // 필요하면 잠금 해제 시트를 띄운다
  markUnlocked: () => void;
  refreshQuick: () => void;
  signInWithGoogle: () => Promise<SignInResult>; // 게스트면 지금 계정에 Google 을 연결
  signInAsGuest: () => Promise<SignInResult>;
  updateNickname: (name: string) => Promise<SignInResult>; // 별명 = Firebase 계정의 표시 이름
  updatePhoto: (file: File | null) => Promise<SignInResult>; // null = 직접 올린 사진을 지우고 기본으로
  logout: () => Promise<void>;
  deleteAccount: () => Promise<SignInResult>; // 데이터와 로그인 계정을 지운다 (되돌릴 수 없다)
}

export const NICKNAME_MIN = 2;
export const NICKNAME_MAX = 12;

// 별명 규칙: 앞뒤 공백 제외 2~12자, 줄바꿈·제어 문자 없이. 문제가 없으면 null
export function nicknameProblem(raw: string): string | null {
  const name = raw.trim();
  if (name.length < NICKNAME_MIN) return `별명은 ${NICKNAME_MIN}자 이상이어야 해요.`;
  if (name.length > NICKNAME_MAX) return `별명은 ${NICKNAME_MAX}자까지 쓸 수 있어요.`;
  if (/[\u0000-\u001f\u007f]/.test(name)) return "별명에 쓸 수 없는 문자가 있어요.";
  // 운영진 사칭 막기 (firestore.rules 의 okName 과 같은 목록)
  if (/운영자|관리자|운영진/.test(name)) return "운영진으로 보일 수 있는 별명은 쓸 수 없어요.";
  return null;
}

const AuthContext = createContext<AuthState | null>(null);

const ERROR_TEXT: Record<string, string> = {
  "auth/popup-closed-by-user": "로그인을 취소했어요.",
  "auth/cancelled-popup-request": "로그인을 취소했어요.",
  "auth/user-cancelled": "로그인을 취소했어요.",
  "auth/popup-blocked": "팝업이 차단됐어요. 브라우저 주소창에서 팝업을 허용해 주세요.",
  "auth/operation-not-allowed":
    "Firebase 콘솔 → Authentication → 로그인 방법에서 Google·익명 로그인을 켜 주세요.",
  "auth/configuration-not-found":
    "Firebase 콘솔 → Authentication 에서 '시작하기'를 누르고 Google·익명 로그인을 켜 주세요.",
  "auth/admin-restricted-operation":
    "Firebase 콘솔 → Authentication → 로그인 방법에서 익명 로그인을 켜 주세요.",
  "auth/unauthorized-domain":
    "Firebase 콘솔 → Authentication → 설정 → 승인된 도메인에 이 사이트 주소를 추가해 주세요.",
  "auth/network-request-failed": "네트워크 연결을 확인해 주세요.",
  "auth/invalid-api-key": "Firebase API 키가 올바르지 않아요. .env.local 의 설정값을 확인해 주세요.",
  "auth/api-key-not-valid.-please-pass-a-valid-api-key.":
    "Firebase API 키가 올바르지 않아요. .env.local 의 설정값을 확인해 주세요.",
};

function failure(e: unknown): SignInResult {
  const code = e instanceof FirebaseError ? e.code : "";
  return {
    ok: false,
    error: ERROR_TEXT[code] ?? "로그인하지 못했어요. 잠시 후 다시 시도해 주세요.",
  };
}

function toUser(u: User): SessionUser {
  if (u.isAnonymous)
    return { id: u.uid, name: u.displayName || "게스트", provider: "guest", admin: false };
  // 직접 정한 별명(displayName)이 먼저. 게스트에서 연결한 계정은 이름·사진·메일이 Google 제공자 정보에만 있을 수 있다
  const google = u.providerData.find((p) => p.providerId === "google.com");
  const email = u.email || google?.email || undefined;
  return {
    id: u.uid,
    name: u.displayName || google?.displayName || email?.split("@")[0] || "사용자",
    provider: "google",
    avatar: u.photoURL || google?.photoURL || undefined,
    email,
    admin: u.emailVerified && isAdminEmail(email),
  };
}

// 직접 올린 프로필 사진을 얹는다 (회원 문서의 photo — 없으면 Google 사진 그대로)
function withPhoto(s: SessionUser, photo: string | null | undefined): SessionUser {
  return photo ? { ...s, avatar: photo, customPhoto: true } : s;
}

// 관리자 화면의 회원 목록용: 로그인·별명 변경 때마다 이름과 마지막 접속 시각을 남긴다
// (avatar 는 Google 사진. 직접 올린 사진은 photo 필드에 따로 둔다)
function recordProfile(u: User, s: SessionUser) {
  setDoc(
    doc(firestore(), USERS, u.uid),
    {
      name: s.name,
      provider: s.provider,
      email: u.email ?? null, // 로그인 토큰의 메일과 같아야 한다 (firestore.rules)
      avatar: s.avatar ?? null,
      createdAt: u.metadata.creationTime ? Date.parse(u.metadata.creationTime) : null,
      lastSeenAt: serverTimestamp(),
    },
    { merge: true }
  ).catch(() => {});
}

// 로그인 여부를 다음 방문의 첫 페인트용으로 기억한다 (member-hint.ts)
function rememberMember(on: boolean) {
  document.documentElement.toggleAttribute("data-member", on);
  try {
    if (on) localStorage.setItem(MEMBER_KEY, "1");
    else localStorage.removeItem(MEMBER_KEY);
  } catch {}
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [ready, setReady] = useState(!firebaseConfigured); // 설정이 없으면 '로그인 안 함' 상태로 바로 준비
  const [quick, setQuick] = useState<QuickConfig>({});
  const [unlockedFor, setUnlockedFor] = useState<string | null>(null);
  const [prompting, setPrompting] = useState(false);
  const resolver = useRef<((ok: boolean) => void) | null>(null);
  const photos = useRef(new Map<string, string | null>()); // uid → 직접 올린 사진 (null = 없음)

  const applyUser = useCallback((u: User | null) => {
    const base = u ? toUser(u) : null;
    const known = base ? photos.current.get(base.id) : undefined;
    setUser(base && withPhoto(base, known));
    setQuick(base ? loadQuick(base.id) : {});
    setUnlockedFor(base && isUnlocked(base.id) ? base.id : null);
    setReady(true);
    rememberMember(Boolean(base));
    if (!u || !base) return;
    if (known !== undefined) {
      recordProfile(u, base);
      return;
    }
    // 처음 보는 계정이면 직접 올린 사진이 있는지 먼저 읽고 나서 접속 기록을 남긴다
    // (기록을 먼저 쓰면 아직 서버에 안 간 그 기록이 읽기 결과에 겹쳐 사진이 빠진 문서가 보인다)
    getDoc(doc(firestore(), USERS, base.id))
      .then((snap) => {
        const photo = typeof snap.get("photo") === "string" ? (snap.get("photo") as string) : null;
        photos.current.set(base.id, photo);
        if (photo) setUser((cur) => (cur?.id === base.id ? withPhoto(cur, photo) : cur));
      })
      .catch(() => {})
      .finally(() => recordProfile(u, base));
  }, []);

  useEffect(() => {
    if (!firebaseConfigured) return;
    return onAuthStateChanged(firebaseAuth(), applyUser);
  }, [applyUser]);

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

  const signInWithGoogle = useCallback(async (): Promise<SignInResult> => {
    const auth = firebaseAuth();
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    const current = auth.currentUser;
    try {
      if (current?.isAnonymous) {
        // 같은 계정(uid)에 Google 을 붙인다 → 게스트 기록 유지. 계정이 바뀌지 않아 상태 알림이 오지 않으므로 직접 반영
        const r = await linkWithPopup(current, provider);
        applyUser(r.user);
      } else {
        await signInWithPopup(auth, provider);
      }
      return { ok: true };
    } catch (e) {
      if (e instanceof FirebaseError && e.code === "auth/credential-already-in-use") {
        const credential = GoogleAuthProvider.credentialFromError(e);
        if (credential) {
          return {
            ok: false,
            error:
              "이 Google 계정은 이미 뮤즈증권에 가입돼 있어요. 그 계정으로 전환하면 지금 게스트로 한 투자 기록은 이어지지 않아요.",
            switchAccount: async () => {
              try {
                await signInWithCredential(auth, credential);
                return { ok: true };
              } catch (e2) {
                return failure(e2);
              }
            },
          };
        }
      }
      return failure(e);
    }
  }, [applyUser]);

  const signInAsGuest = useCallback(async (): Promise<SignInResult> => {
    const auth = firebaseAuth();
    if (auth.currentUser) return { ok: true };
    try {
      await signInAnonymously(auth);
      return { ok: true };
    } catch (e) {
      return failure(e);
    }
  }, []);

  const updateNickname = useCallback(
    async (raw: string): Promise<SignInResult> => {
      const problem = nicknameProblem(raw);
      if (problem) return { ok: false, error: problem };
      const current = firebaseAuth().currentUser;
      if (!current) return { ok: false, error: "로그인이 필요해요." };
      try {
        await updateProfile(current, { displayName: raw.trim() });
        applyUser(current); // 프로필만 바뀌면 로그인 상태 알림이 오지 않으므로 직접 반영
        return { ok: true };
      } catch {
        return { ok: false, error: "별명을 저장하지 못했어요. 잠시 후 다시 시도해 주세요." };
      }
    },
    [applyUser]
  );

  const updatePhoto = useCallback(async (file: File | null): Promise<SignInResult> => {
    const current = firebaseAuth().currentUser;
    if (!current) return { ok: false, error: "로그인이 필요해요." };
    let photo: string | null = null;
    if (file) {
      try {
        photo = await squareAvatar(file);
      } catch (e) {
        return { ok: false, error: e instanceof Error ? e.message : "사진을 읽지 못했어요. 다른 사진을 골라 주세요." };
      }
    }
    try {
      await setDoc(doc(firestore(), USERS, current.uid), { photo: photo ?? deleteField() }, { merge: true });
    } catch {
      return { ok: false, error: "사진을 저장하지 못했어요. 잠시 후 다시 시도해 주세요." };
    }
    photos.current.set(current.uid, photo);
    setUser((cur) => (cur?.id === current.uid ? withPhoto(toUser(current), photo) : cur));
    return { ok: true };
  }, []);

  const logout = useCallback(async () => {
    try {
      if (firebaseConfigured) await signOut(firebaseAuth());
    } catch {}
    setUnlocked(null);
    setUnlockedFor(null);
    setQuick({});
    setUser(null);
    settle(false);
  }, [settle]);

  // 계정 삭제: (Google 계정은 본인 확인 창을 먼저 띄우고) 남긴 데이터를 지운 뒤 마지막에 로그인 계정을 지운다.
  // 확인을 먼저 받아 두면 Firebase 가 "최근 로그인 필요"로 계정 삭제를 거절하지 않는다
  const deleteAccount = useCallback(async (): Promise<SignInResult> => {
    const current = firebaseAuth().currentUser;
    if (!current) return { ok: false, error: "로그인이 필요해요." };
    // Google 계정은 본인 확인을 먼저: 데이터를 지운 뒤에 확인 창을 닫으면 반쯤 지워진 계정이 남고 계좌가 다시 저장된다
    if (!current.isAnonymous) {
      try {
        await reauthenticateWithPopup(current, new GoogleAuthProvider());
      } catch (e) {
        return failure(e);
      }
    }
    try {
      await deleteMyData(current.uid);
    } catch {
      return { ok: false, error: "데이터를 지우지 못했어요. 잠시 후 다시 시도해 주세요." };
    }
    try {
      await deleteUser(current);
    } catch (e) {
      return failure(e);
    }
    clearQuick(current.uid);
    await logout();
    return { ok: true };
  }, [logout]);

  return (
    <AuthContext.Provider
      value={{
        user,
        ready,
        configured: firebaseConfigured,
        quick,
        unlocked,
        requestUnlock,
        markUnlocked,
        refreshQuick,
        signInWithGoogle,
        signInAsGuest,
        updateNickname,
        updatePhoto,
        logout,
        deleteAccount,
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
