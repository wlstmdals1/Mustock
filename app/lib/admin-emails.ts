// 관리자: .env 의 NEXT_PUBLIC_ADMIN_EMAILS (쉼표로 여러 개) 에 적힌 Google 계정.
// 화면(admin.ts — 관리자 메뉴 표시)과 서버(admin-server.ts — 관리자 API 확인)가 같이 쓴다.
// 실제 데이터 권한은 firestore.rules 의 isAdmin() 이 같은 이메일로 확인하므로, 관리자를 바꿀 때는 그곳도 함께 고친다.

export const ADMIN_EMAILS = (process.env.NEXT_PUBLIC_ADMIN_EMAILS ?? "")
  .split(",")
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean);

export function isAdminEmail(email: string | null | undefined): boolean {
  return Boolean(email) && ADMIN_EMAILS.includes(email!.toLowerCase());
}
