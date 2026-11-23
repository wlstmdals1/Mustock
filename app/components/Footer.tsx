import Link from "next/link";
import { Rss } from "lucide-react";
import { Logo } from "./Logo";
import { FooterSpacer } from "./FooterSpacer";
import { FamilySiteMenu } from "./FamilySiteMenu";

// 서비스마다 한 칸: 뮤즈증권 · 뮤즈다이어리 · 같이 쓰는 도움말·계정
const COLUMNS: { title: string; links: { href: string; label: string; external?: boolean }[] }[] = [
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
    title: "뮤즈다이어리",
    links: [
      { href: "/diary", label: "내 일지" },
      { href: "/diary/calendar", label: "달력" },
      { href: "/diary/works", label: "작품별" },
      { href: "/diary/recap", label: "연말 결산" },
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
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 md:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))]">
          <div className="col-span-2 sm:col-span-3 md:col-span-1">
            <Link href="/" className="hit-44 flex items-center gap-1.5 text-lg font-extrabold tracking-tight">
              <Logo className="h-[0.95em] w-[1.28em] translate-y-[0.04em]" />
              뮤즈닷컴
            </Link>
            <p className="mt-2 max-w-xs text-sm leading-relaxed text-muted">
              뮤지컬·연극·영화에 가상 투자금으로 투자해 보는 모의투자 뮤즈증권, 본 작품을 기록하는 관람 일지 뮤즈다이어리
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
              <ul className="mt-3 flex flex-col gap-2 text-sm text-muted pointer-coarse:gap-0">
                {col.links.map((l) => (
                  <li key={l.href}>
                    {l.external ? (
                      // 파일(XML)은 페이지 이동이 아니라 그대로 열리도록 일반 링크
                      <a href={l.href} className="inline-flex items-center py-1 hover:text-foreground pointer-coarse:min-h-11 pointer-coarse:py-0">
                        {l.label}
                      </a>
                    ) : (
                      <Link href={l.href} className="inline-flex items-center py-1 hover:text-foreground pointer-coarse:min-h-11 pointer-coarse:py-0">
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
          <p>
            뮤즈닷컴은 비상업 학습용 프로젝트예요. 뮤즈증권은 가상 투자금으로 하는{" "}
            <span className="font-semibold text-foreground">모의투자 서비스</span>로, 실제 돈이 오가거나 실제 지분이 거래되지 않아요.
            화면의 가치·수익률·소식은 학습용 모의 데이터이며 실제 작품의 흥행·가치와 무관하고, 투자 권유가 아니에요.
          </p>
          <p>뮤즈다이어리의 관람 기록은 내 계정에만 저장되고 나만 볼 수 있어요. 계정을 지우면 기록도 함께 지워져요.</p>
          <p>
            영화진흥위원회 영화관입장권통합전산망(KOBIS)과 예술경영지원센터 공연예술통합전산망(KOPIS)의 박스오피스·예매 순위를 참고해
            뮤즈증권의 작품 목록과 가치 방향을 정하고, 뮤즈다이어리의 작품 찾기·출연진도 같은 곳에서 가져와요.
            영화 포스터는 TMDB, 공연 포스터는 KOPIS에서 가져와요.
          </p>
          {/* 제공처가 정한 출처 표기 (KOPIS 는 출처가 없으면 서비스를 끊을 수 있다고 정해 두었다) */}
          <p>
            출처: 영화진흥위원회 통합전산망 오픈 API(
            <a href="https://www.kobis.or.kr" target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:underline">
              www.kobis.or.kr
            </a>
            ) · (재)예술경영지원센터 공연예술통합전산망(
            <a href="https://www.kopis.or.kr" target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:underline">
              www.kopis.or.kr
            </a>
            )
          </p>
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
            <Link href="/privacy" className="inline-flex items-center py-1 pointer-coarse:min-h-11 font-bold text-foreground hover:underline">
              개인정보처리방침
            </Link>
            <Link href="/terms" className="inline-flex items-center py-1 pointer-coarse:min-h-11 hover:text-foreground hover:underline">
              이용약관
            </Link>
            <span>© {new Date().getFullYear()} 뮤즈닷컴. All rights reserved.</span>
          </p>
        </div>

        {/* 회사 홈페이지 식 맨 아래 줄: 만든 사람·수업 표기 + 패밀리 사이트 */}
        <div className="mt-6 flex flex-col items-start justify-between gap-4 border-t border-foreground/10 pt-5 text-xs leading-relaxed text-muted sm:flex-row sm:items-center">
          <div>
            <p className="font-semibold text-foreground">뮤즈닷컴</p>
            <p className="mt-0.5">만든 사람 POKI · 2026 웹페이지 만들기 수업</p>
            <p className="mt-0.5">© 2026</p>
          </div>
          <FamilySiteMenu />
        </div>
      </div>
      <FooterSpacer />
    </footer>
  );
}
