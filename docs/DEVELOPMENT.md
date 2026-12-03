# 뮤즈닷컴 개발 안내

영화·뮤지컬·연극을 즐기는 두 가지 서비스를 한 계정으로 쓰는 사이트예요.

- **뮤즈증권**: 작품을 주식처럼 사고파는 모의투자. 작품 목록은 서버가 KOBIS(영화)·KOPIS(공연) 순위로 만들고, 시세는 모든 브라우저가 같은 계산식(`app/lib/sim.ts`)으로 각자 계산해요.
- **뮤즈다이어리**: 본 작품을 날짜·회차·캐스트·좌석과 함께 남기는 관람 일지. 한 달에 한 권인 다이어리로 써요(첫 장 달력 · 기록마다 스크랩한 티켓 한 장 · 빈 장에 바로 쓰기 · 뒷장 이달 작품별·결산 · 스티커 꾸미기 · 지난 다이어리는 책장). n회차·연말 결산 그림·CSV 가져오기·내보내기도 있어요.

회원 계좌·응원 화환·관람 일지는 Firebase(Auth + Firestore)에 저장해요. 사이트 소개는 저장소 첫 화면의 [README](../README.md)에 있어요.

Next.js 16(이 저장소의 Next 는 바뀐 점이 많아요. 코드를 고치기 전에 `node_modules/next/dist/docs/` 를 보세요) · React 19 · Tailwind v4 · Recharts.

## 화면 구조

맨 위 구역 탭(`app/components/SectionBar.tsx`)으로 세 구역을 오가요. 구역마다 로고 이름·머리글 메뉴·폰 하단 탭 바가 바뀌어요 (`app/lib/section.ts` 가 주소로 구역을 정해요).

| 구역 | 주소 | 비고 |
| --- | --- | --- |
| 뮤즈닷컴 | `/` (두 서비스로 들어가는 첫 화면) | 두 서비스가 같이 쓰는 화면도 여기: `/account` `/login` `/notices` `/support` `/guide` `/terms` `/privacy` `/admin` (화면의 구역 탭·머리글·아래 탭은 직전에 쓰던 서비스를 따른다 — section.ts useSection) |
| 뮤즈증권 | `/stock` (증권 첫 화면), `/listing/…` (차트·주문, 기본 정보·투자 지표·뉴스·공시·응원 화환 탭) `/portfolio` `/news` `/wreaths` (화환 순위) `/events`, `/explore` (머리글 검색 결과로만) | 오른쪽 사이드 탭은 이 구역에만 있어요 |
| 뮤즈다이어리 | `/diary` (한 달 다이어리·책장, `app/diary/Notebook.tsx`), `/diary/recap`, `/diary-guide` (안내 글). 옛 `/diary/calendar`·`works`·`book` 은 `/diary` 로 영구 이동(next.config.ts) | 화면들이 `app/diary/DiaryShell.tsx` 를 같이 써요 (로그인 확인·기록 불러오기). 다이어리는 기록 칸(`EntrySheet inline`)을 장 안에 펼치고, 연말 결산 화면은 시트로 |

없앤 화면의 옛 주소는 `next.config.ts` 가 넘겨요: `/feed` → `/stock`, `/listing/:id/talk` → 응원 화환 탭, `/ranking` → `/wreaths`, `/compare` → `/stock`.

두 서비스는 **링크로만 이어져 있어요** (보상 없음). 작품 화면의 '일지에 기록' → `/diary?record=제목&kind=show|movie` (다이어리의 빈 장에 그 작품이 채워진 기록 칸이 펼쳐져요).

## 실행

Node 24 이상이 필요해요 (테스트가 TypeScript 를 Node 로 바로 실행해요).

```bash
npm install
npm run dev     # http://localhost:3000
npm test        # 계좌 원장·시세 조작 상한·관람 일지 계산·CSV·결산 그림 값·호출 횟수 제한 테스트
npm run test:rules  # 보안 규칙 확인 (규칙을 게시한 뒤, 실제 Firebase 프로젝트에서)
npm run lint
npm run build   # 배포와 같은 빌드
```

## 환경 변수 (`.env.local`)

키가 하나도 없어도 켜지기는 해요. 다만 그때는 **샘플 작품으로만** 돌고, 로그인·계좌·일지 저장이 꺼져요.
"왜 샘플 작품만 보이지?" 싶으면 먼저 아래 값을 확인하세요. 값을 바꾼 뒤에는 개발 서버를 껐다 켜야 해요.

