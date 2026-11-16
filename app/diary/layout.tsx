import { DiaryShell } from "./DiaryShell";

// 다이어리 구역 (내 일지 · 달력 · 작품별): 로그인 확인·내 기록 불러오기·기록하기 시트를 화면들이 같이 쓴다
export default function DiaryLayout({ children }: LayoutProps<"/diary">) {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
      <DiaryShell>{children}</DiaryShell>
    </main>
  );
}
