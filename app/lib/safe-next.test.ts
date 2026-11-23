// 로그인 후 돌아갈 경로 테스트 — `npm test`
import { test } from "node:test";
import assert from "node:assert/strict";
import { safeNext } from "./safe-next.ts";

test("같은 사이트 경로는 그대로", () => {
  assert.equal(safeNext("/stock?tab=1#a"), "/stock?tab=1#a");
  assert.equal(safeNext("/listing/abc/talk"), "/listing/abc/talk");
});

test("다른 사이트로 가는 값은 모두 홈으로", () => {
  for (const v of [null, "", "stock", "https://evil.example", "//evil.example", "/\\evil.example", "/\t/evil.example", "/\n/evil.example", "/\r\n/evil.example", "\t//evil.example"])
    assert.equal(safeNext(v), "/", JSON.stringify(v));
});
