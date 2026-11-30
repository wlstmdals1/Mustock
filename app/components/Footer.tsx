import Link from "next/link";
import { Rss } from "lucide-react";
import { Logo } from "./Logo";
import { FooterSpacer } from "./FooterSpacer";
import { FamilySiteMenu } from "./FamilySiteMenu";

// 서비스마다 한 칸: 뮤즈다이어리 · 뮤즈증권 · 같이 쓰는 도움말·계정 (맨 위 서비스 탭·첫 화면 카드와 같은 순서)
const COLUMNS: { title: string; links: { href: string; label: string; external?: boolean }[] }[] = [
  {
    title: "뮤즈다이어리",
    links: [
      { href: "/diary", label: "내 일지" },
      { href: "/diary/calendar", label: "달력" },
      { href: "/diary/works", label: "작품별" },
      { href: "/diary/book", label: "티켓북" },
      { href: "/diary/recap", label: "연말 결산" },
      { href: "/diary-guide", label: "관극 일지 안내" },
    ],
  },
  {
    title: "뮤즈증권",
    links: [
      { href: "/stock", label: "증권 홈" },
      { href: "/explore", label: "작품 둘러보기" },
      { href: "/compare", label: "멀티 차트" },
      { href: "/news", label: "작품 소식" },
      { href: "/portfolio", label: "내 계좌" },
      { href: "/ranking", label: "랭킹" },
      { href: "/events", label: "이벤트·출석 체크" },
    ],
  },
  {
    title: "도움말·계정",
    links: [
      { href: "/", label: "뮤즈닷컴 홈" },
      { href: "/notices", label: "공지사항" },
      { href: "/guide", label: "이용 안내" },
      { href: "/support", label: "고객센터" },
      { href: "/account", label: "내 계정·간편 인증" },
      { href: "/login", label: "로그인" },
      { href: "/rss.xml", label: "RSS 피드", external: true },
      { href: "/sitemap.xml", label: "사이트맵", external: true },
    ],
  },
];

