// 뮤즈닷컴 로고 'M 무대': 두 겹 아치(뮤즈의 M) + 양쪽으로 걷힌 붉은 막 + 막 사이 금빛 별(보러 온 내 배우)
// 원본·색·사용 안내는 brand/ (brand/사용안내.md). 여기 그림은 16~48px 전용 단순판(brand/svg/musedotcom-symbol-small.svg)의
// 어두운 바탕용: 테두리는 글자색(currentColor)을 따라가고, 무대 안쪽은 비워 어두운 무대에 별이 뜨게 했다.
// 여백 없이 그림 크기에 딱 맞춘 viewBox(가로:세로 = 248:184 ≈ 1.35) 라 높이를 글자 크기에 맞추기 쉽다 — 너비는 높이 × 1.35.
// 파비콘(app/favicon.ico, icon.png, apple-icon.png)도 같은 그림으로 만들었다 (brand/web).
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="4 44 248 184" className={className} aria-hidden>
      <path
        fill="#8e1b2c"
        d="M52 204V92A24 24 0 0 1 100 92C96 124 88 164 88 204ZM204 204V92A24 24 0 0 0 156 92C160 124 168 164 168 204Z"
      />
      <path fill="#c99a2e" d="M128 124Q132 156 160 160Q132 164 128 196Q124 164 96 160Q124 156 128 124Z" />
      <path
        fill="currentColor"
        d="M28 216V92A48 48 0 0 1 124 92A4 4 0 0 0 132 92A48 48 0 0 1 228 92V216H204V92A24 24 0 0 0 156 92A28 28 0 0 1 100 92A24 24 0 0 0 52 92V216ZM16 204H240A12 12 0 0 1 240 228H16A12 12 0 0 1 16 204Z"
      />
    </svg>
  );
}
