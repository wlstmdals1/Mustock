// 서버 전용: 운영자가 직접 상장·상장 폐지한 작품 (Firestore manual — 누구나 읽고, 관리자만 쓴다. 화면 쪽은 manual.ts)
//   manual/{source_code}       { action: "list", source, code, category, title, createdAt }  박스오피스 목록에 더한다
//   manual/delist_{listingId}  { action: "delist", listingId, title, createdAt }             목록에서 뺀다 (자동 상장 작품도)
// 관리자가 바꾸면 /api/admin/refresh 가 MANUAL_TAG 캐시를 비워서 다음 목록 요청부터 바로 반영된다

import type { Category } from "./data";

export const MANUAL_TAG = "manual";

export interface ManualAdd {
  source: "KOPIS" | "KOBIS";
  code: string; // KOPIS mt20id · KOBIS movieCd
  category: Category;
  title: string;
  at: number; // 상장한 시각
}

interface Field {
  stringValue?: string;
  timestampValue?: string;
}

const CATEGORIES: Category[] = ["뮤지컬", "연극", "영화"];

export async function loadManual(): Promise<{ adds: ManualAdd[]; delisted: Set<string> }> {
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  const adds: ManualAdd[] = [];
  const delisted = new Set<string>();
  if (!projectId) return { adds, delisted };
  try {
    const url =
      `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/manual?pageSize=300` +
      (apiKey ? `&key=${apiKey}` : "");
    const res = await fetch(url, { next: { revalidate: 3600, tags: [MANUAL_TAG] } });
    if (!res.ok) return { adds, delisted }; // 규칙을 아직 게시하지 않았으면 403 → 운영자 상장 없이
    const json = (await res.json()) as { documents?: { fields?: Record<string, Field> }[] };
    for (const d of json.documents ?? []) {
      const f = d.fields ?? {};
      const s = (k: string) => f[k]?.stringValue;
      if (s("action") === "delist") {
        const id = s("listingId");
        if (id) delisted.add(id);
        continue;
      }
      const source = s("source");
      const category = s("category") as Category;
      const code = s("code");
      const title = s("title");
      if ((source !== "KOPIS" && source !== "KOBIS") || !CATEGORIES.includes(category) || !code || !title) continue;
      adds.push({ source, code, category, title, at: Date.parse(f.createdAt?.timestampValue ?? "") || Date.now() });
    }
  } catch {
    // 못 읽으면 운영자 상장 없이
  }
  return { adds, delisted };
}
