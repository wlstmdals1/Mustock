import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 보안 헤더: 다른 사이트가 이 사이트를 몰래 틀(iframe)에 넣어 누르게 하지 못하게, HTTPS 로만, 파일 종류를 추측하지 않게
  // shortcut: 스크립트 출처 제한(CSP script-src)은 애널리틱스·태그 관리자·애드센스가 불러오는 주소가 많아 아직 없다
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Strict-Transport-Security", value: "max-age=63072000" },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
    ];
  },
  // Vercel 기본 주소(my-dmu.vercel.app)로도 사이트 전체가 열리고 자기 주소로 된 사이트맵까지 내보내서,
  // 검색엔진이 같은 사이트를 두 개로 봤다 → 대표 주소로 영구 이동 (미리보기 배포 주소는 그대로)
  async redirects() {
    return [
      // 피드·관객 토론을 뺐다(11월 30일): 옛 링크·북마크는 증권 홈·작품의 응원 화환 탭으로
      { source: "/feed", destination: "/stock", permanent: true },
      { source: "/listing/:id/talk", destination: "/listing/:id/wreath", permanent: true },
      // 수익률 랭킹 대신 화환 순위 (11월 30일)
      { source: "/ranking", destination: "/wreaths", permanent: true },
      // 비교 차트(멀티 차트)를 뺐다 (12월 1일)
      { source: "/compare", destination: "/stock", permanent: true },
      // 다이어리를 한 달에 한 권으로 (12월 2일): 달력은 다이어리 첫 장, 작품별은 뒷장, 티켓북은 다이어리 장들이 대신한다
      { source: "/diary/:page(calendar|works|book)", destination: "/diary", permanent: true },
      {
        source: "/:path*",
        has: [{ type: "host", value: "my-dmu.vercel.app" }],
        destination: "https://www.mustock.kr/:path*",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
