// 공공 API 동시 요청 한도 테스트 — `npm test`
// KOPIS 는 같은 키로 3건 이상이 동시에 오면 400 으로 거절하므로, 요청이 몰려도 동시에 2건을 넘으면 안 된다
import { test } from "node:test";
import assert from "node:assert/strict";
import { politeFetch } from "./fetch-limit.ts";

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
