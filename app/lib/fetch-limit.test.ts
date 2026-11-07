// 공공 API 요청 테스트 (동시 요청 한도 · 오류 응답 판별) — `npm test`
// KOPIS 는 같은 키로 3건 이상이 동시에 오면 400 으로 거절하므로, 요청이 몰려도 동시에 2건을 넘으면 안 된다
import { test } from "node:test";
import assert from "node:assert/strict";
import { isApiError, isCooling, isDailyLimit, isPaused, pauseUntilMidnight, politeFetch } from "./fetch-limit.ts";

test("접속이 계속 끊긴 곳은 잠깐 다시 부르지 않는다", async () => {
  let calls = 0;
  const real = globalThis.fetch;
  globalThis.fetch = (async () => {
    calls++;
    throw new TypeError("fetch failed");
  }) as typeof fetch;
  try {
    const got = await Promise.all(["a", "b", "c"].map((p) => politeFetch(`https://cooldown.test/${p}`)));
    assert.deepEqual(got, [null, null, null]);
    assert.equal(calls, 9); // 요청마다 세 번까지 시도
    assert.equal(await politeFetch("https://cooldown.test/d"), null);
    assert.equal(calls, 9); // 쉬는 동안에는 보내지 않는다
  } finally {
    globalThis.fetch = real;
  }
});

test("거절(400)이 이어져도 쉬고, 거절된 응답은 상태와 함께 돌려준다 · 하나라도 받으면 다시 센다", async () => {
  let calls = 0;
  const real = globalThis.fetch;
  globalThis.fetch = (async (u: string) => {
    calls++;
    return new Response("", { status: String(u).endsWith("/ok") ? 200 : 400 });
  }) as typeof fetch;
  const fail = (n: number) => Promise.all(Array.from({ length: n }, (_, i) => politeFetch(`https://reject.test/${i}`)));
  try {
    const [r] = await fail(2);
    assert.equal(r?.status, 400); // 연결 실패가 아니라 진짜 상태
    assert.equal((await politeFetch("https://reject.test/ok"))?.status, 200); // 받았다 → 다시 0부터
    await fail(2);
    assert.equal(isCooling("reject.test"), false); // 연달아 2건뿐
    await fail(1);
    assert.equal(isCooling("reject.test"), true);
    const before = calls;
    assert.equal(await politeFetch("https://reject.test/ok"), null);
    assert.equal(calls, before); // 쉬는 동안에는 보내지 않는다
  } finally {
    globalThis.fetch = real;
  }
});

test("요청이 계속 몰려와도 KOPIS 로는 동시에 2건까지만", async () => {
  let active = 0;
  let peak = 0;
  const real = globalThis.fetch;
  globalThis.fetch = (async () => {
    active++;
    peak = Math.max(peak, active);
    await new Promise((r) => setTimeout(r, Math.random() * 5));
    active--;
    return new Response("ok");
  }) as typeof fetch;
  try {
    // 앞 요청이 끝나는 순간에 새 요청이 들어오는 경우까지 (요청을 조금씩 시차를 두고 보낸다)
    const all = await Promise.all(
      Array.from({ length: 100 }, (_, i) => new Promise((r) => setTimeout(r, i % 20)).then(() => politeFetch(`https://kopis.or.kr/x?i=${i}`)))
    );
    assert.equal(all.filter((r) => r?.ok).length, 100);
    assert.equal(peak, 2);
  } finally {
    globalThis.fetch = real;
  }
});

test("HTTP 200 으로 오는 오류만 오류로 본다 (저장하지 않을 응답)", () => {
  // 정상: KOPIS 순위, 자료 없음(NODATA), 빈 결과, KOBIS 순위
  assert.equal(isApiError("<boxofs><boxof><rnum>1</rnum><prfnm>레베카</prfnm></boxof></boxofs>"), false);
  assert.equal(isApiError("<dbs><db><returncode>03</returncode><errmsg>NODATA_ERROR</errmsg></db></dbs>"), false);
  assert.equal(isApiError("<boxofs/>"), false);
  assert.equal(isApiError('{"boxOfficeResult":{"dailyBoxOfficeList":[]}}'), false);
  // 오류: KOPIS 키 오류, KOBIS 이용량 초과
  assert.equal(isApiError("<dbs><db><returncode>02</returncode><errmsg>SERVICE_KEY_IS_NOT_REGISTERED_ERROR</errmsg></db></dbs>"), true);
  assert.equal(isApiError('{"faultInfo":{"message":"일일 이용량을 초과하였습니다.","errorCode":"320011"}}'), true);
});

test("하루 이용량을 넘기면 그 곳만 한국 시간 자정까지 멈춘다", () => {
  assert.equal(isDailyLimit('{"faultInfo":{"message":"키의 하루 이용량을 초과하였습니다.","errorCode":"320011"}}'), true);
  assert.equal(isDailyLimit('{"faultInfo":{"message":"유효하지않은 키값입니다.","errorCode":"320010"}}'), false);
  // 2026-11-02 20:00 KST 에 초과 → 11-03 00:00 KST(= 11-02 15:00 UTC) 직전까지 멈춤
  const at = Date.parse("2026-11-02T20:00:00+09:00");
  pauseUntilMidnight("www.kobis.or.kr", at);
  assert.equal(isPaused("www.kobis.or.kr", at), true);
  assert.equal(isPaused("www.kobis.or.kr", Date.parse("2026-11-02T23:59:59+09:00")), true);
  assert.equal(isPaused("www.kobis.or.kr", Date.parse("2026-11-03T00:00:00+09:00")), false);
  assert.equal(isPaused("kopis.or.kr", at), false);
});
