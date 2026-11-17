import type { Metadata } from "next";
import { daysToListing, listingTitle, runProgress, statusText, type Listing } from "@/app/lib/data";
import { people } from "@/app/lib/format";
import { currentListings, liveConfigured } from "@/app/lib/live";
import { PORTAL_NAME, SITE_NAME } from "@/app/lib/site";
import { ListingShell, type ListingPreview } from "./ListingShell";

// 작품 화면은 작품 목록을 브라우저에서 받아 그려서, 서버가 보내는 HTML(검색 로봇이 읽는 것)에는 작품 이름조차 없었다
// (작품 페이지 100여 개가 모두 같은 제목·빈 본문 → 네이버가 중복 페이지로 본다).
// → 서버에서 작품을 찾아 제목·설명을 metadata 로 내보내고, 화면이 작품 목록을 받기 전에도 제목·줄거리를 보여 준다.
// 저장된 작품 목록이 없어 새로 만드는 중이면(수십 초) 기다리지 않고 지금처럼 그린다
const WAIT_MS = 2000;

async function findListing(id: string): Promise<Listing | undefined> {
  const timeout = new Promise<undefined>((r) => setTimeout(r, WAIT_MS));
  // 키가 있는데 실데이터를 못 받았을 때 나오는 시드 작품은 화면(/api/listings)에도 안 나오므로 쓰지 않는다
  const found = currentListings().then(({ live, listings }) =>
    live || !liveConfigured ? listings.find((l) => l.id === id) : undefined
  );
  return Promise.race([found, timeout]);
}

function describe(l: Listing): string {
  const facts = [
    l.info.cast.length ? `출연 ${l.info.cast.slice(0, 3).join(", ")}` : undefined,
    l.info.director && `${l.category === "영화" ? "감독" : "연출"} ${l.info.director}`,
    l.info.venue,
  ];
  const text = [l.synopsis, ...facts].filter(Boolean).join(" · ");
  return text.length > 160 ? `${text.slice(0, 159)}…` : text;
}

// 검색 결과 설명 맨 앞: 실제 순위(매일 바뀌는 숫자) · 공연 종료일, 순위가 없으면 개봉·개막 D-n
function factOf(l: Listing): string | undefined {
  const md = (day: number) => {
    const t = new Date(day * 86400000);
    return `${t.getUTCMonth() + 1}/${t.getUTCDate()}`;
  };
  const d = daysToListing(l);
  if (d !== undefined) return `${l.category === "영화" ? "개봉" : "개막"} D-${d} · 사전 예매 중`;
  if (!l.rank || !l.source) return undefined;
  if (l.source === "KOBIS") return [`어제 박스오피스 ${l.rank}위`, l.info.audience && `누적 관객 ${people(l.info.audience)}`].filter(Boolean).join(" · ") + "(KOBIS)";
  const run = runProgress(l);
  return `최근 7일 예매 ${l.rank}위(KOPIS)${run && run.left >= 0 ? ` · 공연 종료 ${md(run.end)}` : ""}`;
}

function previewOf(l: Listing): ListingPreview {
  return { title: l.title, category: l.category, status: statusText(l), summary: describe(l) };
}

export async function generateMetadata({ params }: LayoutProps<"/listing/[id]">): Promise<Metadata> {
  const { id } = await params;
  const l = await findListing(id);
  if (!l) return {};
  const title = listingTitle(l.title, l.category);
  const body = describe(l) || `${l.category} ‘${l.title}’ 에 투자하는 모의 주식 · ${SITE_NAME}`;
  const fact = factOf(l);
  const full = fact ? `${fact}. ${body}` : body;
  const description = full.length > 160 ? `${full.slice(0, 159)}…` : full;
  return {
    title,
    description,
    alternates: { canonical: `/listing/${l.id}` },
    // 카카오톡 등에 작품 링크를 붙이면 포스터가 미리보기로 (포스터가 없으면 사이트 기본 그림)
    openGraph: { title, description, siteName: PORTAL_NAME, locale: "ko_KR", type: "website", ...(l.poster && { images: [{ url: l.poster, alt: l.title }] }) },
  };
}

// /listing/[id] 와 하위 정보 페이지가 머리글·메뉴·주문 창을 함께 쓴다
export default async function ListingLayout({ children, params }: LayoutProps<"/listing/[id]">) {
  const { id } = await params;
  const l = await findListing(id);
  return <ListingShell preview={l && previewOf(l)}>{children}</ListingShell>;
}
