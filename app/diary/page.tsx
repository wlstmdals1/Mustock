import type { Metadata } from "next";
import { friendLinkMeta, readRecordParams } from "@/app/lib/diary-share";
import { DiaryHome } from "./DiaryHome";

const BASE: Metadata = {
  title: "뮤지컬·연극 관극 일지, 영화 관람 기록 | 뮤즈다이어리",
  description:
    "회전문 관객을 위한 무료 관극 일지. 본 뮤지컬·연극·영화를 날짜·캐스트·좌석·티켓값·감정과 함께 남기면 n회차, 캐스트 조합, 달력, 연말 결산까지 정리해 드려요.",
  alternates: { canonical: "/diary" },
};

// 같이 본 친구가 보낸 링크(?with=1, diary-share.ts shareRecordPath)면 미리보기에 무엇이 왔는지 보여 준다.
// 그 주소는 검색에 싣지 않는다 (사람마다 다른 주소라 같은 화면이 끝없이 늘고, 친구에게 보낸 관람 정보가 들어 있다)
export async function generateMetadata({ searchParams }: PageProps<"/diary">): Promise<Metadata> {
  const sp = await searchParams;
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) for (const x of [v ?? []].flat()) params.append(k, x);
  const s = readRecordParams(params);
  const friend = s && friendLinkMeta(s);
  return friend ? { ...BASE, ...friend, robots: { index: false, follow: true } } : BASE;
}

export default function DiaryPage() {
  return <DiaryHome />;
}
