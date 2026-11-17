// 내 계좌 자랑 그림 값 다듬기 테스트 — `npm test`
import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanBrag } from "./brag-card.ts";

test("자랑 그림 값: 형식이 틀리면 null, 숫자는 범위 안으로, 포스터는 KOPIS·TMDB 만, 작품은 3편까지", () => {
  assert.equal(cleanBrag(null), null);
  assert.equal(cleanBrag({ ret: "12" }), null);
  const c = cleanBrag({
    name: "이름이아주아주아주아주긴회원",
    ret: 12.345,
    profit: 1234567.8,
    works: [
      { title: "가", ret: 5.55, poster: "https://image.tmdb.org/t/p/w185/a.jpg" },
      { title: "나", ret: -3, poster: "https://evil.example/x.png" },
      { title: "", ret: 1 },
      { title: "다", ret: 1e9 },
      { title: "라", ret: 0 },
    ],
    cards: -4,
    best: "gold",
    wreaths: 2,
  })!;
  assert.equal(c.name, "이름이아주아주아주아주긴");
  assert.equal(c.ret, 12.3);
  assert.equal(c.profit, 1234568);
  assert.deepEqual(c.works.map((w) => w.title), ["가", "나", "다"]);
  assert.equal(c.works[0].poster, "https://image.tmdb.org/t/p/w185/a.jpg");
  assert.equal(c.works[1].poster, undefined);
  assert.equal(c.works[2].ret, 100_000);
  assert.equal(c.cards, 0);
  assert.equal(c.best, "gold");
  assert.equal(cleanBrag({ ret: 0, best: "diamond" })!.best, undefined);
});
