// 서버 전용: 간단한 호출 횟수 제한 (관람 일지 작품 찾기 API — KOBIS 는 키 하나에 하루 3,000번이라 대량 호출을 막는다).
// 서버 인스턴스 메모리에만 세므로 인스턴스가 여러 개면 그만큼 느슨해지지만, 한 사람·한 IP 가 몰아서 부르는 건 막는다.
// shortcut: 정확한 제한이 필요해지면 Firestore·KV 같은 공유 저장소로 옮긴다

export interface Limit {
  max: number; // 창 안에서 허용하는 횟수
  windowMs: number;
}

type Hits = Map<string, number[]>;

// key 로 한 번 더 불러도 되는지 (되면 기록하고 true). now 는 시험용
export function allow(hits: Hits, key: string, limit: Limit, now = Date.now()): boolean {
  const since = now - limit.windowMs;
  const list = (hits.get(key) ?? []).filter((t) => t > since);
  if (list.length >= limit.max) {
    hits.set(key, list);
    return false;
  }
  list.push(now);
  hits.set(key, list);
  // 오래 안 부른 키는 가끔 치운다 (메모리가 끝없이 늘지 않게)
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => t > since)) hits.delete(k);
  return true;
}

const DAY = 86_400_000;
type Limits = { ipMinute: Limit; ipDay: Limit; userMinute: Limit; userDay: Limit; allDay: Limit };

// 관람 일지 API 제한: IP 마다 1분 40번·하루 300번, 계정마다 1분 20번·하루 300번, 이 서버 전체 하루 1,000번
// (게스트 계정은 얼마든지 만들 수 있어 IP·전체 하루 한도가 KOBIS 하루 3,000번을 지킨다 — 작품 목록이 쓸 몫을 남기고)
export const DIARY_LIMITS = {
  ipMinute: { max: 40, windowMs: 60_000 },
  ipDay: { max: 300, windowMs: DAY },
  userMinute: { max: 20, windowMs: 60_000 },
  userDay: { max: 300, windowMs: DAY },
  allDay: { max: 1_000, windowMs: DAY },
} satisfies Limits;

// 공유 그림 API 제한 (그림 한 장에 포스터 받기·그리기가 들어 무겁다): IP 마다 1분 20번·하루 200번, 계정마다 1분 10번·하루 60번, 전체 하루 2,000번
// (자랑 그림은 이름 넣기를 켜고 끌 때마다 새로 그려서 1분 한도를 넉넉히)
export const IMAGE_LIMITS = {
  ipMinute: { max: 20, windowMs: 60_000 },
  ipDay: { max: 200, windowMs: DAY },
  userMinute: { max: 10, windowMs: 60_000 },
  userDay: { max: 60, windowMs: DAY },
  allDay: { max: 2_000, windowMs: DAY },
} satisfies Limits;

// IP·계정(uid)·전체 모두 남아 있어야 통과 (먼저 막힌 쪽에서 멈춰서, 막힌 요청은 다른 쪽 횟수를 쓰지 않는다)
function allowCall(hits: Hits, limits: Limits, uid: string, ip: string, now: number): boolean {
  return (
    allow(hits, `i1:${ip}`, limits.ipMinute, now) &&
    allow(hits, `id:${ip}`, limits.ipDay, now) &&
    allow(hits, `u1:${uid}`, limits.userMinute, now) &&
    allow(hits, `ud:${uid}`, limits.userDay, now) &&
    allow(hits, "all", limits.allDay, now)
  );
}

const diaryHits: Hits = new Map();
const imageHits: Hits = new Map();
export const allowDiaryCall = (uid: string, ip: string, now = Date.now()) => allowCall(diaryHits, DIARY_LIMITS, uid, ip, now);
export const allowImageCall = (uid: string, ip: string, now = Date.now()) => allowCall(imageHits, IMAGE_LIMITS, uid, ip, now);

// 요청한 곳의 IP (프록시를 거치면 x-forwarded-for 맨 앞)
export function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
}
