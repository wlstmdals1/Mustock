// 관람 기록 가져오기 테스트 — `npm test` (한 줄 꼴, 표 꼴, 내보낸 CSV 되읽기, 건너뛰는 줄)
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseDelimited, parseDiaryImport } from "./diary-import.ts";
import { diaryCsv } from "./diary-export.ts";
import type { DiaryEntry } from "./diary-stats.ts";

const opts = { today: "2026-11-30", fallback: "뮤지컬" as const, existing: [] };

test("한 줄에 한 편: 여러 날짜 꼴·분야·시각·메모", () => {
  const { rows, skipped } = parseDiaryImport(
    [
      "2024.05.03 뮤지컬 레베카",
      "2024-06-12 19:30 연극 햄릿",
      "24.7.1 [영화] 파묘 | 친구랑",
      "2023년 12월 25일 지킬앤하이드",
      "20220101 (연극) 라스트 세션",
      "레베카 2025/1/2",
    ].join("\n"),
    opts,
  );
  assert.deepEqual(skipped, []);
  assert.deepEqual(
    rows.map((r) => [r.date, r.time, r.category, r.title, r.memo]),
    [
      ["2024-05-03", undefined, "뮤지컬", "레베카", undefined],
      ["2024-06-12", "19:30", "연극", "햄릿", undefined],
      ["2024-07-01", undefined, "영화", "파묘", "친구랑"],
      ["2023-12-25", undefined, "뮤지컬", "지킬앤하이드", undefined],
      ["2022-01-01", undefined, "연극", "라스트 세션", undefined],
      ["2025-01-02", undefined, "뮤지컬", "레베카", undefined],
    ],
  );
});

test("붙여 쓴 분야 낱말은 제목으로 둔다", () => {
  const { rows } = parseDiaryImport("2024.3.1 연극이 끝난 후", {
    ...opts,
    fallback: "연극",
  });
  assert.equal(rows[0].title, "연극이 끝난 후");
});

test("건너뛰는 줄: 날짜 없음·없는 날·앞으로의 날·이미 있는 기록·같은 붙여 넣기 안 중복·한도", () => {
  const existing = [
    {
      category: "뮤지컬" as const,
      date: "2024-05-03",
      title: "레 베카",
      time: undefined,
    },
  ];
  const { rows, skipped } = parseDiaryImport(
    [
      "레베카",
      "2024.02.30 햄릿",
      "2027.01.01 위키드",
      "2024.05.03 레베카",
      "2024.06.01 영웅",
      "2024.06.01 영웅",
      "2024.06.02 엘리자벳",
      "",
      "2024.06.03 시카고",
    ].join("\n"),
    { ...opts, existing, max: 2 },
  );
  assert.deepEqual(
    rows.map((r) => r.title),
    ["영웅", "엘리자벳"],
  );
  assert.deepEqual(skipped, [
    { line: 1, reason: "날짜를 읽지 못했어요" },
    { line: 2, reason: "날짜를 읽지 못했어요" },
    { line: 3, reason: "아직 오지 않은 날짜 (예매는 기록 창에서)" },
    { line: 4, reason: "이미 있는 기록" },
    { line: 6, reason: "이미 있는 기록" },
    { line: 9, reason: "한 번에 2건까지" },
  ]);
});

test("엑셀에서 복사한 표 (탭, 칸 순서·이름이 달라도)", () => {
  const text = "작품명\t관람일\t장르\t별점\t가격\t배우\n레베카\t2024. 5. 3.\t뮤지컬\t4.5\t150,000원\t옥주현, 민영기\n파묘\t2024-02-22\t영화\t★★★½\t\t\n";
  const { rows, skipped } = parseDiaryImport(text, opts);
  assert.deepEqual(skipped, []);
  assert.deepEqual(rows[0], {
    code: "",
    title: "레베카",
    category: "뮤지컬",
    date: "2024-05-03",
    time: undefined,
    venue: undefined,
    seat: undefined,
    cast: ["옥주현", "민영기"],
    price: 150000,
    rating: 9,
    memo: undefined,
  });
  assert.equal(rows[1].category, "영화");
  assert.equal(rows[1].rating, 7);
  assert.equal(rows[1].price, undefined);
});

test("뮤즈다이어리에서 내보낸 CSV 를 다시 읽으면 같은 기록", () => {
  const e: DiaryEntry = {
    id: "a",
    code: "PF1",
    title: "-최고의 날",
    category: "연극",
    date: "2025-03-01",
    time: "14:00",
    venue: "대학로, 1관",
    seat: "A열 3번",
    cast: ["배우1", "배우2"],
    price: 50000,
    rating: 7,
    memo: '첫 줄\n"둘째" 줄',
    at: 1,
  };
  const { rows, skipped } = parseDiaryImport(diaryCsv([e]), opts);
  assert.deepEqual(skipped, []);
  const want: Partial<DiaryEntry> = { ...e, code: "" };
  delete want.id;
  delete want.at;
  assert.deepEqual(rows, [want]);
});

test("따옴표 안 줄바꿈이 있어도 줄 번호는 시작한 줄", () => {
  const recs = parseDelimited('a,"b\nc"\nd,e', ",");
  assert.deepEqual(recs, [
    { cells: ["a", "b\nc"], line: 1 },
    { cells: ["d", "e"], line: 3 },
  ]);
});

test("시각이 한쪽에만 있어도 같은 날·같은 작품이면 이미 있는 기록 (낮·밤 공연은 따로)", () => {
  const existing = [{ category: "뮤지컬" as const, date: "2026-11-28", title: "레베카", time: "19:30" }];
  const { rows, skipped } = parseDiaryImport(
    ["2026.11.28 레베카", "2026.11.28 14:00 레베카", "2026.11.28 19:30 레베카", "2026.11.20 엘리자벳", "2026.11.20 19:30 엘리자벳"].join("\n"),
    { ...opts, existing }
  );
  assert.deepEqual(
    rows.map((r) => [r.date, r.time, r.title]),
    [
      ["2026-11-28", "14:00", "레베카"],
      ["2026-11-20", undefined, "엘리자벳"],
    ]
  );
  assert.deepEqual(skipped, [
    { line: 1, reason: "이미 있는 기록" },
    { line: 3, reason: "이미 있는 기록" },
    { line: 5, reason: "이미 있는 기록" },
  ]);
});
