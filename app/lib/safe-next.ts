// 로그인 후 돌아갈 경로: 외부 URL 로의 리다이렉트를 막기 위해 같은 사이트 경로만 허용
// 글자 모양이 아니라 브라우저가 실제로 해석한 주소로 판단한다 ("/\t/evil.example" 처럼 탭·줄바꿈을 지우면 "//evil.example" 이 되는 값까지)
const BASE = "https://same.invalid";

export function safeNext(v: string | null | undefined): string {
  if (!v || !v.startsWith("/")) return "/";
  try {
    const u = new URL(v, BASE);
    return u.origin === BASE ? u.pathname + u.search + u.hash : "/";
  } catch {
    return "/";
  }
}
