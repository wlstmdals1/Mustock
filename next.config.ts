import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Vercel 기본 주소(my-dmu.vercel.app)로도 사이트 전체가 열리고 자기 주소로 된 사이트맵까지 내보내서,
  // 검색엔진이 같은 사이트를 두 개로 봤다 → 대표 주소로 영구 이동 (미리보기 배포 주소는 그대로)
  async redirects() {
    return [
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
