import { DiaryShell } from "./DiaryShell";

// 다이어리 구역 (내 일지 · 달력 · 작품별): 로그인 확인·내 기록 불러오기·기록하기 시트를 화면들이 같이 쓴다
export default function DiaryLayout({ children }: LayoutProps<"/diary">) {
  return (
    // 달력처럼 넓은 화면에서 두 칸으로 펼치는 화면(data-wide)은 본문을 넓힌다
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 lg:has-[[data-wide]]:max-w-6xl">
      <DiaryShell>{children}</DiaryShell>
    </main>
  );
}
