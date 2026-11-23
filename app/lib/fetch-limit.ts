// 서버 전용: 공공 API(KOPIS·KOBIS) 요청을 한 번에 몇 건씩만 보내고, 거절되면 잠깐 쉬었다 다시 보낸다.
// KOPIS 는 같은 키로 3건 이상이 동시에 오면 400 Bad Request 로 거절한다 — 캐시가 빈 배포 직후에 요청 수백 건이
// 한꺼번에 나가 공연 목록이 통째로 비고 시드 작품이 보인 적이 있다. (저장된 응답은 api-cache.ts 가 바로 돌려줘서 금방 지나간다)

import { kstDayStart } from "./impact.ts";

const LIMITS: Record<string, number> = {
  "kopis.or.kr": 2,
  "www.kobis.or.kr": 3,
  "api.themoviedb.org": 6,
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

// 요청이 연달아 COOL_AFTER 건 끝내 실패한 곳(host)은 잠깐 새 요청을 보내지 않는다 (서버 인스턴스마다).
// 운영 서버에서 KOPIS 가 끊기거나 400 으로 거절하기 시작하면, 받아 둔 것이 없는 연극이 1분마다 요청 수십 건을 재시도까지 해서 보내
// 더 막히는 악순환으로 연극이 계속 0편이었다. 하나라도 받으면 다시 0부터 센다 (작품 하나의 주소만 계속 거절돼도 KOPIS 전체를 멈추지 않게)
export const COOLDOWN_MS = 120_000;
const COOL_AFTER = 3;
const coolUntil = new Map<string, number>();
const failRuns = new Map<string, number>();

export const isCooling = (host: string, now = Date.now()) => now < (coolUntil.get(host) ?? 0);

// 실패하면(연결 끊김·거절·서버 오류) 최대 TRIES 번까지. 끝내 거절되면 마지막 응답(로그에 진짜 상태가 남게),
// 끝내 접속이 끊겼거나 쉬는 중이면 null
const FETCH_TIMEOUT_MS = 15_000;

export async function politeFetch(url: string, init?: RequestInit): Promise<Response | null> {
  const host = new URL(url).host;
  const max = LIMITS[host];
  let last: Response | null = null;
  for (let attempt = 0; attempt < TRIES; attempt++) {
    if (attempt) await sleep(BACKOFF_MS * attempt);
    if (max) await acquire(host, max);
    try {
      // 차례를 기다리는 동안 쉬기가 시작됐으면 보내지 않는다 (줄 선 요청 수십 건이 그대로 나가지 않게)
      if (isCooling(host)) return null;
      // 응답이 멈추면 끊는다 (그동안 같은 서버로 가는 다른 요청이 줄을 서서 함께 막힌다)
      const res = await fetch(url, { ...init, signal: init?.signal ?? AbortSignal.timeout(FETCH_TIMEOUT_MS) });
      // 400(동시 요청 거절)·429·5xx 는 다시, 그 밖의 실패는 다시 보내도 같다
      if (res.ok || (res.status !== 400 && res.status !== 429 && res.status < 500)) {
        failRuns.delete(host);
        return res;
      }
      last = res;
    } catch {
      // 연결이 끊겼다 → 다시
    } finally {
      if (max) release(host);
    }
  }
  const runs = (failRuns.get(host) ?? 0) + 1;
  failRuns.set(host, runs);
  if (runs >= COOL_AFTER) {
    failRuns.delete(host);
    coolUntil.set(host, Date.now() + COOLDOWN_MS);
    const why = last ? `계속 거절됨(HTTP ${last.status})` : "접속이 계속 끊김";
    console.warn(`[api] ${host} ${why} → ${COOLDOWN_MS / 60_000}분 동안 새로 받지 않음 (저장된 응답은 그대로)`);
  }
  return last;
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
