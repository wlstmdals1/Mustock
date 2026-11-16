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

// 관람 일지 API 제한: 계정마다 1분 20번·하루 300번, IP 마다 1분 40번
export const DIARY_LIMITS = {
  userMinute: { max: 20, windowMs: 60_000 },
  userDay: { max: 300, windowMs: 86_400_000 },
  ipMinute: { max: 40, windowMs: 60_000 },
} satisfies Record<string, Limit>;

const diaryHits: Hits = new Map();

// 계정(uid)·IP 모두 남아 있어야 통과 (먼저 막힌 쪽에서 멈춰서, 막힌 요청은 다른 쪽 횟수를 쓰지 않는다)
export function allowDiaryCall(uid: string, ip: string, now = Date.now()): boolean {
  return (
    allow(diaryHits, `ip:${ip}`, DIARY_LIMITS.ipMinute, now) &&
    allow(diaryHits, `u1:${uid}`, DIARY_LIMITS.userMinute, now) &&
    allow(diaryHits, `ud:${uid}`, DIARY_LIMITS.userDay, now)
  );
}

// 요청한 곳의 IP (프록시를 거치면 x-forwarded-for 맨 앞)
export function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
}
