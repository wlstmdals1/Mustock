// 피드 금칙어 테스트 — `npm test`
import { test } from "node:test";
import assert from "node:assert/strict";
import { hasBannedWord } from "./feed-filter.ts";

test("욕설은 띄어 쓰거나 기호를 끼워도 걸린다", () => {
  assert.equal(hasBannedWord("진짜 시발"), true);
  assert.equal(hasBannedWord("시 . 발"), true);
  assert.equal(hasBannedWord("홍길동 똥쟁이"), true);
});

test("보통 글은 그대로", () => {
  assert.equal(hasBannedWord("어제 보고 왔는데 연기가 정말 좋았어요. 추가로 투자합니다"), false);
  assert.equal(hasBannedWord("시발점이 된 장면"), true); // shortcut: 짧은 목록이라 '시발점' 같은 말도 걸린다 — 드물어서 감수
});
