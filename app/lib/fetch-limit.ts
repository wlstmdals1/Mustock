// 서버 전용: 공공 API(KOPIS·KOBIS) 요청을 한 번에 몇 건씩만 보내고, 거절되면 잠깐 쉬었다 다시 보낸다.
// KOPIS 는 같은 키로 3건 이상이 동시에 오면 400 Bad Request 로 거절한다 — 캐시가 빈 배포 직후에 요청 수백 건이
// 한꺼번에 나가 공연 목록이 통째로 비고 시드 작품이 보인 적이 있다. (저장된 응답은 api-cache.ts 가 바로 돌려줘서 금방 지나간다)

import { kstDayStart } from "./impact.ts";

const LIMITS: Record<string, number> = {
  "kopis.or.kr": 2,
  "www.kobis.or.kr": 3,
};
const TRIES = 3;
const BACKOFF_MS = 500;

const slots = new Map<string, { active: number; waiting: (() => void)[] }>();

async function acquire(host: string, max: number): Promise<void> {
  const s = slots.get(host) ?? { active: 0, waiting: [] };
  slots.set(host, s);
  if (s.active >= max) await new Promise<void>((r) => s.waiting.push(r));
  s.active++;
}

function release(host: string): void {
  const s = slots.get(host)!;
  s.active--;
  s.waiting.shift()?.();
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// 접속이 계속 끊기는 곳(host)은 잠깐 새 요청을 보내지 않는다 (서버 인스턴스마다).
// 운영 서버에서 KOPIS 접속이 끊기기 시작하면, 받아 둔 것이 없는 연극이 1분마다 요청 수십 건을 재시도까지 해서 보내
// 더 막히는 악순환으로 연극이 계속 0편이었다
export const COOLDOWN_MS = 120_000;
const coolUntil = new Map<string, number>();

// 실패하면(연결 끊김·거절·서버 오류) 최대 TRIES 번까지. 끝내 못 받으면 null
export async function politeFetch(url: string, init?: RequestInit): Promise<Response | null> {
  const host = new URL(url).host;
  if (Date.now() < (coolUntil.get(host) ?? 0)) return null;
  const max = LIMITS[host];
  let dropped = 0; // 접속 자체가 끊긴 횟수
  for (let attempt = 0; attempt < TRIES; attempt++) {
    if (attempt) await sleep(BACKOFF_MS * attempt);
    if (max) await acquire(host, max);
    try {
      const res = await fetch(url, init);
      // 400(동시 요청 거절)·429·5xx 는 다시, 그 밖의 실패는 다시 보내도 같다
      if (res.ok || (res.status !== 400 && res.status !== 429 && res.status < 500)) return res;
    } catch {
      // 연결이 끊겼다 → 다시
      dropped++;
    } finally {
      if (max) release(host);
    }
  }
  if (dropped === TRIES) {
    coolUntil.set(host, Date.now() + COOLDOWN_MS);
    console.warn(`[api] ${host} 접속이 계속 끊김 → ${COOLDOWN_MS / 60_000}분 동안 새로 받지 않음 (저장된 응답은 그대로)`);
  }
  return null;
}

// 하루 이용량을 넘긴 곳(host)은 한국 시간 자정까지 부르지 않는다 (서버 인스턴스마다).
// 넘긴 뒤에도 작품 목록을 다시 만들 때마다(1분마다) 어차피 거절될 요청을 보내 로그만 쌓였다
const pausedUntil = new Map<string, number>();

// KOBIS 는 하루 이용량을 넘기면 HTTP 200 + faultInfo errorCode 320011 ("키의 하루 이용량을 초과하였습니다")
export const isDailyLimit = (body: string) => body.includes('"errorCode":"320011"');

export function pauseUntilMidnight(host: string, now = Date.now()): void {
  pausedUntil.set(host, kstDayStart(now) + 24 * 3600_000);
}

export function isPaused(host: string, now = Date.now()): boolean {
  return now < (pausedUntil.get(host) ?? 0);
}

// 오류 응답인지: KOPIS 는 <returncode>(NODATA = 자료 없음은 정상), KOBIS 는 faultInfo 를 HTTP 200 으로 준다.
// 이것이 틀리면 오류가 저장돼 작품 목록이 계속 '일부만 받음'이 된다 (api-cache.ts — 연극이 통째로 빠진 적이 있다)
export const isApiError = (body: string) => (body.includes("<returncode>") && !body.includes("NODATA")) || body.includes('"faultInfo"');
