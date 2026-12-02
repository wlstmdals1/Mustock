// 봇 투자자 테스트 — `npm test`
import { test } from "node:test";
import assert from "node:assert/strict";
import { BOTS, botNet, botTrades, botWreaths } from "./bots.ts";
import { LISTINGS } from "./data.ts";
import { WREATH_DAYS } from "./wreath-core.ts";

const T0 = Date.UTC(2026, 11, 2, 0, 0, 0);
// 한 시간짜리 분봉: 앞 30분은 오르고 뒤 30분은 내린다
const minutes = Array.from({ length: 60 }, (_, i) => {
  const close = 100_000 + (i < 30 ? i : 60 - i) * 100;
  return { t: T0 + i * 60_000, open: close, high: close, low: close, close, volume: 1 };
});

test("봇 거래: 같은 작품·시각이면 늘 같고, 범위 안의 분봉에서만, 분마다 많아야 한 건", () => {
  const a = botTrades("pst", minutes, T0, T0 + 3_600_000);
  assert.deepEqual(botTrades("pst", minutes, T0, T0 + 3_600_000), a);
  assert.ok(a.length > 5 && a.length < 40); // 분마다 35% 안팎
  assert.equal(new Set(a.map((t) => t.at)).size, a.length);
  assert.ok(a.every((t) => t.qty >= 1 && t.price >= 100_000 && BOTS.some((b) => b.name === t.bot)));
  assert.deepEqual(botTrades("pst", minutes, T0 + 3_600_000, T0 + 7_200_000), []);
  assert.notDeepEqual(botTrades("pht", minutes, T0, T0 + 3_600_000), a); // 작품마다 다르다
  assert.equal(botNet([{ ...a[0], side: "buy", qty: 5 }, { ...a[0], side: "sell", qty: 2 }]), 3);
});

test("큰손 봇은 한 번에 크게 (500만 원 넘게)", () => {
  const all = ["pst", "pht", "wkd", "lms", "jkh", "fks"].flatMap((id) => botTrades(id, minutes, T0, T0 + 3_600_000));
  const whale = all.filter((t) => t.bot === "큰손 봇");
  assert.ok(whale.length > 0);
  assert.ok(whale.every((t) => t.qty * t.price >= 5_000_000));
});

test("봇 화환: 최근 7일, 지금보다 늦은 시각은 없고, 순위가 높은 작품 위주", () => {
  const now = T0 + 12 * 3_600_000;
  const w = botWreaths(LISTINGS, now);
  assert.ok(w.length > 0 && w.length <= WREATH_DAYS * BOTS.length);
  assert.ok(w.every((x) => x.at <= now && x.at > now - (WREATH_DAYS + 1) * 86_400_000));
  assert.ok(w.every((x) => !x.text.includes("회차")));
  assert.deepEqual(botWreaths(LISTINGS, now), w);
});
