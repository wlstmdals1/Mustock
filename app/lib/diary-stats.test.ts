// 관람 일지 계산 테스트 — `npm test` (n회차, 한 해 요약, 달력 칸)
import { test } from "node:test";
import assert from "node:assert/strict";
import { castCombos, daysUntil, defaultEntryDate, diaryColor, entrySuggestions, findPoster, sortPlans, monthCells, perWork, recapYear, sortRecent, stars, summarize, unseenCast, watchRounds, yearRecap, type DiaryEntry } from "./diary-stats.ts";

let n = 0;
const entry = (p: Partial<DiaryEntry> & Pick<DiaryEntry, "title" | "date">): DiaryEntry => ({
  id: `e${++n}`,
  code: "PF1",
  category: "뮤지컬",
  cast: [],
  at: n,
  ...p,
});

test("같은 작품은 본 날짜 순서로 회차를 매긴다 (기록한 순서와 상관없이)", () => {
  const late = entry({ title: "레베카", date: "2026-11-10" });
  const early = entry({ title: "레베카", date: "2026-10-01" });
  const other = entry({ title: "웃는 남자", date: "2026-10-05" });
  const r = watchRounds([late, early, other]);
  assert.equal(r.get(early.id), 1);
  assert.equal(r.get(late.id), 2);
  assert.equal(r.get(other.id), 1);
});

test("같은 날 두 번 보면 회차 시각 순서로", () => {
  const night = entry({ title: "레베카", date: "2026-11-01", time: "19:30" });
  const day = entry({ title: "레베카", date: "2026-11-01", time: "14:00" });
  const r = watchRounds([night, day]);
  assert.equal(r.get(day.id), 1);
  assert.equal(r.get(night.id), 2);
});

test("띄어쓰기만 다른 제목은 같은 작품, 분야가 다르면 다른 작품", () => {
  const a = entry({ title: "오페라의 유령", date: "2026-01-01" });
  const b = entry({ title: "오페라의유령", date: "2026-02-01", code: "PF2" });
  const movie = entry({ title: "오페라의 유령", date: "2026-03-01", category: "영화" });
  const r = watchRounds([a, b, movie]);
  assert.equal(r.get(b.id), 2);
  assert.equal(r.get(movie.id), 1);
});

test("최근 순 정렬", () => {
  const a = entry({ title: "A", date: "2026-01-01" });
  const b = entry({ title: "B", date: "2026-03-01" });
  assert.deepEqual(sortRecent([a, b]).map((e) => e.title), ["B", "A"]);
});

test("한 해 요약: 분야별 횟수·티켓값·가장 많이 본 작품", () => {
  const list = [
    entry({ title: "레베카", date: "2026-02-01", price: 150000 }),
    entry({ title: "레베카", date: "2026-05-01", price: 140000 }),
    entry({ title: "햄릿", date: "2026-06-01", category: "연극" }),
    entry({ title: "파묘", date: "2026-07-01", category: "영화", price: 15000 }),
    entry({ title: "레베카", date: "2025-12-31", price: 999999 }),
  ];
  const s = summarize(list, "2026");
  assert.equal(s.count, 4);
  assert.deepEqual(s.byCategory, { 뮤지컬: 2, 연극: 1, 영화: 1 });
  assert.equal(s.spent, 305000);
  assert.equal(s.works, 3);
  assert.deepEqual(s.topWork, { title: "레베카", count: 2 });
});

test("한 번씩만 봤으면 가장 많이 본 작품이 없다", () => {
  assert.equal(summarize([entry({ title: "A", date: "2026-01-01" })], "2026").topWork, undefined);
});

test("달력: 2026년 11월은 일요일에 시작해 30일, 5주", () => {
  const cells = monthCells(2026, 11);
  assert.equal(cells.length, 35);
  assert.equal(cells[0], "2026-11-01");
  assert.equal(cells[29], "2026-11-30");
  assert.equal(cells[30], null);
});

test("달력: 2026년 8월은 토요일에 시작해 6주", () => {
  const cells = monthCells(2026, 8);
  assert.equal(cells.length, 42);
  assert.equal(cells[5], null);
  assert.equal(cells[6], "2026-08-01");
});

test("별점 10단계 → 반 개 단위", () => {
  assert.deepEqual(stars(7), { full: 3, half: true, label: "별점 3.5점" });
  assert.deepEqual(stars(10), { full: 5, half: false, label: "별점 5점" });
});

