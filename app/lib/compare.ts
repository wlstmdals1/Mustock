// 멀티 차트(비교)에 담은 작품 목록. 최대 4개, 이 브라우저에 기억한다.

export const MAX_COMPARE = 4;
const KEY = "mustock.compare";

export function loadCompare(): string[] {
  try {
    const raw = localStorage.getItem(KEY);
    const ids = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(ids) ? ids.filter((x): x is string => typeof x === "string").slice(0, MAX_COMPARE) : [];
  } catch {
    return [];
  }
}

export function saveCompare(ids: string[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(ids.slice(0, MAX_COMPARE)));
  } catch {}
}

// 담기: 이미 있으면 그대로, 가득 찼으면 가장 오래 담은 작품을 뺀다
export function withAdded(ids: string[], id: string): string[] {
  if (ids.includes(id)) return ids;
  return [...ids, id].slice(-MAX_COMPARE);
}

export function compareHref(ids: string[]): string {
  return ids.length ? `/compare?ids=${ids.join(",")}` : "/compare";
}