| 이름 | 쓰는 곳 | 없으면 |
| --- | --- | --- |
| `NEXT_PUBLIC_FIREBASE_API_KEY` · `_AUTH_DOMAIN` · `_PROJECT_ID` · `_APP_ID` | 로그인, 계좌·응원 화환·관람 일지 저장 (Firebase 콘솔 → 프로젝트 설정 → 웹 앱). 서버의 로그인 토큰 확인(`app/lib/admin-server.ts`)도 PROJECT_ID 를 써요 | 로그인·저장 없음 |
| `NEXT_PUBLIC_ADMIN_EMAILS` | 관리자 메뉴를 보일 Google 계정 (쉼표로 여러 개) | 관리자 메뉴 없음 |
| `SUPPORT_MAIL_URL` | 고객 글이 고객센터에 올라오면 관리자 Gmail 로 알림 — 관리자 Google 계정에 배포한 Apps Script 웹 앱 주소 (설치 방법은 `scripts/support-mail.gs` 맨 위). 관리자 화면 🔔 알림은 이 값 없이도 떠요 | 메일 알림 없음 |
| `KOBIS_API_KEY` | 영화 박스오피스, 다이어리 영화 출연진 | 영화 없음 |
| `KOPIS_API_KEY` | 뮤지컬·연극 예매 순위, 다이어리 공연 출연진 | 공연 없음 |
| `TMDB_API_KEY` | 개봉 예정 영화·포스터 (다이어리 영화 포스터 포함) | 개봉 예정 영화 일부·영화 포스터 없음 |
| `NAVER_CLIENT_ID` · `NAVER_CLIENT_SECRET` | 작품 뉴스, 뉴스 호재·악재 효과 | 뉴스 없음 |
| `SITE_URL` | 사이트 주소 (sitemap·RSS·검색 정보). 기본 `https://www.mustock.kr` | 기본값 |

키는 `.env.local`(로컬)과 Vercel 환경 변수(배포)에만 두세요. 저장소·채팅에 붙여 넣지 마세요.
화면만 확인할 때는 키를 비우고 띄우면 외부 API 를 부르지 않아요 (Bash: `KOBIS_API_KEY= KOPIS_API_KEY= TMDB_API_KEY= NAVER_CLIENT_ID= NAVER_CLIENT_SECRET= npx next dev`). PowerShell 의 `$env:KEY=''` 는 변수를 지워 버려서 `.env.local` 의 진짜 키를 읽으니 쓰지 마세요.

### 외부 API 주의

- **KOBIS 는 키 하나에 하루 3,000번**까지예요. 로컬 개발에는 배포와 다른 **개발용 키**를 쓰세요. 같은 키를 쓰면 개발하다 배포 사이트의 영화가 사라질 수 있어요.
- 뮤즈증권과 뮤즈다이어리가 **같은 KOBIS·KOPIS 키를 나눠 써요.** 다이어리는 작품 이름으로 찾지 않고(직접 입력하거나 뮤즈증권에서 가져온 작품만 기록), 고른 작품의 출연진만 받아요. 그 API(`app/api/diary/work`)는 호출 횟수를 제한해요 (`app/lib/rate-limit.ts` — 서버 인스턴스 메모리 기준이라 완벽하지 않아요). 작품 정보는 하루 저장해요.
- **KOPIS 는 동시에 3건 이상 보내면 거절**해요. 요청은 `app/lib/fetch-limit.ts` 로 줄 세워 보내요.
- 순위를 일부라도 못 받으면 서버는 그 목록을 저장하지 않고 직전 목록을 계속 써요. 6시간 넘게 이어지면 일부만 받은 목록을 저장해요 (`app/lib/live.ts`).

## Firestore 데이터

권한은 전부 `firestore.rules` 가 정해요. 주요 컬렉션:

