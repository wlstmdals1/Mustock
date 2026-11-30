// 티켓 그림 · 회전문 도장판 값 테스트 — `npm test`
import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanStampCard, cleanTicketCard, unsafeShareText, friendLinkMeta, readRecordParams, shareRecordPath, stampBoard, toStampCard, toTicketCard, STAMP_MAX } from "./diary-share.ts";
import { castCombos, perWork, type DiaryEntry } from "./diary-stats.ts";

let n = 0;
const entry = (cast: string[], date = "2026-11-01", more: Partial<DiaryEntry> = {}): DiaryEntry => ({
  id: String(++n),
  code: "PF1",
  title: "레베카",
  category: "뮤지컬",
  date,
  cast,
  at: n,
  ...more,
});

test("도장판: 출연진 순서대로 본 횟수, 띄어쓰기 달라도 같은 배우, 출연진 밖 배우는 뒤에", () => {
  const board = stampBoard(["옥주현", "신영숙", "민 영기", "이지혜"], [entry(["옥주현", "민영기"]), entry(["옥주현", "직접적음"]), entry(["신영숙"])]);
  assert.deepEqual(board, [
    { name: "옥주현", count: 2 },
    { name: "신영숙", count: 1 },
    { name: "민 영기", count: 1 },
    { name: "이지혜", count: 0 },
    { name: "직접적음", count: 1 },
  ]);
});

test("도장판: 출연진을 모르면 본 배우만 많이 본 순", () => {
  assert.deepEqual(stampBoard([], [entry(["가", "나"]), entry(["나"])]), [
    { name: "나", count: 2 },
    { name: "가", count: 1 },
  ]);
});

test("도장판 그림: 칸이 모자라면 본 배우를 빼지 않고 못 본 배우를 줄인다", () => {
  const full = Array.from({ length: 40 }, (_, i) => `배우${i}`);
  const entries = [entry(["배우39", "배우38"], "2026-03-01"), entry(["배우39", "배우38"], "2026-05-01")];
  const w = perWork(entries)[0];
  const c = toStampCard(w, full, castCombos(w.entries));
  assert.equal(c.stamps.length, STAMP_MAX);
  assert.ok(c.stamps.some((s) => s.name === "배우39" && s.count === 2));
  assert.equal(c.total, 40);
  assert.equal(c.seen, 2);
  assert.equal(c.more, 15);
  assert.deepEqual(c.combo, { names: ["배우38", "배우39"], count: 2 });
  assert.deepEqual(cleanStampCard(JSON.parse(JSON.stringify(c))), c);
});

test("도장판 그림 다듬기: 빈 칸·틀린 분야는 거절, 외부 포스터는 버린다", () => {
  const ok = { title: "레베카", category: "뮤지컬", count: 2, stamps: [{ name: "옥주현", count: 2 }], poster: "https://evil.example/a.jpg" };
  assert.equal(cleanStampCard({ ...ok, stamps: [] }), null);
  assert.equal(cleanStampCard({ ...ok, category: "오페라" }), null);
  assert.equal(cleanStampCard(ok)?.poster, undefined);
});

test("티켓: 좌석·메모는 켰을 때만, 그대로 다듬어도 같다", () => {
  const e = entry(["옥주현"], "2026-11-30", { seat: "1층 VIP석 3열", memo: "최고", rating: 9, tags: ["눈물"], time: "19:30", poster: "https://kopis.or.kr/upload/a.gif" });
  const off = toTicketCard(e, 3, undefined, { seat: false, memo: false });
  assert.equal(off.seat, undefined);
  assert.equal(off.memo, undefined);
  const on = toTicketCard(e, 3, "100번째 관람", { name: "관객", seat: true, memo: true });
  assert.equal(on.seat, "1층 VIP석 3열");
  assert.deepEqual(cleanTicketCard(JSON.parse(JSON.stringify(on))), on);
});

test("티켓 다듬기: 날짜·회차가 틀리면 거절, 모르는 감정 태그는 뺀다", () => {
  const ok = { title: "레베카", category: "뮤지컬", date: "2026-11-30", round: 1, tags: ["눈물", "<b>"] };
  assert.deepEqual(cleanTicketCard(ok)?.tags, ["눈물"]);
  assert.equal(cleanTicketCard({ ...ok, date: "11/30" }), null);
  assert.equal(cleanTicketCard({ ...ok, round: 0 }), null);
});