test("작품별: 많이 본 작품부터, 배우는 본 횟수 순", () => {
  const list = [
    entry({ title: "파묘", date: "2026-11-01", category: "영화" }),
    entry({ title: "레베카", date: "2026-01-01", cast: ["옥주현", "민영기"] }),
    entry({ title: "레베카", date: "2026-03-01", cast: ["옥주현", "신영숙"], poster: "https://kopis.or.kr/a.jpg" }),
  ];
  const [top, next] = perWork(list);
  assert.equal(top.title, "레베카");
  assert.equal(top.count, 2);
  assert.equal(top.first, "2026-01-01");
  assert.equal(top.last, "2026-03-01");
  assert.equal(top.poster, "https://kopis.or.kr/a.jpg");
  assert.deepEqual(top.cast[0], { name: "옥주현", count: 2 });
  assert.equal(next.title, "파묘");
});

test("연말 결산: 많이 본 작품·많이 만난 배우·자주 간 곳·바빴던 달", () => {
  const list = [
    entry({ title: "레베카", date: "2026-03-01", cast: ["옥주현", "민영기"], venue: "블루스퀘어", price: 150000, rating: 9, poster: "https://kopis.or.kr/r.jpg" }),
    entry({ title: "레베카", date: "2026-03-20", cast: ["옥주현"], venue: "블루스퀘어", price: 140000 }),
    entry({ title: "웃는 남자", date: "2026-07-01", cast: ["옥주현", "옥주현"], venue: "예술의전당", rating: 10 }),
    entry({ title: "파묘", date: "2026-11-01", category: "영화", poster: "https://image.tmdb.org/t/p/w185/p.jpg" }),
    entry({ title: "작년 작품", date: "2025-12-31", cast: ["다른 배우"] }),
  ];
  const r = yearRecap(list, 2026);
  assert.equal(r.count, 4);
  assert.equal(r.works, 3);
  assert.equal(r.repeatWorks, 1);
  assert.deepEqual(r.topWork, { title: "레베카", category: "뮤지컬", poster: "https://kopis.or.kr/r.jpg", count: 2 });
  // 한 기록에 같은 배우가 두 번 적혀도 한 번으로. 본 작품은 최근 순
  assert.deepEqual(r.topActor, { name: "옥주현", count: 3, works: ["웃는 남자", "레베카"] });
  assert.equal(r.actors, 2);
  assert.deepEqual(r.topVenue, { name: "블루스퀘어", count: 2 });
  assert.deepEqual(r.busiestMonth, { month: 3, count: 2 });
  assert.equal(r.months[2], 2);
  assert.equal(r.spent, 290000);
  assert.equal(r.priced, 2);
  assert.equal(r.bestRated?.title, "웃는 남자");
  assert.equal(r.first?.title, "레베카");
  assert.equal(r.last?.title, "파묘");
  assert.deepEqual(r.posters, ["https://kopis.or.kr/r.jpg", "https://image.tmdb.org/t/p/w185/p.jpg"]);
});

test("연말 결산: 기록이 없는 해", () => {
  const r = yearRecap([entry({ title: "A", date: "2025-05-05" })], 2026);
  assert.equal(r.count, 0);
  assert.equal(r.topWork, undefined);
  assert.equal(r.busiestMonth, undefined);
  assert.equal(r.first, undefined);
});

test("결산할 해: 1~2월에는 지난해 기록이 있으면 지난해", () => {
  const list = [entry({ title: "A", date: "2025-12-01" })];
  assert.equal(recapYear(list, "2026-01-15"), 2025);
  assert.equal(recapYear(list, "2026-03-01"), 2026);
  assert.equal(recapYear([], "2026-01-15"), 2026);
});

test("캐스트 조합: 같은 배우들끼리 묶고(순서 무관) 많이 본 조합부터, 배우 없는 기록은 빼고", () => {
  const list = [
    entry({ title: "레베카", date: "2026-01-01", cast: ["옥주현", "민영기"] }),
    entry({ title: "레베카", date: "2026-02-01", cast: ["민영기", "옥주현"] }),
    entry({ title: "레베카", date: "2026-03-01", cast: ["신영숙", "민영기"] }),
    entry({ title: "레베카", date: "2026-04-01", cast: [] }),
  ];
  assert.deepEqual(castCombos(list), [
    { names: ["민영기", "옥주현"], count: 2, last: "2026-02-01" },
    { names: ["민영기", "신영숙"], count: 1, last: "2026-03-01" },
  ]);
});

test("아직 못 본 캐스트: 출연진 순서대로, 띄어쓰기 차이는 같은 배우", () => {
  const list = [entry({ title: "레베카", date: "2026-01-01", cast: ["옥주현", "민 영기"] })];
  assert.deepEqual(unseenCast(["옥주현", "신영숙", "민영기", "에녹", "신영숙"], list), ["신영숙", "에녹"]);
});

