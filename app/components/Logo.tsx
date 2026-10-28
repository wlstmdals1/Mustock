// 뮤즈증권 로고: 무대 아치 + 붉은 막 + 오르는 캔들
// 무대 안쪽은 원본처럼 늘 크림색, 테두리는 글자색(currentColor)을 따라가서 다크·라이트 모드 모두 보인다.
// 여백 없이 그림 크기에 딱 맞춘 viewBox 라 높이를 글자 크기에 맞추기 쉽다.
// 파비콘(app/favicon.ico, icon.png, apple-icon.png)도 같은 모양으로 만들었다.
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="172 186 296 289" className={className} aria-hidden>
      <path d="M197 460V262C197 214 235 193.5 320 193.5C405 193.5 442.5 214 442.5 262V460Z" fill="#f7f4ee" />
      <g fill="#8e1b2c">
        <path d="M212 452V262C212 230 245 210 316 208C270 255 243 330 243 452Z" />
        <path d="M428 452V262C428 230 395 210 324 208C370 255 397 330 397 452Z" />
      </g>
      <g stroke="#c99a2e" strokeWidth="5" strokeLinecap="round">
        <path d="M287.5 390.5V450.5M320 346.5V428.5M352 292.5V396.5" />
      </g>
      <g fill="#c99a2e">
        <rect x="277" y="403" width="21" height="36" rx="2" />
        <rect x="309.5" y="360" width="21" height="53" rx="2" />
        <rect x="341.5" y="306" width="21" height="71" rx="2" />
      </g>
      <g fill="none" stroke="currentColor" strokeWidth="15" strokeLinecap="round">
        <path d="M197 460V262C197 214 235 193.5 320 193.5C405 193.5 442.5 214 442.5 262V460" strokeLinecap="butt" />
        <path d="M179.5 467H460" />
      </g>
    </svg>
  );
}
