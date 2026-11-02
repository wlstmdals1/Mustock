// 서버 전용: 페이지·라우트가 같이 쓰는 unstable_cache
// unstable_cache 는 저장 키에 함수 소스(cb.toString())를 넣는다. 빌드하면 페이지 번들과 라우트 번들의 압축된 소스가 서로 달라
// 같은 키를 줘도 따로 저장됐다 (RSS·사이트맵은 실제 작품을 보는데 작품 소식 페이지는 비어 있는 저장소에서 시드 작품만 봐서,
// RSS·사이트맵의 기사 링크 대부분이 404 였다) → 함수 소스 대신 keyParts 만으로 저장 위치가 정해지게 한다

import { unstable_cache } from "next/cache";

export function sharedCache<A extends unknown[], R>(
  fn: (...args: A) => Promise<R>,
  keyParts: string[],
  options: Parameters<typeof unstable_cache>[2]
): (...args: A) => Promise<R> {
  const keyed = Object.assign((...args: A) => fn(...args), { toString: () => keyParts.join(",") });
  return unstable_cache(keyed, keyParts, options);
}
