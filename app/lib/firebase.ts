// 브라우저 전용: Firebase 앱·인증·Firestore 를 한 번만 만든다.
// 설정값은 .env.local 의 NEXT_PUBLIC_FIREBASE_* — 원래 브라우저에 실리는 공개 값이라 비밀이 아니고,
// 데이터 보호는 Firestore 보안 규칙(firestore.rules)이 맡는다.
// (NEXT_PUBLIC_ 값은 빌드할 때 그대로 박히므로 process.env.이름 을 그대로 써야 한다)

import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";

const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

// Firestore 컬렉션 (문서 id = 로그인 계정 uid). 읽기·쓰기 권한은 firestore.rules
export const PORTFOLIOS = "portfolios"; // { ledger, granted(관리자가 더 준 투자금), updatedAt, updatedBy }
export const USERS = "users"; // { name, provider, email, avatar, createdAt, lastSeenAt } — 관리자 화면의 회원 목록

// 설정이 비어 있으면 로그인 화면에 설정 안내를 띄우고, 둘러보기만 가능하다
export const firebaseConfigured = Boolean(
  config.apiKey && config.authDomain && config.projectId && config.appId
);

function app(): FirebaseApp {
  return getApps().length ? getApp() : initializeApp(config);
}

export function firebaseAuth(): Auth {
  return getAuth(app());
}

export function firestore(): Firestore {
  return getFirestore(app());
}
