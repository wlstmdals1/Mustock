// 서버 전용: 공공 API 응답 저장 (성공한 응답만). 동시 요청 한도는 fetch-limit.ts

import { sharedCache } from "./shared-cache";
import { isApiError, isCooling, isDailyLimit, isPaused, pauseUntilMidnight, politeFetch } from "./fetch-limit";

// 로그에는 주소의 경로와 키가 아닌 값만 (물음표 뒤 service·key 에 API 키가 있다).
// 분야(catecode)·지역·날짜를 남겨야 어느 순위 요청이 실패했는지 안다 (연극만 계속 빠질 때 로그로 구분이 안 됐다)
const SAFE_PARAMS = ["catecode", "area", "stdate", "eddate", "targetDt", "movieCd"];
const where = (url: string) => {
  const u = new URL(url);
  const q = SAFE_PARAMS.filter((k) => u.searchParams.has(k)).map((k) => `${k}=${u.searchParams.get(k)}`).join("&");
  return `${u.host}${u.pathname}${q ? `?${q}` : ""}`;
};

// 응답 본문을 revalidate 초 동안 저장해 두고 같이 쓴다. 오류 응답은 저장하지 않는다.
// Next 의 fetch 캐시는 200 이면 오류 본문도 그대로 저장해서, 한 번 받은 오류가 지난주 순위 등에서 7일씩 남아
// 작품 목록이 계속 '일부만 받음'이 되고 연극이 통째로 빠진 적이 있다 → 저장은 여기서, 성공한 응답만.
// 저장된 응답이 오래되면 그것을 주면서 뒤에서 새로 받고, 새로 받기가 실패하면 예전 응답을 그대로 둔다
const stores = new Map<number, (url: string) => Promise<string>>();
export async function cachedText(url: string, revalidate: number): Promise<string | null> {
  let store = stores.get(revalidate);
  if (!store) {
    store = sharedCache(
      async (u: string) => {
        // 하루 이용량을 넘긴 곳은 자정까지 부르지 않는다 (저장된 응답은 그대로 쓰고, 새로 받기만 건너뛴다)
        const host = new URL(u).host;
        if (isPaused(host)) throw new Error("daily limit");
        const res = await politeFetch(u, { cache: "no-store" });
        // 계속 실패해서 쉬는 중이면 조용히 건너뛴다 (쉬기 시작할 때 fetch-limit.ts 가 한 번 알린다)
        if (!res && isCooling(host)) throw new Error("cooling");
        const body = res?.ok ? await res.text() : null;
        if (body === null || isApiError(body)) {
          console.warn(`[api] 받지 못함 ${where(u)} (${body === null ? (res ? `HTTP ${res.status}` : "접속 끊김") : body.slice(0, 120).replace(/\s+/g, " ")})`);
          if (body !== null && isDailyLimit(body)) {
            pauseUntilMidnight(host);
            console.warn(`[api] ${host} 하루 이용량 초과 → 한국 시간 자정까지 부르지 않음`);
          }
          throw new Error("api error");
        }
        return body;
      },
      ["api-text", String(revalidate)],
      { revalidate }
    );
    stores.set(revalidate, store);
  }
  try {
    return await store(url);
  } catch {
    return null;
  }
}