test("친구 링크: 만든 주소를 다시 읽으면 작품·날짜·시각·공연장·캐스트, 좌석·메모는 없다", () => {
  const e = entry(["옥주현", "민영기"], "2026-11-30", { time: "19:30", venue: "샤롯데씨어터", seat: "VIP석 1열", memo: "비밀" });
  const path = shareRecordPath(e);
  assert.ok(!path.includes("VIP") && !path.includes(encodeURIComponent("비밀")));
  assert.deepEqual(readRecordParams(new URL(path, "https://x.kr").searchParams), {
    q: "레베카",
    kind: "show",
    category: "뮤지컬",
    code: "PF1",
    shared: { date: "2026-11-30", time: "19:30", venue: "샤롯데씨어터", cast: ["옥주현", "민영기"] },
  });
});

test("주소 읽기: 뮤즈증권 '일지에 기록'(with 없음)은 예전 그대로, 틀린 날짜면 친구 값은 버린다", () => {
  assert.deepEqual(readRecordParams(new URLSearchParams("record=듄&kind=movie&category=영화&code=bad code")), { q: "듄", kind: "movie", category: "영화" });
  assert.equal(readRecordParams(new URLSearchParams("record=레베카&with=1&date=11/30"))?.shared, undefined);
  assert.equal(readRecordParams(new URLSearchParams("kind=show")), null);
});

test("친구 링크 미리보기: 날짜·시각·공연장·캐스트(3명 넘으면 '외'), 친구 링크가 아니면 null", () => {
  const s = readRecordParams(new URL(shareRecordPath(entry(["가", "나", "다", "라"], "2026-03-05", { time: "19:30", venue: "샤롯데씨어터" })), "https://x.kr").searchParams)!;
  assert.deepEqual(friendLinkMeta(s), {
    title: "같이 본 레베카 기록이 왔어요 | 뮤즈다이어리",
    description: "3월 5일 19:30 · 샤롯데씨어터 · 가·나·다 외. 열면 이 공연이 채워진 기록 창이 열려요. 내 좌석과 별점만 더해 내 관람 일지에 남겨요.",
  });
  assert.equal(friendLinkMeta({ q: "레베카", kind: "show" }), null);
});

test("친구 링크: 제목·공연장·캐스트에 링크 꼴이나 금지어가 있으면 친구 값은 버린다 (미리보기·안내에 안 실림)", () => {
  const base = "with=1&date=2026-11-29";
  for (const bad of ["record=무료쿠폰 bit.ly/abc", "record=레베카&venue=www.evil.kr", "record=레베카&venue=카톡 open.kakao.com", "record=레베카&cast=시발", "record=이벤트 https://x"]) {
    const s = readRecordParams(new URLSearchParams(`${bad}&${base}`));
    assert.equal(s?.shared, undefined, bad);
  }
  // 평범한 이름(점이 들어간 배우 이름·공연장 포함)은 그대로
  assert.ok(readRecordParams(new URLSearchParams(`record=레베카&venue=예스24 스테이지 1관&cast=J.Y.Park&${base}`))?.shared);
});

test("공유 그림 글자 검사: 금지어·링크가 있으면 막고, 포스터 주소는 괜찮다", () => {
  const ok = { title: "레베카", cast: ["옥주현"], memo: "2막 넘버에서 울었다", poster: "https://kopis.or.kr/upload/a.gif", posters: ["https://image.tmdb.org/t/p/w342/x.jpg"] };
  assert.equal(unsafeShareText(ok), false);
  assert.equal(unsafeShareText({ ...ok, memo: "시 발 진짜" }), true); // 띄어 써도
  assert.equal(unsafeShareText({ ...ok, cast: ["옥주현", "병신"] }), true); // 배열 안
  assert.equal(unsafeShareText({ ...ok, name: "광고 www.spam.kr" }), true); // 링크
  assert.equal(unsafeShareText({ ...ok, topWork: { title: "지랄 공연" } }), true); // 안쪽 객체 (결산)
});
