import type { Metadata } from "next";
import Link from "next/link";
import { LegalDoc } from "@/app/components/LegalDoc";
import { CONTACT_EMAIL, OPERATOR } from "@/app/lib/legal";

export const metadata: Metadata = {
  title: "이용약관 · 뮤즈증권",
  description: "뮤즈증권 이용약관",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <LegalDoc
      title="이용약관"
      intro={
        <p>
          뮤즈증권(www.mustock.kr)을 이용하는 조건이에요. 서비스를 시작하면 이 약관에 동의하게 돼요.
        </p>
      }
      sections={[
        {
          title: "서비스 — 비상업 학습용 모의투자",
          body: (
            <>
              <p>
                뮤즈증권은 {OPERATOR}이 운영하는 <strong>비상업 학습용 프로젝트</strong>로, 영화·뮤지컬·연극 작품을 가상의 주식처럼 사고팔아 보는
                모의투자 서비스예요. 실제 작품·제작사의 주식이나 지분, 그 밖의 금융상품을 사고팔지 않아요.
              </p>
              <p>
                화면의 가치·시세·수익률은 공개 자료(박스오피스·예매 순위)를 참고해 서비스가 정한 방식으로 계산한 모의 수치예요. 실제 작품의 흥행·가치나
                관련 회사의 주가와 다르며, 정확성을 보장하지 않아요.
              </p>
            </>
          ),
        },
        {
          title: "가상 자산 — 현금화 불가",
          body: (
            <ul>
              <li>
                <strong>가상 투자금과 그것으로 산 작품 지분·수익·배당·보상은 실제 가치가 없으며, 현금·상품권·포인트 등 어떤 것으로도 바꾸거나 돌려받을 수 없어요.</strong>
              </li>
              <li>가상 자산은 다른 사람에게 팔거나 넘길 수 없어요.</li>
              <li>운영자는 오류 수정이나 부정 이용 대응을 위해 가상 자산을 고치거나 초기화할 수 있어요.</li>
            </ul>
          ),
        },
        {
          title: "투자 권유 아님",
          body: (
            <p>
              <strong>서비스의 어떤 내용도 투자 권유나 투자 자문이 아니에요.</strong> 작품 소식, 호재·악재 표시, 순위, 다른 회원의 글은 학습과 재미를
              위한 것이며, 이를 근거로 한 실제 투자·구매 결정의 책임은 이용자에게 있어요.
            </p>
          ),
        },
        {
          title: "계정",
          body: (
            <ul>
              <li>만 14세 이상만 가입할 수 있어요.</li>
              <li>Google 계정 또는 게스트로 가입해요. 게스트 계정은 이 기기·브라우저에만 연결되므로, 기록을 지키려면 Google 계정을 연결하세요.</li>
              <li>
                <Link href="/account" className="underline">내 계정</Link>의 「계정 삭제」로 언제든 탈퇴할 수 있어요. 처리하는 개인정보는{" "}
                <Link href="/privacy" className="underline">개인정보처리방침</Link>에 적혀 있어요.
              </li>
            </ul>
          ),
        },
        {
          title: "하면 안 되는 일",
          body: (
            <ul>
              <li>운영자·다른 회원·실존 인물을 사칭하는 일</li>
              <li>여러 계정이나 자동화 프로그램으로 시세·랭킹·좋아요·예측 비율을 조작하거나 오류를 악용하는 일</li>
              <li>욕설·혐오·음란·불법 정보, 광고·도배성 글, 남의 개인정보나 저작물을 허락 없이 올리는 일</li>
              <li>서비스 운영을 방해하거나 보안 장치를 우회하는 일</li>
            </ul>
          ),
        },
        {
          title: "게시물과 이용 제한",
          body: (
            <ul>
              <li>올린 글·댓글·사진의 책임은 작성자에게 있어요.</li>
              <li>
                5번을 어기거나 법령에 어긋나면 운영자는 게시물 삭제, 랭킹 참여 제한, 가상 자산 초기화, 이용 정지 등 필요한 조치를 할 수 있어요.
              </li>
            </ul>
          ),
        },
        {
          title: "서비스 변경·중단과 책임",
          body: (
            <ul>
              <li>서비스는 무료이며, 운영자는 기능·계산 방식을 바꾸거나 서비스를 중단할 수 있어요. 중요한 변경은 공지사항으로 알려요.</li>
              <li>모의투자이므로 가상 자산의 변동·손실·초기화에 대해 금전적 책임을 지지 않아요.</li>
              <li>외부 데이터의 오류·지연·중단이나 회원 사이의 분쟁은 운영자의 고의나 중대한 과실이 없으면 책임지지 않아요.</li>
            </ul>
          ),
        },
        {
          title: "데이터 출처와 문의",
          body: (
            <>
              <p>
                작품 순위와 정보는 영화진흥위원회 통합전산망 오픈 API(KOBIS), (재)예술경영지원센터 공연예술통합전산망(KOPIS), TMDB, 네이버 검색 API를
                이용하며, 각 자료의 권리는 제공처에 있어요.
              </p>
              <p>
                문의: {OPERATOR} · {CONTACT_EMAIL} · <Link href="/support" className="underline">고객센터</Link>
              </p>
            </>
          ),
        },
      ]}
    />
  );
}
