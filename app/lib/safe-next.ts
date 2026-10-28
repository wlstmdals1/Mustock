// 로그인 후 돌아갈 경로: 외부 URL 로의 리다이렉트를 막기 위해 같은 사이트 경로만 허용
export function safeNext(v: string | null | undefined): string {
  if (!v || !v.startsWith("/") || v.startsWith("//") || v.startsWith("/\\"))
    return "/";
  return v;
}