| 경로 | 내용 | 읽기 / 쓰기 |
| --- | --- | --- |
| `users/{uid}` | 이름·로그인 방식·마지막 접속·프로필 사진 | 본인·관리자 / 본인 |
| `portfolios/{uid}` | 모의투자 계좌 원장 (잔고·보유·주문·포스터 카드·미션·보낸 화환). 예전 레벨·칭호·가격 알림 값이 남아 있을 수 있지만 읽지 않아요 | 본인·관리자 / 본인·관리자 |
| `wreaths` | 응원 화환 (작품·보낸 사람 별명·종류·리본 문구) | 누구나 / Google 로그인 회원이 본인 이름으로 |
| `trades`, `ipo`, `picks` | 실거래·사전 예매(청약)·흥행 예측 | 누구나 / 본인 (게스트는 못 써요) |
| `support`, `supportLimits`, `notices`, `manual` | 고객센터·공지·직접 상장 | 규칙 참고 |
| `posts`, `talks`, `rankings` | **없앤 기능**(피드·관객 토론·수익률 랭킹)의 예전 기록 | 새로 쓰기 막힘. 글은 읽기·지우기만(관리자 글 관리), 랭킹은 지우기만 |
| `users/{uid}/diary/{id}` | **관람 기록** (작품·날짜·회차·공연장·좌석·캐스트·티켓값·별점·메모) | **본인만 / 본인만 — 관리자도 못 봐요** (약관·개인정보처리방침에 약속) |
| `users/{uid}/diaryNotebooks/{YYYY-MM}` | 한 달 다이어리에 붙인 스티커 (종류·장·위치·기울기, 최대 80개)와 꾸민 제목 (`title` 20자 · `titleStyle` plain·serif·tape·stamp · `titleColor` 다이어리 색). 둘은 합쳐 쓰기(merge)라 서로 지우지 않아요. 다이어리 자체는 기록 날짜로 정해져 저장하지 않아요 (`notebook.ts`, `diary.ts useNotebooks`) | 본인만 / 본인만 |
| `users/{uid}/diaryBooks/{id}` | 내가 만든 다이어리: 이름 · 채우는 방법(rule 조건 / pick 직접 담기) · 조건(분야·작품 workKey·배우·기간) · 담은 기록 id(최대 500) · 꾸밈(스티커·제목 모양·색·책 색). 기록은 복사하지 않아요 (`notebook.ts` cleanBook·bookEntries, `diary.ts` useCustomBooks) | 본인만 / 본인만 |
| `users/{uid}/diaryMeta/started` | 다이어리를 시작했다는 빈 표시 (회원 수를 한 번만 세려고) | 본인 / 본인이 한 번만 만들고, 지울 수 없음 |
| `diaryStats/global` | 익명 누적 통계: 남긴 기록 수·시작한 회원 수 | 관리자 / 새 기록을 만드는 같은 묶음에서만 +1 |
| `diaryWorks/{분야_빈칸과 /를 뺀 제목}` | 작품별 익명 누적 기록 수 | 관리자 / 새 기록의 제목·분야와 같을 때만 +1 |

익명 통계는 지운 기록을 빼지 않는 **누적 값**이에요. 통계 저장이 막혀도(규칙 게시 전 등) 기록은 따로 저장돼요 (`app/lib/diary.ts` `addEntry`).
계정을 지우면 `app/lib/delete-account.ts` 가 계좌·회원 정보·관람 일지·응원 화환과 예전 랭킹 기록·글을 지워요 (`diaryMeta/started` 빈 표시는 남아요).

## Firestore 보안 규칙

데이터 보호는 전부 `firestore.rules` 가 맡아요 (Firebase 설정값은 브라우저에 그대로 실리는 공개 값이에요).
규칙을 고치면 **Firebase 콘솔 → Firestore Database → 규칙** 에 파일 내용을 붙여 넣고 **게시**해야 적용돼요.

- **규칙과 코드를 같이 바꿨으면 규칙을 먼저 게시하세요.** 새 코드가 쓰는 값을 예전 규칙이 거절하면 그 기능이 막혀요 (다이어리 통계는 막혀도 기록은 저장돼요).
- 관리자를 바꿀 때는 규칙의 `isAdmin()` 메일 목록과 `NEXT_PUBLIC_ADMIN_EMAILS` 를 함께 바꾸세요.
- 게시한 뒤에는 `npm run test:rules` 로 규칙이 의도대로 막고 여는지 확인하세요. 실제 프로젝트에 게스트 계정 2개를 만들어 30여 가지(없앤 기능의 쓰기가 막혔는지도)를 시험하고 지워요. 남는 것: 고객센터 1분 간격 기록 하나, 다이어리 '시작함' 빈 표시 하나 (둘 다 지울 수 없게 막아 둔 문서예요). 다이어리 통계 숫자를 실제로 올리는 경우는 시험하지 않아요 (지울 수 없는 누적 값이라).

## 약관·개인정보처리방침

- 저장하거나 서버로 보내는 정보가 바뀌면 `app/privacy/page.tsx`(처리하는 정보·보유·위탁)와 `app/terms/page.tsx` 를 같이 고쳐요.
- 내용을 바꾸면 시행일(`app/lib/legal.ts` 의 `EFFECTIVE_DATE` = 이용약관, `PRIVACY_EFFECTIVE_DATE` = 개인정보처리방침)과 문서 끝 '바뀐 점'을 고치고, 관리자 화면에서 **공지사항**으로 알려요.

## 주문 체결

회원끼리 주문을 맞붙이지 않는 모의 시장이에요. 가치는 시세 계산식(`sim.ts`)이 정하고, 주문은 그 가치 둘레의 호가를 먹으며 바로 체결돼요.

