// Firestore 보안 규칙 확인 — `npm run test:rules`
// firestore.rules 를 Firebase 콘솔에 게시한 뒤 실행한다. 실제 프로젝트(.env.local 의 Firebase 설정)에
// 게스트 계정 2개를 만들어 REST 로 쓰기를 시도하고, 거절돼야 할 것(403)과 통과해야 할 것(200)을 확인한 뒤 모두 지운다.
// (남는 것: 고객센터 '보낸 시각' 문서 하나 — 1분 간격을 지워서 없애지 못하게 아무도 지울 수 없다)
import { readFileSync } from "node:fs";

const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split(/\r?\n/)
    .map((l) => l.match(/^([A-Z0-9_]+)=(.*)$/))
    .filter(Boolean)
    .map((m) => [m[1], m[2].replace(/^"|"$/g, "")])
);
const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY || env.NEXT_PUBLIC_FIREBASE_API_KEY;
const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
if (!apiKey || !projectId) throw new Error(".env.local 에 NEXT_PUBLIC_FIREBASE_API_KEY · NEXT_PUBLIC_FIREBASE_PROJECT_ID 가 필요해요");

const RH = { "Content-Type": "application/json", Referer: "http://localhost:3000/" };
const root = `projects/${projectId}/databases/(default)/documents`;
const base = `https://firestore.googleapis.com/v1/${root}`;
const signUp = async () => {
  const g = await (await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${apiKey}`, { method: "POST", headers: RH, body: JSON.stringify({ returnSecureToken: true }) })).json();
  return { uid: g.localId, token: g.idToken, H: { Authorization: `Bearer ${g.idToken}`, "Content-Type": "application/json" } };
};
const s = (v) => ({ stringValue: v }), i = (v) => ({ integerValue: String(v) }), d = (v) => ({ doubleValue: v }), nul = { nullValue: null };
const name = (p) => `${root}/${p}`;
const set = (p, fields, time = "createdAt") => ({ update: { name: name(p), fields }, updateTransforms: [{ fieldPath: time, setToServerValue: "REQUEST_TIME" }] });
const merge = (p, fields) => ({ update: { name: name(p), fields }, updateMask: { fieldPaths: Object.keys(fields) } });
const commit = (who, writes) => fetch(`${base}:commit`, { method: "POST", headers: who.H, body: JSON.stringify({ writes }) }).then((r) => r.status);
const remove = (who, p) => fetch(`${base}/${p}`, { method: "DELETE", headers: who.H }).then((r) => r.status);
let fails = 0;
const check = (label, got, want) => {
  if (got !== want) fails++;
  console.log(got === want ? "✅" : "❌", label, `→ ${got} (기대 ${want})`);
};

const A = await signUp();
const B = await signUp();
const stamp = Date.now();
const JPEG = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==";
const P = `posts/rulecheck${stamp}`;
const T = `talks/rulecheck${stamp}`;
const U = `users/${A.uid}`;
const tickets = [];

try {
  console.log("— 게스트가 못 하는 것 (계정을 여러 개 만들어 조작하지 못하게)");
  check("체결 기록 쓰기", await commit(A, [set(`trades/rulecheck${stamp}`, { listingId: s("lv_test"), uid: s(A.uid), side: s("buy"), qty: i(100) })]), 403);
  check("공모주 청약 수량 쓰기", await commit(A, [set(`ipo/lv_test_${A.uid}`, { listingId: s("lv_test"), uid: s(A.uid), qty: i(10) }, "updatedAt")]), 403);
  check("흥행 예측 선택 쓰기", await commit(A, [set(`picks/rulecheck_${A.uid}`, { qid: s("rulecheck"), uid: s(A.uid), pick: s("시험") }, "updatedAt")]), 403);

  console.log("— 없앤 기능은 새로 쓸 수 없다 (피드·관객 토론·수익률 랭킹, 11월 30일)");
  const wk = { mapValue: { fields: { key: s("2026-10-26"), base: d(0) } } };
  check("랭킹 기록 쓰기", await commit(A, [set(`rankings/${A.uid}`, { uid: s(A.uid), name: s("뮤즈증권팬"), ret: d(1), total: i(10_000_000), week: wk, month: wk }, "updatedAt")]), 403);
  check("피드 글 쓰기", await commit(A, [set(P, { uid: s(A.uid), author: s("규칙시험"), text: s("시험 글"), tags: { arrayValue: { values: [] } }, likeCount: i(0), replyCount: i(0) })]), 403);
  check("피드 댓글 쓰기", await commit(B, [set(`${P}/replies/r${stamp}`, { uid: s(B.uid), author: s("규칙시험B"), text: s("댓글") })]), 403);
  check("피드 좋아요", await commit(B, [set(`${P}/likes/${B.uid}`, {})]), 403);
  check("토론 글 쓰기", await commit(A, [set(T, { uid: s(A.uid), listingId: s("lv_test"), author: s("규칙시험"), holding: i(0), stance: nul, text: s("토론"), likeCount: i(0) })]), 403);
  check("토론 좋아요", await commit(B, [set(`${T}/likes/${B.uid}`, {})]), 403);

  console.log("— 회원 정보 (관리자 회원 목록이 믿고 보여 주는 값)");
  const user = (over = {}) => ({ name: s("규칙시험"), provider: s("guest"), email: nul, avatar: nul, createdAt: nul, ...over });
  check("게스트가 provider 'google'", await commit(A, [set(U, user({ provider: s("google") }), "lastSeenAt")]), 403);
  check("게스트가 가짜 메일", await commit(A, [set(U, user({ email: s("someone@gmail.com") }), "lastSeenAt")]), 403);
  check("외부 주소 avatar", await commit(A, [set(U, user({ avatar: s("https://evil.example/a.png") }), "lastSeenAt")]), 403);
  check("정상 접속 기록", await commit(A, [set(U, user(), "lastSeenAt")]), 200);
  check("직접 올린 사진 (JPEG)", await commit(A, [merge(U, { photo: s(JPEG) })]), 200);
  check("외부 주소 사진", await commit(A, [merge(U, { photo: s("https://evil.example/p.png") })]), 403);
  check("남의 회원 정보 지우기", await remove(B, U), 403);

  console.log("— 관람 일지 (본인만)");
  const D = `${U}/diary/rulecheck${stamp}`;
  const both = [{ fieldPath: "createdAt", setToServerValue: "REQUEST_TIME" }, { fieldPath: "updatedAt", setToServerValue: "REQUEST_TIME" }];
  const entry = (over = {}) => ({ code: s("PF000001"), title: s("규칙시험"), category: s("뮤지컬"), date: s("2026-11-16"), cast: { arrayValue: { values: [s("배우")] } }, ...over });
  const write = (fields) => ({ update: { name: name(D), fields }, updateTransforms: both });
  check("외부 주소 포스터", await commit(A, [write(entry({ poster: s("https://evil.example/p.jpg") }))]), 403);
  check("별점 11", await commit(A, [write(entry({ rating: i(11) }))]), 403);
  check("분야 '콘서트'", await commit(A, [write(entry({ category: s("콘서트") }))]), 403);
  check("남의 일지에 쓰기", await commit(B, [write(entry())]), 403);
  check("정상 기록 (KOPIS 포스터·별점·좌석)", await commit(A, [write(entry({ poster: s("https://kopis.or.kr/upload/p.jpg"), rating: i(8), seat: s("1층 C구역 12열") }))]), 200);
  check("남의 일지 읽기", await fetch(`${base}/${D}`, { headers: B.H }).then((r) => r.status), 403);
  check("남의 일지 지우기", await remove(B, D), 403);
  check("내 기록 지우기", await remove(A, D), 200);
  // 익명 통계: 실제 숫자를 올리는 성공 경우는 시험하지 않는다 (지울 수 없는 누적 값이라 시험할 때마다 늘어난다)
  const G = "diaryStats/global";
  const bump = (who, key) => ({ update: { name: name(G), fields: { lastEntry: s(key) } }, updateMask: { fieldPaths: ["lastEntry"] }, updateTransforms: [{ fieldPath: "entries", increment: i(1) }] });
  check("관리자 아닌 회원이 다이어리 통계 읽기", await fetch(`${base}/${G}`, { headers: A.H }).then((r) => r.status), 403);
  check("기록 없이 통계만 +1", await commit(A, [bump(A, `${A.uid}_rulecheck${stamp}`)]), 403);
  check("남의 기록 이름으로 통계 +1", await commit(A, [bump(A, `${B.uid}_rulecheck${stamp}`)]), 403);
  // '시작함' 표시: 빈 문서로 한 번 만들 수 있고, 지울 수 없다 (지웠다 다시 만들어 회원 수를 올리지 못하게)
  const META = `${U}/diaryMeta/started`;
  check("시작함 표시에 내용 넣기", await commit(A, [{ update: { name: name(META), fields: { at: s("x") } } }]), 403);
  check("시작함 표시 만들기 (빈 문서)", await commit(A, [{ update: { name: name(META), fields: {} } }]), 200);
  check("시작함 표시 지우기", await remove(A, META), 403);
  // 한 달 다이어리 스티커: 본인만, 스티커 목록만, 80개까지
  const NB = `${U}/diaryNotebooks/2026-11`;
  const sticker = { mapValue: { fields: { k: s("star"), p: s("cal"), x: i(10), y: i(20), r: i(5) } } };
  const stickers = (n) => ({ arrayValue: { values: Array.from({ length: n }, () => sticker) } });
  check("남의 다이어리에 스티커", await commit(B, [set(NB, { stickers: stickers(1) }, "updatedAt")]), 403);
  check("다이어리에 다른 칸", await commit(A, [set(NB, { stickers: stickers(1), memo: s("x") }, "updatedAt")]), 403);
  check("스티커 81개", await commit(A, [set(NB, { stickers: stickers(81) }, "updatedAt")]), 403);
  check("문서 id 가 달이 아님", await commit(A, [set(`${U}/diaryNotebooks/x`, { stickers: stickers(1) }, "updatedAt")]), 403);
  check("정상 스티커 붙이기", await commit(A, [set(NB, { stickers: stickers(2) }, "updatedAt")]), 200);
  check("다이어리 제목 21자", await commit(A, [set(NB, { title: s("가".repeat(21)) }, "updatedAt")]), 403);
  check("다이어리 제목 모양 'neon'", await commit(A, [set(NB, { title: s("나의 다이어리"), titleStyle: s("neon") }, "updatedAt")]), 403);
  check("다이어리 제목 색 아무거나", await commit(A, [set(NB, { title: s("나의 다이어리"), titleColor: s("#ff0000") }, "updatedAt")]), 403);
  check("책 색 아무거나", await commit(A, [set(NB, { bookColor: s("#000000") }, "updatedAt")]), 403);
  check("정상 책 색 (하늘)", await commit(A, [set(NB, { bookColor: s("#7fa7c9") }, "updatedAt")]), 200);
  check("정상 제목 꾸미기 (스티커와 같이)", await commit(A, [set(NB, { stickers: stickers(1), title: s("나의 회전문"), titleStyle: s("tape"), titleColor: s("#d4949a") }, "updatedAt")]), 200);
  // 내가 만든 다이어리
  const BK = `${U}/diaryBooks/rulecheck${stamp}`;
  const bothTimes = [{ fieldPath: "createdAt", setToServerValue: "REQUEST_TIME" }, { fieldPath: "updatedAt", setToServerValue: "REQUEST_TIME" }];
  const book = (fields) => ({ update: { name: name(BK), fields }, updateTransforms: bothTimes });
  check("이름 없는 다이어리", await commit(A, [book({ mode: s("rule"), category: s("뮤지컬") })]), 403);
  check("채우는 방법 'spy'", await commit(A, [book({ title: s("회전문"), mode: s("spy") })]), 403);
  check("남의 계정에 다이어리", await commit(B, [book({ title: s("회전문"), mode: s("rule"), category: s("뮤지컬") })]), 403);
  check("정상 다이어리 만들기 (조건)", await commit(A, [book({ title: s("레미 회전문"), mode: s("rule"), work: s("뮤지컬|레미제라블"), bookColor: s("#7fa7c9") })]), 200);
  check("남의 다이어리 읽기 (만든 것)", await fetch(`${base}/${BK}`, { headers: B.H }).then((r) => r.status), 403);
  check("내 다이어리 지우기 (만든 것)", await remove(A, BK), 200);
  check("남의 다이어리 읽기", await fetch(`${base}/${NB}`, { headers: B.H }).then((r) => r.status), 403);
  check("내 다이어리 스티커 지우기", await remove(A, NB), 200);

  console.log("— 고객센터 (1분에 한 번)");
  const ticket = (title) => {
    const id = `rulecheck${stamp}${tickets.length}`;
    tickets.push(id);
    return set(`support/${id}`, { uid: s(A.uid), author: s("규칙시험"), kind: s("question"), title: s(title), body: s("시험"), status: s("open") });
  };
  const sentAt = () => set(`supportLimits/${A.uid}`, {}, "last");
  check("보낸 시각 없이 글만", await commit(A, [ticket("시각 없이")]), 403);
  check("첫 글 (글 + 보낸 시각)", await commit(A, [sentAt(), ticket("첫 글")]), 200);
  check("바로 두 번째 글", await commit(A, [sentAt(), ticket("두 번째")]), 403);
  check("보낸 시각 지우기 (간격 없애기)", await remove(A, `supportLimits/${A.uid}`), 403);
} finally {
  // 정리: 시험 문의, 회원 정보(본인 삭제), 계정 (피드·토론·랭킹은 이제 만들어지지 않는다)
  for (const p of tickets.map((t) => `support/${t}`)) await remove(A, p);
  check("내 회원 정보 지우기 (계정 삭제)", await remove(A, U), 200);
  for (const who of [A, B])
    await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:delete?key=${apiKey}`, { method: "POST", headers: RH, body: JSON.stringify({ idToken: who.token }) });
  console.log(fails ? `\n❌ ${fails}개가 예상과 달라요` : "\n✅ 모두 예상대로예요 (시험 계정·문서는 지웠어요)");
  process.exitCode = fails ? 1 : 0;
}
