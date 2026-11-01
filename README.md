# 뮤즈증권 (www.mustock.kr)

영화·뮤지컬·연극을 주식처럼 사고파는 모의투자 사이트예요.
작품 목록은 서버가 KOBIS(영화)·KOPIS(공연) 순위로 만들고, 시세는 모든 브라우저가 같은 계산식(`app/lib/sim.ts`)으로 각자 계산해요.
회원 계좌·랭킹·피드 글은 Firebase(Auth + Firestore)에 저장해요.

Next.js 16(이 저장소의 Next 는 바뀐 점이 많아요. 코드를 고치기 전에 `node_modules/next/dist/docs/` 를 보세요) · React 19 · Tailwind v4 · Recharts.

## 실행

Node 24 이상이 필요해요 (테스트가 TypeScript 를 Node 로 바로 실행해요).

```bash
npm install
npm run dev     # http://localhost:3000
npm test        # 계좌 원장·시세 조작 상한 테스트
npm run test:rules  # 보안 규칙 확인 (규칙을 게시한 뒤, 실제 Firebase 프로젝트에서)
npm run lint
npm run build   # 배포와 같은 빌드
```

## 환경 변수 (`.env.local`)

키가 하나도 없어도 켜지기는 해요. 다만 그때는 **샘플 작품으로만** 돌고, 로그인·계좌 저장이 꺼져요.
"왜 샘플 작품만 보이지?" 싶으면 먼저 아래 값을 확인하세요. 값을 바꾼 뒤에는 개발 서버를 껐다 켜야 해요.

| 이름 | 쓰는 곳 | 없으면 |
| --- | --- | --- |
| `NEXT_PUBLIC_FIREBASE_API_KEY` · `_AUTH_DOMAIN` · `_PROJECT_ID` · `_APP_ID` | 로그인, 계좌·랭킹·피드 저장 (Firebase 콘솔 → 프로젝트 설정 → 웹 앱) | 로그인·저장 없음 |
| `NEXT_PUBLIC_ADMIN_EMAILS` | 관리자 메뉴를 보일 Google 계정 (쉼표로 여러 개) | 관리자 메뉴 없음 |
| `KOBIS_API_KEY` | 영화 박스오피스 | 영화 없음 |
| `KOPIS_API_KEY` | 뮤지컬·연극 예매 순위 | 공연 없음 |
| `TMDB_API_KEY` | 개봉 예정 영화·포스터 | 개봉 예정 영화 일부 없음 |
| `NAVER_CLIENT_ID` · `NAVER_CLIENT_SECRET` | 작품 뉴스, 뉴스 호재·악재 효과 | 뉴스 없음 |
| `SITE_URL` | 사이트 주소 (sitemap·RSS·검색 정보). 기본 `https://www.mustock.kr` | 기본값 |

키는 `.env.local`(로컬)과 Vercel 환경 변수(배포)에만 두세요. 저장소·채팅에 붙여 넣지 마세요.

### 외부 API 주의

- **KOBIS 는 키 하나에 하루 3,000번**까지예요. 로컬 개발에는 배포와 다른 **개발용 키**를 쓰세요. 같은 키를 쓰면 개발하다 배포 사이트의 영화가 사라질 수 있어요.
- **KOPIS 는 동시에 3건 이상 보내면 거절**해요. 요청은 `app/lib/fetch-limit.ts` 로 줄 세워 보내요.
- 순위를 일부라도 못 받으면 서버는 그 목록을 저장하지 않고 직전 목록을 계속 써요. 6시간 넘게 이어지면 일부만 받은 목록을 저장해요 (`app/lib/live.ts`).

## Firestore 보안 규칙

데이터 보호는 전부 `firestore.rules` 가 맡아요 (Firebase 설정값은 브라우저에 그대로 실리는 공개 값이에요).
규칙을 고치면 **Firebase 콘솔 → Firestore Database → 규칙** 에 파일 내용을 붙여 넣고 **게시**해야 적용돼요.
관리자를 바꿀 때는 규칙의 `isAdmin()` 메일 목록과 `NEXT_PUBLIC_ADMIN_EMAILS` 를 함께 바꾸세요.
게시한 뒤에는 `npm run test:rules` 로 규칙이 의도대로 막고 여는지 확인하세요. 실제 프로젝트에 게스트 계정 2개를 만들어 40여 가지를 시험하고 모두 지워요(고객센터 1분 간격 기록 하나만 남아요).

## 배포

`main` 에 푸시하면 Vercel 이 배포해요. 빌드 중에는 외부 API 를 부르지 않아요. 작품 목록은 첫 요청 때 만들어 1시간 저장해요.

## 폴더

- `app/lib/` — 시세 계산(`sim.ts`), 계좌 원장(`orders.ts`), 작품 목록(`live*.ts`), 회원 거래·공시 효과(`impact.ts`), Firebase 연동
- `app/api/` — 작품 목록, 뉴스, 흥행 예측 문제, 관리자 API
- `app/admin/` — 관리자 화면 (회원·랭킹·글·상장·고객센터)
