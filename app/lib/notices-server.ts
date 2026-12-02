// 서버 전용: 관리자 공시를 Firestore REST 로 읽는다 (소식 페이지·RSS·사이트맵용)
// 공시는 누구나 읽을 수 있게 규칙을 정해 둬서 로그인 없이 공개 설정값(프로젝트 id·웹 API 키)만으로 읽힌다.
// 10분 동안 저장해 두고 다시 쓴다 → 새 공지는 10분 안에 공지사항·RSS 에 나온다
// (처음엔 1분이었는데 요청이 이어지면 1분마다 공지를 통째로 다시 읽어서, 12월 2일 하루 읽기 한도를 넘긴 뒤 늘렸다)

import { ALL_LISTINGS, type Notice } from "./data";

interface FsValue {
  stringValue?: string;
  timestampValue?: string;
}

export async function loadNotices(): Promise<Notice[]> {
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  if (!projectId) return [];
  const url =
    `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/notices` +
    `?pageSize=100&orderBy=createdAt%20desc${apiKey ? `&key=${apiKey}` : ""}`;
  try {
    const res = await fetch(url, { next: { revalidate: 600 } });
    if (!res.ok) return []; // 규칙을 아직 게시하지 않았으면 403 → 공시 없이
    const json = (await res.json()) as { documents?: { name: string; fields?: Record<string, FsValue> }[] };
    return (json.documents ?? []).flatMap((d) => {
      const f = d.fields ?? {};
      const title = f.title?.stringValue;
      const at = Date.parse(f.createdAt?.timestampValue ?? "");
      if (!title || Number.isNaN(at)) return [];
      const impact = f.impact?.stringValue;
      return [
        {
          id: d.name.split("/").pop()!,
          listingId: f.listingId?.stringValue ?? ALL_LISTINGS,
          title,
          body: f.body?.stringValue || undefined,
          impact: impact === "호재" || impact === "악재" ? impact : "중립",
          author: f.author?.stringValue ?? "관리자",
          at,
        },
      ];
    });
  } catch {
    return [];
  }
}
