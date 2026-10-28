// 클라이언트 전용: 간편 비밀번호(PIN)와 생체 인증(WebAuthn) 잠금.
// Google 로그인으로 '이 기기'를 기억해 두고, 투자·자산 확인처럼 민감한 순간에만
// PIN 또는 지문/Face ID/Windows Hello 로 빠르게 본인 확인을 한다.
// 모의투자 환경이므로 서버 검증 없이 이 브라우저(localStorage) 안에서만 동작한다.

export const PIN_LENGTH = 6;
export const MAX_FAILS = 5;

export interface QuickConfig {
  pinHash?: string;
  salt?: string;
  credId?: string; // WebAuthn 자격 증명 id (base64url)
  fails?: number;
}

const quickKey = (uid: string) => `mustock.quick.${uid}`;
const UNLOCK_KEY = "mustock.unlocked"; // 탭(세션) 단위 잠금 해제 표시

export function loadQuick(uid: string): QuickConfig {
  try {
    const raw = localStorage.getItem(quickKey(uid));
    return raw ? (JSON.parse(raw) as QuickConfig) : {};
  } catch {
    return {};
  }
}

function saveQuick(uid: string, cfg: QuickConfig) {
  try {
    localStorage.setItem(quickKey(uid), JSON.stringify(cfg));
  } catch {}
}

// ── 잠금 해제 상태 (탭을 닫으면 다시 잠김) ─────────────

export function isUnlocked(uid: string): boolean {
  try {
    return sessionStorage.getItem(UNLOCK_KEY) === uid;
  } catch {
    return false;
  }
}

export function setUnlocked(uid: string | null) {
  try {
    if (uid) sessionStorage.setItem(UNLOCK_KEY, uid);
    else sessionStorage.removeItem(UNLOCK_KEY);
  } catch {}
}

// ── PIN ────────────────────────────────────────────────

function toB64url(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64url(s: string): Uint8Array<ArrayBuffer> {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function randomB64(n: number): string {
  return toB64url(crypto.getRandomValues(new Uint8Array(n)));
}

async function hashPin(pin: string, salt: string): Promise<string> {
  const data = new TextEncoder().encode(`${salt}:${pin}`);
  // crypto.subtle 은 HTTPS·localhost 에서만 제공됨 → 그 외에는 FNV 해시로 대체
  if (crypto.subtle) {
    return toB64url(await crypto.subtle.digest("SHA-256", data));
  }
  let h = 2166136261;
  for (const b of data) {
    h ^= b;
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

export async function setPin(uid: string, pin: string) {
  const salt = randomB64(16);
  const pinHash = await hashPin(pin, salt);
  saveQuick(uid, { ...loadQuick(uid), pinHash, salt, fails: 0 });
}

export type PinCheck =
  | { ok: true }
  | { ok: false; fails: number; locked: boolean };

export async function checkPin(uid: string, pin: string): Promise<PinCheck> {
  const cfg = loadQuick(uid);
  if (!cfg.pinHash || !cfg.salt) return { ok: false, fails: 0, locked: false };
  if ((await hashPin(pin, cfg.salt)) === cfg.pinHash) {
    saveQuick(uid, { ...cfg, fails: 0 });
    return { ok: true };
  }
  const fails = (cfg.fails ?? 0) + 1;
  const locked = fails >= MAX_FAILS;
  // 5회 틀리면 간편 인증을 지우고 Google 로그인부터 다시 하게 한다
  if (locked) clearQuick(uid);
  else saveQuick(uid, { ...cfg, fails });
  return { ok: false, fails, locked };
}

// PIN 을 지우면 생체 인증도 함께 해제 (PIN 이 생체 인증의 대체 수단이므로)
export function clearQuick(uid: string) {
  try {
    localStorage.removeItem(quickKey(uid));
  } catch {}
}

// ── 생체 인증 (WebAuthn 플랫폼 인증기) ────────────────

export async function bioSupported(): Promise<boolean> {
  try {
    if (typeof window === "undefined" || !window.PublicKeyCredential)
      return false;
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

export async function registerBio(user: {
  id: string;
  name: string;
}): Promise<boolean> {
  try {
    const cred = (await navigator.credentials.create({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        rp: { name: "뮤즈증권" },
        user: {
          id: new TextEncoder().encode(user.id),
          name: user.name,
          displayName: user.name,
        },
        pubKeyCredParams: [
          { type: "public-key", alg: -7 }, // ES256
          { type: "public-key", alg: -257 }, // RS256
        ],
        authenticatorSelection: {
          authenticatorAttachment: "platform",
          userVerification: "required",
          residentKey: "discouraged",
        },
        timeout: 60_000,
      },
    })) as PublicKeyCredential | null;
    if (!cred) return false;
    saveQuick(user.id, { ...loadQuick(user.id), credId: toB64url(cred.rawId) });
    return true;
  } catch {
    return false;
  }
}

export async function verifyBio(uid: string): Promise<boolean> {
  const cfg = loadQuick(uid);
  if (!cfg.credId) return false;
  try {
    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        allowCredentials: [{ type: "public-key", id: fromB64url(cfg.credId) }],
        userVerification: "required",
        timeout: 60_000,
      },
    });
    if (!assertion) return false;
    saveQuick(uid, { ...cfg, fails: 0 });
    return true;
  } catch {
    return false;
  }
}

export function clearBio(uid: string) {
  const cfg = loadQuick(uid);
  delete cfg.credId;
  saveQuick(uid, cfg);
}
