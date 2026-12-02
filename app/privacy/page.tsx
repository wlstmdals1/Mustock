import type { Metadata } from "next";
import Link from "next/link";
import { LegalDoc } from "@/app/components/LegalDoc";
import { CONTACT_EMAIL, OPERATOR, PRIVACY_EFFECTIVE_DATE } from "@/app/lib/legal";

export const metadata: Metadata = {
  title: "개인정보처리방침 | 뮤즈닷컴",
  description: "뮤즈닷컴(뮤즈증권·뮤즈다이어리) 개인정보처리방침",
  alternates: { canonical: "/privacy" },
};

// 적은 항목은 실제로 저장하는 곳과 맞춘다 — users(회원 정보) · users/{uid}/diary(관람 일지) · portfolios(모의투자 계좌) · rankings ·
// posts/talks/likes · picks · ipo · trades · support(+브라우저 정보) · supportLimits · 브라우저 저장소,
// 저장하지 않고 거쳐 가는 것: 결산 그림 값(app/api/diary/recap-image) · 코드로 받아 오는 작품 정보(app/api/diary/work). 저장하는 것이 바뀌면 여기도 고친다
export default function PrivacyPage() {
  return (
    <LegalDoc
      title="개인정보처리방침"
      effective={PRIVACY_EFFECTIVE_DATE}
      intro={
        <>
          <p>
            뮤즈닷컴(www.mustock.kr)은 {OPERATOR}이 운영하는 <strong className="text-foreground">비상업 학습용 프로젝트</strong>로, 영화·뮤지컬·연극
            모의투자 <strong className="text-foreground">뮤즈증권</strong>과 관람 일지 <strong className="text-foreground">뮤즈다이어리</strong>를 제공해요.
            두 서비스는 같은 계정을 쓰며, 이용자의 개인정보를 「개인정보 보호법」에 따라 처리하고 그 내용을 아래와 같이 알려 드려요.
          </p>
        </>
      }
      sections={[
        {
          title: "처리 목적",
          body: (
            <ul>
              <li>회원 식별과 로그인 유지</li>
              <li>모의투자 서비스(뮤즈증권) 제공: 가상 계좌·주문·보유 작품 저장, 출석·흥행 예측·오늘의 미션·포스터 카드</li>
              <li>관람 일지 서비스(뮤즈다이어리) 제공: 관람 기록 저장, 몇 번째 관람인지·작품별·한 해 통계 계산, 연말 결산 그림 만들기</li>
              <li>응원 화환(리본 문구) 등 회원 간 응원 기능</li>
              <li>고객센터 문의·버그 제보 처리와 답변</li>
              <li>시세·화환 순위 조작, 사칭, 도배 등 부정 이용 방지</li>
            </ul>
          ),
        },
        {
          title: "처리하는 개인정보",
          body: (
            <>
              <ul>
                <li>
                  <strong>Google 계정으로 가입:</strong> 이메일 주소, 이름(표시 이름), 프로필 사진 주소, 계정 식별자
                </li>
                <li>
                  <strong>게스트로 가입:</strong> 계정 식별자(무작위로 만든 값)
                </li>
                <li>
                  <strong>이용하면서 생기는 정보:</strong> 가입·마지막 접속 시각, 직접 정한 별명과 올린 프로필 사진, 모의투자 기록(가상 잔고·주문·보유
                  작품·배당·출석·흥행 예측·미션·포스터 카드), 응원 화환과 함께 공개되는 별명·리본 문구, 고객센터 문의 내용과 마지막으로
                  보낸 시각(버그 제보에는 문제가 생긴 화면과 브라우저 정보)
                </li>
                <li>
                  <strong>관람 일지(뮤즈다이어리)에 직접 남긴 정보:</strong> 본 작품, 본 날짜와 회차 시각, 공연장·극장, 좌석, 그날 본 배우, 티켓값, 별점,
                  메모, 고른 감정 태그, 직접 고른 색, 직접 올린 사진, 한 달 다이어리에 붙인 스티커(종류와 위치)와 직접 꾸민 다이어리 제목과 책 색. 남기지 않은 항목은 저장하지 않아요. 관람 일지는{" "}
                  <strong>본인만 볼 수 있고 운영자(관리자)도 볼 수 없어요.</strong>
                </li>
              </ul>
              <p>
                뮤즈증권 작품 화면의 ‘다이어리에 기록’으로 오거나 작품 코드가 있는 기록을 ‘또 기록하기’로 이어 남기면, 그 작품의 출연진 전체를 영화진흥위원회(KOBIS)·예술경영지원센터
                (KOPIS)에서 받아 와요. 이때 누가 기록했는지는 보내지 않아요. 직접 입력으로 남기면 이런 요청 없이 적은 내용 그대로 저장돼요. 연말 결산
                그림을 만들 때는 그림에 들어가는 값(관람 횟수, 작품 제목, 배우 이름, 공연장, 포스터 주소, 넣기로 고른 경우 별명)만 서버로 보내 그림을
                그리고, 보낸 값과 그림은 저장하지 않아요. 좌석·메모·날짜는 그림에 넣지 않아요. 운영 통계로는 누가 남겼는지 없이 전체 기록 수, 다이어리를
                시작한 회원 수, 작품별 기록 수만 더해요.
              </p>
              <p>
                사이트를 운영하는 서버(호스팅)에는 보안과 장애 대응을 위해 접속 IP 주소·접속 시각·브라우저 정보가 기록될 수 있어요. 화면 설정·관심 작품과
                간편 인증(PIN·생체 인증) 설정은 이용자의 기기(브라우저 저장소)에만 저장되고 운영자에게 보내지 않아요.
              </p>
            </>
          ),
        },
        {
          title: "보유 기간과 파기",
          body: (
            <>
              <p>
                개인정보는 회원이 계정을 삭제할 때까지 보유해요. <Link href="/account" className="underline">내 계정</Link> 화면의 「계정 삭제」로
                언제든 직접 지울 수 있고, 삭제하면 계좌·회원 정보, 관람 일지(예매한 공연·올린 사진·다이어리 스티커·다이어리 제목 포함), 작성한 피드 글(달린 댓글 포함)·토론 글·응원 화환·고객센터 문의와 로그인
                계정이 바로 지워져요. 관람 기록은 하나씩 지울 수도 있어요.
              </p>
              <p>
                다만 이름 없이 계정 식별자와 작품·수량만 담긴 거래 기록·흥행 예측 선택(시세와 선택 비율 계산에 쓰여요), 다른 사람 글에 단 댓글과
                좋아요 기록, 고객센터 글 간격을 지키기 위한 마지막 보낸 시각은 남아요. 남은 댓글을 지우고 싶으면 아래 연락처로 요청해 주세요.
              </p>
            </>
          ),
        },
        {
          title: "제3자 제공",
          body: <p>개인정보를 제3자에게 제공하지 않아요. 법령에 따라 수사기관 등이 적법한 절차로 요구하는 경우만 예외예요.</p>,
        },
        {
          title: "처리 위탁과 국외 이전",
          body: (
            <>
              <p>서비스 운영을 위해 아래 클라우드 서비스를 쓰며, 이 과정에서 개인정보가 국외 서버에 저장·처리돼요.</p>
              <ul>
                <li>
                  <strong>Google LLC (미국 등 Google 데이터센터):</strong> 로그인(Firebase Authentication)과 데이터 저장(Cloud Firestore) — 2번의 모든
                  항목
                </li>
                <li>
                  <strong>Vercel Inc. (미국 등):</strong> 웹사이트 호스팅 — 접속 IP·접속 기록·브라우저 정보, 연말 결산 그림을 그릴 때 보낸 값(그리는
                  동안만 처리하고 저장하지 않아요)
                </li>
              </ul>
              <p>
                서비스를 이용할 때마다 암호화된 연결(HTTPS)로 전송되고, 보유 기간은 3번과 같아요. 국외 이전을 원하지 않으면 가입하지 않거나 계정을
                삭제할 수 있지만, 그러면 서비스를 이용할 수 없어요.
              </p>
            </>
          ),
        },
        {
          title: "이용자의 권리",
          body: (
            <p>
              이용자는 언제든 자기 개인정보의 열람·정정·삭제·처리 정지를 요구할 수 있어요. 별명·프로필 사진은{" "}
              <Link href="/account" className="underline">내 계정</Link>에서 바로 고치거나 지울 수 있고, 관람 일지는{" "}
              <Link href="/diary" className="underline">다이어리 책장</Link>의 「기록 내보내기」로 언제든 파일로 받을 수 있어요. 그 밖의 요청은{" "}
              <Link href="/support" className="underline">고객센터</Link>나 {CONTACT_EMAIL} 로 하면 지체 없이 처리해요.
            </p>
          ),
        },
        {
          title: "만 14세 미만 아동",
          body: <p>만 14세 미만은 가입할 수 없어요. 만 14세 미만으로 확인되면 해당 계정과 개인정보를 지워요.</p>,
        },
        {
          title: "안전성 확보 조치",
          body: (
            <ul>
              <li>데이터베이스 보안 규칙으로 본인과 관리자만 개인정보에 접근하게 제한하고, 관람 일지는 본인만 접근</li>
              <li>서버 기능(작품 정보·결산 그림)은 로그인 확인을 거친 요청만 처리</li>
              <li>모든 통신을 HTTPS로 암호화</li>
              <li>관리 권한은 지정한 운영자 계정에만 부여</li>
            </ul>
          ),
        },
        {
          title: "자동 수집 장치",
          body: (
            <p>
              로그인 유지와 화면 설정 저장을 위해 브라우저 저장소(로컬 스토리지·IndexedDB)를 써요. 브라우저 설정에서 지울 수 있지만, 그러면 로그인이
              풀리고 게스트 계정에는 다시 들어갈 수 없어요. 또한 Google 애널리틱스로 방문 기록을 모아요.
            </p>
          ),
        },
        {
          title: "개인정보 보호책임자와 문의",
          body: (
            <p>
              {OPERATOR} · {CONTACT_EMAIL} · <Link href="/support" className="underline">고객센터</Link>
            </p>
          ),
        },
        {
          title: "권익 침해 구제",
          body: (
            <>
              <p>개인정보 침해에 대한 신고·상담은 아래 기관에도 할 수 있어요.</p>
              <ul>
                <li>개인정보침해신고센터: (국번 없이) 118 · privacy.kisa.or.kr</li>
                <li>개인정보분쟁조정위원회: 1833-6972 · www.kopico.go.kr</li>
                <li>대검찰청: (국번 없이) 1301 · www.spo.go.kr</li>
                <li>경찰청: (국번 없이) 182 · ecrm.police.go.kr</li>
              </ul>
            </>
          ),
        },
        {
          title: "방침의 변경",
          body: (
            <>
              <p>이 방침은 {PRIVACY_EFFECTIVE_DATE}부터 시행해요. 내용이 바뀌면 공지사항으로 알려요.</p>
              <p>
                바뀐 점({PRIVACY_EFFECTIVE_DATE}): 수익률 랭킹·업적·관객 레벨과 피드·관객 토론을 없애, 랭킹에 별명·수익률·가상 총자산을 공개하거나
                새 글·댓글을 받지 않아요. 예전에 남은 기록은 계정을 삭제할 때 함께 지워져요. 이전 방침은 2026년 11월 23일부터 시행했어요.
              </p>
            </>
          ),
        },
      ]}
    />
  );
}
