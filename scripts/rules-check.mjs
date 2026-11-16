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
const inc = (p, field, n, extra = {}) => ({ update: { name: name(p), fields: extra }, updateMask: { fieldPaths: Object.keys(extra) }, updateTransforms: [{ fieldPath: field, increment: i(n) }] });
const del = (p) => ({ delete: name(p) });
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
const GOOGLE = "https://lh3.googleusercontent.com/a/ACg8ocTest=s96-c";
const P = `posts/rulecheck${stamp}`;
const T = `talks/rulecheck${stamp}`;
const U = `users/${A.uid}`;
const tickets = [];

try {
  console.log("— 게스트가 못 하는 것 (계정을 여러 개 만들어 조작하지 못하게)");
  check("체결 기록 쓰기", await commit(A, [set(`trades/rulecheck${stamp}`, { listingId: s("lv_test"), uid: s(A.uid), side: s("buy"), qty: i(100) })]), 403);
  check("공모주 청약 수량 쓰기", await commit(A, [set(`ipo/lv_test_${A.uid}`, { listingId: s("lv_test"), uid: s(A.uid), qty: i(10) }, "updatedAt")]), 403);
  check("흥행 예측 선택 쓰기", await commit(A, [set(`picks/rulecheck_${A.uid}`, { qid: s("rulecheck"), uid: s(A.uid), pick: s("시험") }, "updatedAt")]), 403);

  console.log("— 랭킹");
  const wk = { mapValue: { fields: { key: s("2026-10-26"), base: d(0) } } };
  const rank = (nm, ret, total) => commit(A, [set(`rankings/${A.uid}`, { uid: s(A.uid), name: s(nm), ret: d(ret), total: i(total), week: wk, month: wk }, "updatedAt")]);
  check("수익률 5,000%", await rank("규칙시험", 5000, 60_000_000), 403);
  check("총자산 2,000억 원", await rank("규칙시험", 10, 200_000_000_000), 403);
  check("이름 '관리자'", await rank("관리자", 1, 10_000_000), 403);
  check("이름 '뮤즈증권팬' (평범한 이름)", await rank("뮤즈증권팬", 1, 10_000_000), 200);
  check("다른 회원 막힘 여부 읽기", await fetch(`${base}/rankingBans/${B.uid}`, { headers: A.H }).then((r) => r.status), 403);

  console.log("— 피드 글");
  const post = (over = {}) => ({
    uid: s(A.uid), author: s("규칙시험"), avatar: s(GOOGLE), text: s("시험 글"), image: s(JPEG),
    tags: { arrayValue: { values: [] } },
    card: { mapValue: { fields: { listingId: s("lv_test"), qty: i(10), avg: d(12000) } } },
    likeCount: i(0), replyCount: i(0), ...over,
  });
  check("외부 주소 첨부 사진", await commit(A, [set(P, post({ image: s("https://evil.example/t.png") }))]), 403);
  check("외부 주소 프로필 사진", await commit(A, [set(P, post({ avatar: s("https://evil.example/a.png") }))]), 403);
  check("이름 '운영자'", await commit(A, [set(P, post({ author: s("뮤즈증권 운영자") }))]), 403);
  check("카드 평균가 0", await commit(A, [set(P, post({ card: { mapValue: { fields: { listingId: s("x"), qty: i(1), avg: d(0) } } } }))]), 403);
  check("정상 글 (Google 사진·JPEG·카드)", await commit(A, [set(P, post())]), 200);

  console.log("— 좋아요 (한 사람이 한 글에 한 번)");
  check("좋아요 수만 +1", await commit(B, [inc(P, "likeCount", 1)]), 403);
  check("좋아요 문서만 만들기", await commit(B, [set(`${P}/likes/${B.uid}`, {})]), 403);
  check("좋아요 (문서 + +1)", await commit(B, [set(`${P}/likes/${B.uid}`, {}), inc(P, "likeCount", 1)]), 200);
  check("같은 글 두 번째 좋아요", await commit(B, [set(`${P}/likes/${B.uid}`, {}), inc(P, "likeCount", 1)]), 403);
  check("남의 좋아요 문서로 +1", await commit(A, [set(`${P}/likes/${B.uid}`, {}), inc(P, "likeCount", 1)]), 403);
  check("좋아요 수만 -1", await commit(A, [inc(P, "likeCount", -1)]), 403);
  check("좋아요 취소 (문서 삭제 + -1)", await commit(B, [del(`${P}/likes/${B.uid}`), inc(P, "likeCount", -1)]), 200);

  console.log("— 댓글 수 (실제로 달고 지울 때만)");
  const R = `${P}/replies/r${stamp}`;
  const rid = R.split("/").pop();
  check("댓글 없이 댓글 수 +1", await commit(B, [inc(P, "replyCount", 1, { lastReply: s("fake") })]), 403);
  check("댓글 달기 (댓글 + +1)", await commit(B, [set(R, { uid: s(B.uid), author: s("규칙시험B"), text: s("댓글") }), inc(P, "replyCount", 1, { lastReply: s(rid) })]), 200);
  check("있는 댓글 id 로 또 +1", await commit(B, [inc(P, "replyCount", 1, { lastReply: s(rid) })]), 403);
  check("댓글 지우기 (삭제 + -1)", await commit(B, [del(R), inc(P, "replyCount", -1, { lastReply: s(rid) })]), 200);

  console.log("— 토론 글 좋아요");
  check("토론 글 쓰기", await commit(A, [set(T, { uid: s(A.uid), listingId: s("lv_test"), author: s("규칙시험"), holding: i(0), stance: nul, text: s("토론"), likeCount: i(0) })]), 200);
  check("토론 좋아요 (문서 + +1)", await commit(B, [set(`${T}/likes/${B.uid}`, {}), inc(T, "likeCount", 1)]), 200);
  check("토론 두 번째 좋아요", await commit(B, [set(`${T}/likes/${B.uid}`, {}), inc(T, "likeCount", 1)]), 403);
  check("토론 좋아요 취소", await commit(B, [del(`${T}/likes/${B.uid}`), inc(T, "likeCount", -1)]), 200);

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
  // 정리: 시험 글·토론·문의·랭킹, 회원 정보(본인 삭제), 계정
  for (const p of [P, T, `rankings/${A.uid}`, ...tickets.map((t) => `support/${t}`)]) await remove(A, p);
  check("내 회원 정보 지우기 (계정 삭제)", await remove(A, U), 200);
  for (const who of [A, B])
    await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:delete?key=${apiKey}`, { method: "POST", headers: RH, body: JSON.stringify({ idToken: who.token }) });
  console.log(fails ? `\n❌ ${fails}개가 예상과 달라요` : "\n✅ 모두 예상대로예요 (시험 계정·문서는 지웠어요)");
  process.exitCode = fails ? 1 : 0;
}