- **호가**(`book.ts`): 지금 가치를 가운데 두고 위로 팔려는 물량, 아래로 사려는 물량을 호가 단위(`orders.ts` `priceStep`) 간격으로 10칸씩 놓아요. 칸마다 물량은 '작품 + 4초 틱 번호'로 정해져 모든 화면이 같은 호가를 봐요. 한 칸 물량 크기는 `LEVEL_WON`(지금 120만 원)으로 정해요.
- **체결**(`market.tsx` `placeOrder`): 시장가 주문은 가까운 칸부터 먹은 평균 가격(`walk`)으로 원장에 정산해요. 첫 칸이 지금 가치라 작은 주문은 그대로예요. 먹은 물량은 그 틱 동안 호가에서 빠져요(`bookUseRef`) — 나눠서 연달아 사도 호가를 피하지 못하게.
- **상한가·하한가**(`sim.ts` `limitBand`): 어제 마감 대비 ±30%. 시세 계산 세 곳(`simulateToday`·`advance`·`priceNow`)에서 같이 막고, 호가도 그 밖에는 놓지 않아요.
- **단타비용**(`orders.ts` `shortFee`): 마지막으로 산 시각(`Holding.boughtAt`)부터 1시간 안에 회수하면 회수 금액의 0.1%. 지정가·예약 회수도 같은 정산(`settle`)을 거쳐요.
- **봇 투자자**(`bots.ts`, 화면은 `components/BotFlow.tsx`): '봇'이라고 밝힌 모의 투자자 8명. 거래는 오늘 분봉의 분마다 35% 확률로 한 건씩, 화환은 날마다 봇마다 반쯤 — 모두 '작품(또는 날) + 시각'으로 정해져 모든 화면이 같고 서버에 저장하지 않아요. 가치·최종 막 판단·회원 거래 소식·회원 화환 순위에는 넣지 않아요. 봇 소식(`bot-` id)은 서버 소식 목록에서 빼요(`news.ts`).
- **회원 거래 소식**(`trade-news.ts`): 서버가 작품 목록을 만들 때(`live.ts`) 최근 회원 체결로 '큰손 매수·매도'·'회원 거래 급증' 공시를 붙여요. 가치 영향은 0(`impact.ts` `KIND_SHOCK`).

## 배포

`main` 에 푸시하면 Vercel 이 배포해요. 빌드 중에는 외부 API 를 부르지 않아요. 작품 목록은 첫 요청 때 만들어 1시간 저장해요.
배포가 끝났는지는 운영 사이트를 다시 읽어 확인할 수 있어요 (예: `curl -s https://www.mustock.kr/ | grep -o '<title>[^<]*'`).

## 폴더

- `app/lib/` — 시세 계산(`sim.ts`, 상한가·하한가 ±30% 포함), 호가와 호가를 먹는 체결(`book.ts`), 계좌 원장(`orders.ts`, 단타비용 포함), 회원 거래 소식(`trade-news.ts`), 봇 투자자(`bots.ts`), 작품 목록(`live*.ts`), 회원 거래·공시 효과(`impact.ts`), 오늘의 미션(`game.ts`), 포스터 카드(`cards.ts`), 응원 화환(`wreath-core.ts`·`wreaths.ts`), 구역(`section.ts`), Firebase 연동
  - 관람 일지: 저장·불러오기·통계(`diary.ts`), 계산(`diary-stats.ts` — n회차·요약·작품별·캐스트 조합·연말 결산), CSV(`diary-export.ts`), 결산 그림 값(`diary-recap.ts`)·그리기(`recap-image.tsx`)
- `app/api/` — 작품 목록, 뉴스, 흥행 예측 문제, 관리자 API, 수익 자랑 그림(`api/stock/`), 다이어리 출연진·결산 그림(`api/diary/`)
- `app/listing/[id]/` — 작품 화면 (머리글 `ListingShell.tsx`, 차트·주문 `page.tsx`, 왜 이 가치? `WhyCard.tsx`)
- `app/diary/` — 뮤즈다이어리 화면 (한 달 다이어리·책장 `Notebook.tsx`, 스티커 그림 `stickers.tsx`, 제목 꾸미기 `cover.tsx`, 나무 책장·책 뽑기 `bookshelf.tsx`, 내가 만든 다이어리 만들기·설정 `book-sheet.tsx`, 뒷장 캐스트 조합·회전문 도장판 `work-cast.tsx`, 연말 결산, 기록 칸 `EntrySheet.tsx`). 다이어리 계산(달마다 묶기·스티커 걸러 내기)은 `app/lib/notebook.ts`
- `app/admin/` — 관리자 화면 (회원·예전 글·공시·상장·고객센터·다이어리 익명 통계)
- `assets/og/` — 링크 미리보기 그림용 로고, `assets/recap/` — 결산 그림용 Pretendard 글꼴 (SIL OFL, `OFL.txt`)
- `brand/` — 뮤즈닷컴 로고 원본·사용 안내 (`brand/사용안내.md`)
- `scripts/rules-check.mjs` — 보안 규칙 시험 (`npm run test:rules`)