// 사이트 공통 하단 (뮤즈닷컴 전체): 서비스별 링크 · 모의투자·관람 일지 안내 · 데이터 출처
// (서버에서 그려 링크가 검색 엔진에도 그대로 보인다)
export function Footer() {
  return (
    <footer className="intro-hide mt-12 border-t border-foreground/10 bg-foreground/[0.02]">
      <div className="mx-auto w-full max-w-[1600px] px-4 py-10 sm:px-8">
        {/* 폰: 칸마다 링크를 가로로 흘려 짧게 (세로 목록이면 링크 20여 개가 페이지 끝을 1,000px 가까이 차지했다) */}
        <div className="grid grid-cols-1 gap-x-6 gap-y-6 sm:grid-cols-3 sm:gap-y-8 md:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))]">
          <div className="sm:col-span-3 md:col-span-1">
            <Link href="/" className="hit-44 flex items-center gap-1.5 text-lg font-extrabold tracking-tight">
              <Logo className="h-[0.95em] w-[1.28em] translate-y-[0.04em]" />
              뮤즈닷컴
              {/* 대표 이름은 뮤즈닷컴, 주소는 mustock.kr — 둘을 늘 함께 보여 기억·검색이 이어지게 */}
              <span className="text-sm font-medium text-muted">mustock.kr</span>
            </Link>
            <p className="mt-2 max-w-xs text-sm leading-relaxed text-muted">
              본 작품을 기록하는 관람 일지 뮤즈다이어리, 뮤지컬·연극·영화에 가상 투자금으로 투자해 보는 모의투자 뮤즈증권
            </p>
            <a
              href="/rss.xml"
              className="hit-44 mt-4 inline-flex items-center gap-1.5 rounded-full border border-foreground/15 px-3 py-1.5 text-xs text-muted hover:text-foreground"
            >
              <Rss className="h-3.5 w-3.5 text-orange-500" />
              작품 소식 구독
            </a>
          </div>

          {COLUMNS.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <h2 className="text-sm font-semibold">{col.title}</h2>
              <ul className="mt-2 flex flex-wrap gap-x-4 text-sm text-muted sm:mt-3 sm:flex-col sm:gap-2 pointer-coarse:sm:gap-0">
                {col.links.map((l) => (
                  <li key={l.href}>
                    {l.external ? (
                      // 파일(XML)은 페이지 이동이 아니라 그대로 열리도록 일반 링크
                      <a href={l.href} className="inline-flex items-center py-1 hover:text-foreground pointer-coarse:min-h-11 pointer-coarse:min-w-11 pointer-coarse:justify-center pointer-coarse:py-0">
                        {l.label}
                      </a>
                    ) : (
                      <Link href={l.href} className="inline-flex items-center py-1 hover:text-foreground pointer-coarse:min-h-11 pointer-coarse:min-w-11 pointer-coarse:justify-center pointer-coarse:py-0">
                        {l.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="mt-10 space-y-2 border-t border-foreground/10 pt-6 text-xs leading-relaxed text-muted">
          {/* 꼭 필요한 것만 짧게: 모의투자 고지 · 일지 비공개 · 데이터 출처 (자세한 건 이용약관·개인정보처리방침) */}
          <p>뮤즈닷컴에는 두 서비스가 있어요.</p>
          {/* 이름 | 설명 두 칸: 폰에서도 설명이 이름 아래로 떨어지지 않고 제 칸 안에서만 줄을 바꾼다 (pretty: 마지막 줄에 한 낱말만 남지 않게) */}
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 [text-wrap:pretty]">
            <dt className="font-medium text-foreground/80">뮤즈다이어리</dt>
            <dd>
              본 작품을 티켓 한 장으로 남기고 몇 번째 관람인지 세어 주는, 나만 보는{" "}
              <span className="whitespace-nowrap font-semibold text-foreground">관람 일지</span>
            </dd>
            <dt className="font-medium text-foreground/80">뮤즈증권</dt>
            <dd>
              가상 투자금으로 영화·뮤지컬·연극에 투자해 보는 <span className="whitespace-nowrap font-semibold text-foreground">모의투자</span>
            </dd>
          </dl>
          {/* 제공처가 정한 출처 표기 (KOPIS 는 출처가 없으면 서비스를 끊을 수 있다고 정해 두었다). 기관 이름은 중간에서 끊지 않는다 */}
          {/* 폰: 출처마다 한 줄 (줄 맨 앞에 '·'가 오지 않게) · 넓은 화면: 한 줄로 이어서 */}
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 sm:flex sm:gap-x-1">
            <dt>출처</dt>
            <dd>
              <span className="block sm:inline">
                <span className="whitespace-nowrap">영화진흥위원회 통합전산망 오픈 API</span>(
                <a href="https://www.kobis.or.kr" target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:underline">
                  www.kobis.or.kr
                </a>
                )
              </span>
              <span className="hidden sm:inline"> · </span>
              <span className="block sm:inline">
                <span className="whitespace-nowrap">(재)예술경영지원센터</span> <span className="whitespace-nowrap">공연예술통합전산망</span>(
                <a href="https://www.kopis.or.kr" target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:underline">
                  www.kopis.or.kr
                </a>
                )
              </span>
              <span className="hidden sm:inline"> · </span>
              <span className="block sm:inline">영화 포스터 TMDB</span>
            </dd>
          </dl>
          {/* TMDB 약관: 고지 문구 + 공식 로고 (사이트 로고보다 눈에 덜 띄게 작게) */}
          <p className="flex items-center gap-2">
            <a href="https://www.themoviedb.org" target="_blank" rel="noopener noreferrer" className="hit-44 shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element -- 작은 SVG 로고라 최적화가 필요 없다 */}
              <img src="/tmdb-logo.svg" alt="TMDB" width={33} height={24} className="h-6 w-auto" />
            </a>
            <span>This website uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.</span>
          </p>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {/* 개인정보처리방침은 다른 링크보다 눈에 띄게 (굵게) */}
            <Link href="/privacy" className="inline-flex items-center py-1 pointer-coarse:min-h-11 pointer-coarse:min-w-11 pointer-coarse:justify-center font-bold text-foreground hover:underline">
              개인정보처리방침
            </Link>
            <Link href="/terms" className="inline-flex items-center py-1 pointer-coarse:min-h-11 pointer-coarse:min-w-11 pointer-coarse:justify-center hover:text-foreground hover:underline">
              이용약관
            </Link>
            <span>© {new Date().getFullYear()} 뮤즈닷컴 · 만든 사람 POKI</span>
          </p>
          {/* 패밀리 사이트: 저작권 줄과 같은 단에 (따로 회사식 줄을 두면 © 가 두 번 나왔다) */}
          <div className="pt-2">
            <FamilySiteMenu />
          </div>
        </div>
      </div>
      <FooterSpacer />
    </footer>
  );
}