test("새 기록 기본 날짜: 한국 시간 새벽 3시 전이면 어제 (달·해가 바뀌어도)", () => {
  const kst = (iso: string) => Date.parse(iso) - 9 * 3_600_000; // 한국 시각 → UTC 밀리초
  assert.equal(defaultEntryDate("2026-11-24", kst("2026-11-24T02:30:00Z")), "2026-11-23");
  assert.equal(defaultEntryDate("2026-11-24", kst("2026-11-24T03:00:00Z")), "2026-11-24");
  assert.equal(defaultEntryDate("2027-01-01", kst("2027-01-01T00:10:00Z")), "2026-12-31");
});

test("내 색: 예전 색은 가장 가까운 새 색으로, 모르는 값은 버린다", () => {
  assert.equal(diaryColor("#2563eb"), "#8fb39a");
  assert.equal(diaryColor("#e0b75a"), "#e0b75a");
  assert.equal(diaryColor("#123456"), undefined);
  assert.equal(diaryColor(undefined), undefined);
});

test("자동완성: 같은 작품 배우·같은 공연장 좌석이 먼저, 그다음 많이 쓴 순", () => {
  const list = [
    entry({ title: "레베카", date: "2026-10-01", venue: "블루스퀘어", seat: "R석 1층 3열", cast: ["옥주현", "이지혜"] }),
    entry({ title: "레베카", date: "2026-10-08", venue: "블루스퀘어", seat: "1층 7열", cast: ["옥주현"] }),
    entry({ title: "웃는 남자", date: "2026-10-05", venue: "세종문화회관", seat: "2층 1열", cast: ["박효신", "박효신 "] }),
    entry({ title: "웃는 남자", date: "2026-10-06", venue: "세종문화회관", cast: ["박효신"] }),
  ];
  const s = entrySuggestions(list, { title: "레 베카", category: "뮤지컬", venue: "블루스퀘어" });
  assert.deepEqual(s.cast, ["옥주현", "이지혜", "박효신"]);
  assert.deepEqual(s.venues, ["블루스퀘어", "세종문화회관"]);
  assert.deepEqual(s.seats.slice(0, 2).sort(), ["1층 7열", "R석 1층 3열"]);
  assert.equal(s.sameWork, true);
  // 처음 보는 작품: 많이 본 배우부터
  const fresh = entrySuggestions(list, { title: "", category: "뮤지컬" });
  assert.equal(fresh.cast[0], "박효신");
  assert.equal(fresh.sameWork, false);
});

test("예매한 공연: 남은 날·순서 (지난 예매 먼저, 그다음 가까운 날)", () => {
  assert.equal(daysUntil("2026-12-01", "2026-11-24"), 7);
  assert.equal(daysUntil("2026-11-24", "2026-11-24"), 0);
  assert.equal(daysUntil("2027-01-02", "2026-12-31"), 2);
  const plan = (id: string, date: string, time?: string) => ({ id, code: "", title: id, category: "뮤지컬" as const, date, time, cast: [], at: 0 });
  const order = sortPlans([plan("다음달", "2026-12-20"), plan("어제", "2026-11-23"), plan("오늘밤", "2026-11-24", "19:30"), plan("오늘낮", "2026-11-24", "14:00")], "2026-11-24").map((p) => p.id);
  assert.deepEqual(order, ["어제", "오늘낮", "오늘밤", "다음달"]);
});

test("포스터 찾기: 같은 작품 지난 기록(최근 것) 먼저, 없으면 뮤즈증권 목록, 분야가 다르면 남", () => {
  const past = [
    entry({ title: "레베카", date: "2026-10-01", poster: "https://kopis.or.kr/old.gif" }),
    entry({ title: "레 베카", date: "2026-11-01", poster: "https://kopis.or.kr/new.gif" }),
  ];
  const listings = [
    { title: "레베카", category: "뮤지컬" as const, poster: "https://kopis.or.kr/stock.gif" },
    { title: "위키드", category: "영화" as const, poster: "https://image.tmdb.org/t/p/w185/w.jpg" },
  ];
  assert.deepEqual(findPoster(past, listings, { title: "레베카", category: "뮤지컬" }), { url: "https://kopis.or.kr/new.gif", from: "past" });
  assert.deepEqual(findPoster([], listings, { title: "레베카 ", category: "뮤지컬" }), { url: "https://kopis.or.kr/stock.gif", from: "stock" });
  assert.equal(findPoster([], listings, { title: "위키드", category: "뮤지컬" }), undefined);
  assert.equal(findPoster(past, listings, { title: "", category: "뮤지컬" }), undefined);
});
