---
name: 뮤즈닷컴
description: 영화·뮤지컬·연극 모의투자 뮤즈증권과 관람 일지 뮤즈다이어리 — 불 꺼진 객석에서 숫자와 포스터만 빛나는 어두운 화면
colors:
  house-dark: "#0a0a0a"
  stage-light: "#ededed"
  usher-gray: "#a1a1aa"
  spotlight-white: "#fafafa"
  up-red: "#f04452"
  down-blue: "#3b8bff"
  buy-red: "#dc2626"
  sell-blue: "#2563eb"
  marquee-amber: "#fbbf24"
  live-green: "#22c55e"
  diary-gold: "#e0b75a"
  ticket-paper: "#17130d"
  diary-paper: "#1b1814"
  shelf-back: "#1f1610"
  shelf-frame: "#3d2a1b"
  shelf-plank: "#9a6d48"
  shelf-plank-face: "#6b4a2f"
  curtain-red: "#991b1b"
  stage-floor: "rgba(120,80,50,0.28)"
  musical-violet: "#9333ea"
  play-teal: "#0d9488"
  film-amber: "#d97706"
  hairline: "rgba(237,237,237,0.10)"
  tint-low: "rgba(237,237,237,0.04)"
  tint-mid: "rgba(237,237,237,0.06)"
typography:
  display:
    fontFamily: "Pretendard Variable, Pretendard, -apple-system, system-ui, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif"
    fontSize: "1.875rem"
    fontWeight: 700
    lineHeight: 1.2
    fontFeature: "tnum"
  headline:
    fontFamily: "Pretendard Variable, Pretendard, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Pretendard Variable, Pretendard, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.4
  body:
    fontFamily: "Pretendard Variable, Pretendard, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Pretendard Variable, Pretendard, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.4
  ticket-numeral:
    fontFamily: "DM Serif Display, Georgia, serif"
    fontSize: "2.625rem"
    fontWeight: 400
    lineHeight: 1
    fontFeature: "tnum"
rounded:
  md: "8px"
  lg: "12px"
  xl: "16px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "28px"
  gutter: "16px"
  gutter-wide: "32px"
components:
  button-primary:
    backgroundColor: "{colors.spotlight-white}"
    textColor: "{colors.house-dark}"
    rounded: "{rounded.full}"
    padding: "10px 20px"
    height: "44px"
  button-buy:
    backgroundColor: "{colors.buy-red}"
    textColor: "#ffffff"
    rounded: "{rounded.lg}"
    padding: "12px 24px"
    height: "48px"
  button-quiet:
    backgroundColor: "{colors.tint-mid}"
    textColor: "{colors.usher-gray}"
    rounded: "{rounded.lg}"
    padding: "6px 12px"
    height: "36px"
  chip:
    backgroundColor: "transparent"
    textColor: "{colors.usher-gray}"
    rounded: "{rounded.full}"
    padding: "2px 8px"
  card:
    backgroundColor: "transparent"
    textColor: "{colors.stage-light}"
    rounded: "{rounded.xl}"
    padding: "16px"
  input:
    backgroundColor: "transparent"
    textColor: "{colors.stage-light}"
    rounded: "{rounded.lg}"
    padding: "10px 12px"
    height: "44px"
  diary-ticket:
    backgroundColor: "{colors.ticket-paper}"
    textColor: "{colors.stage-light}"
    rounded: "{rounded.lg}"
    padding: "14px"
---

# Design System: 뮤즈닷컴

## Overview

**Creative North Star: "불 꺼진 객석의 시세판"**

공연이 시작되기 직전 불이 꺼진 객석을 떠올리면 돼요. 바탕은 거의 검정(house-dark)이고, 그 안에서 빛나는 것은 숫자(가치·수익률·회차)와 포스터뿐이에요. 화면의 대부분은 금융 앱처럼 단정하고 조용한 목록·표·차트로 되어 있고, 극장은 장식이 아니라 몇 개의 소품으로만 나타나요. 첫 방문 때 열리는 붉은 막, 작품 앞에 놓이는 응원 화환과 갈색 무대 바닥, 다이어리의 티켓 꼬리표가 그 소품이에요.

밀도는 증권 쪽이 높고(시세 표, 차트 도구, 주문 창) 다이어리 쪽이 낮아요(티켓 한 장씩). 두 서비스는 같은 어두운 객석을 쓰지만 강조색으로 구별돼요. 증권은 흰 조명과 빨강/파랑 등락, 다이어리는 금빛이에요.

밝은 화면은 없어요. 와인빛·극장풍으로 전체 색을 바꾸는 안과 "오늘의 무대" 같은 큰 첫 화면은 시도했다가 되돌렸어요.

**Key Characteristics:**
- 거의 검정 바탕 하나, 밝은 테마 없음 (다크 고정)
- 숫자는 모두 고정폭 숫자(tabular-nums), 오르면 빨강·내리면 파랑 (한국 증권 관례)
- 그림자 대신 얇은 테두리와 살짝 밝은 바탕으로 구분
- 극장 소품(막·화환·무대 바닥·티켓)은 그 기능이 있는 자리에만
- 한국어 화면: 낱말 중간에서 줄을 바꾸지 않음(word-break: keep-all)
- 폰에서 누르는 곳은 모두 44px 이상

## Colors

거의 검정 객석 위에 흰 조명 하나와 등락 두 색, 그리고 서비스·소품별로 정해진 몇 가지 색만 써요.

### Primary
- **Spotlight White** (`spotlight-white`): 가장 중요한 행동 버튼 하나(시작하기, 기록 시작하기, 등록)의 바탕. 한 화면에 하나만 도드라져요.
- **Up Red / Down Blue** (`up-red`, `down-blue`): 가치가 오르면 빨강, 내리면 파랑. 등락 숫자·화살표·차트 선에만 써요. 어두운 바탕에서 작은 글자도 대비 4.5:1을 넘도록 밝게 잡은 값이에요.
- **Buy Red / Sell Blue** (`buy-red`, `sell-blue`): '투자하기'·'투자금 회수' 버튼과 주문 막대. 등락 글자보다 진해요(버튼 바탕용).

### Secondary
- **Diary Gold** (`diary-gold`): 뮤즈다이어리 전용. 티켓의 분야·공연장 글자, 절취선, 허브의 다이어리 카드 아이콘, 결산 그림 바탕 빛.
- **Ticket Paper** (`ticket-paper`): 다이어리 티켓 한 장의 따뜻한 검정 종이. 공유·결산 그림(PNG)의 바탕은 #2b2213 → ticket-paper → house-dark 그러데이션이에요.
- **Diary Paper** (`diary-paper`): 한 달 다이어리의 짙은 갱지(옅은 줄 rgba(237,237,237,0.055)). 티켓 종이보다 한 톤 밝아서 붙인 티켓이 종이 위에 떠 보여요.
- **Shelf Wood** (`shelf-back`·`shelf-frame`·`shelf-plank`·`shelf-plank-face`): 다이어리 책장의 뒤판·기둥·선반 윗모서리·선반 앞면. 책장에만 써요.
- **Book Colors**: 책장의 책 색 10개(다홍 #c9604f · 살구 #e8a87c · 금빛 #e0b75a · 크림 #f0dfb4 · 올리브 #b5b26a · 세이지 #8fb39a · 청록 #5f9e94 · 하늘 #7fa7c9 · 라벤더 #a493cf · 장미 #d4949a). 어두운 책장에서도 밝게 보이는 색. 책등 이름표는 늘 크림 종이(#f4efe6)에 짙은 글자라 어떤 책 색에서도 읽혀요. 책등 아래 작은 글(연도·장 수)은 책 색 위에 바로 놓여서, 짙은 잉크(#17130d)와 크림(#f4efe6) 중 그 책 색과 대비가 큰 쪽을 써요(notebook.ts inkOn — 10색 모두 4.5:1 이상, 시험으로 지켜요). 책갈피 리본은 다홍과 그 그늘(#a8463a). 스티커 테두리 음영(#d49a1c·#a96a71)은 별·하트 손그림 획에만.
- **Diary Personal Colors**: 기록마다 고르는 점 색 7개(금빛 #e0b75a · 살구 #e8a87c · 장미 #d4949a · 올리브 #b5b26a · 세이지 #8fb39a · 모래 #c9b79c · 밤색 #b08463). 금빛과 어울리는 차분한 따뜻한 색만 — 시세 빨강·파랑과 분야 색은 넣지 않아요. 달력·목록의 점에만 쓰고 제목 글자는 늘 stage-light.

### Tertiary
- **Curtain Red** (`curtain-red`): 첫 방문 막과 R석 카드 테두리의 붉은 줄무늬(실제로는 #7f1d1d·#991b1b·#b91c1c 세 줄).
- **Stage Floor** (`stage-floor`): 응원 화환이 놓이는 갈색 무대 바닥(아래 38% 띠).
- **Category** (`musical-violet`, `play-teal`, `film-amber`): 분야 표시 점·포스터 없는 칸의 바탕. 화면 강조색으로 쓰지 않아요.
- **Marquee Amber** (`marquee-amber`): 곧 닥치는 날짜(D-n), 별점, 1위 숫자, VIP석, 이벤트 화면의 강조(선물·달력 아이콘, 출석 도장, 예측 마감 시각, 고른 답, 보상 금액).
- **Live Green** (`live-green`): 실제 데이터 표시('실제' 배지), 실시간 점, 성공·완료(출석 완료 알림, 예측 적중).

### Neutral
- **House Dark** (`house-dark`): 모든 화면의 바탕.
- **Stage Light** (`stage-light`): 본문 글자.
- **Usher Gray** (`usher-gray`): 보조 글자(설명, 단위, 시각).
- **Hairline** (`hairline`): 카드·구분선 테두리(글자색 10%).
- **Tint Low / Mid** (`tint-low`, `tint-mid`): 조용한 버튼·빈 상태·선택된 탭의 바탕(글자색 4~8%).

### Named Rules
**The One Spotlight Rule.** 흰 바탕 버튼은 한 화면(한 덩어리)에 하나뿐이에요. 나머지 행동은 조용한 버튼(tint-mid)이나 글자 링크로 둬요. 그래서 머리글 '로그인'은 테두리만 있는 조용한 버튼이에요(화면마다 시작하기·기록 시작하기·투자하기 같은 자기 주 버튼이 있어요). 펼친 다이어리의 흰 버튼은 빈 장의 '여기에 쓰기'이고, 위 '기록하기'는 금빛 테두리, 폰 하단 탭의 기록(+)은 금빛 바탕이에요.

**The Market Colors Rule.** 빨강과 파랑은 등락과 매수·매도만 뜻해요. 경고·장식·선택·성공 표시에 쓰지 않아요(오류 글자 danger는 up-red와 같은 값이지만 등락 옆에 두지 않아요). 예외는 증권 로고·첫 방문의 붉은 막(curtain-red, 극장 상징)과 알림 개수 점뿐이에요. 허브의 증권 카드는 흰 조명 색(stage-light)이고, 이벤트 화면은 marquee-amber와 live-green으로 칠해요.

**The Gold Belongs to the Diary Rule.** 금빛(diary-gold)은 뮤즈다이어리에서만 써요. 증권 화면에서 특별함을 표시할 때는 marquee-amber(VIP석, 1위)를 써요.

## Typography

**Body Font:** Pretendard Variable (with -apple-system, Apple SD Gothic Neo, Malgun Gothic)
**Numeral Font:** DM Serif Display — 다이어리 티켓의 회차·날짜 숫자에만
**Diary Title Fonts:** 고운바탕(제목 꾸미기 '명조')·나눔손글씨 펜(제목 꾸미기 '손글씨', 기록 장의 메모 22px) — 뮤즈다이어리에서만, 미리 받지 않고 그 글꼴을 쓰는 화면에서 쓴 글자 묶음만 받아요(app/lib/fonts.ts). 손글씨는 같은 크기에서 작게 그려져서 책등에서는 5px 크게(16~18px) 써요.

**Character:** 한 가지 산세리프로 전부 쓰고 굵기와 크기로만 위계를 나눠요. 세리프는 티켓 꼬리표의 숫자에만 나와서, 그 숫자가 인쇄된 표처럼 보여요.

### Hierarchy
- **Display** (700, 30px, 1.2, 고정폭 숫자): 작품 화면의 현재 가치, 내 계좌 총자산.
- **Headline** (700, 24px, 1.3, -0.025em): 페이지 제목(h1) — 피드, 내 계좌, 뮤즈다이어리.
- **Title** (700, 18px, 1.4): 구역 제목(막 오른 작품, 응원 화환 순위)과 작품 제목.
- **Body** (400, 14px, 1.5): 목록·설명·주문 창. 긴 설명은 16px까지.
- **Label** (500, 12px): 배지·단위·보조 설명. 가장 작은 글자는 11px(티켓 꼬리표, 리본 문구)이고 그보다 작게 쓰지 않아요.
- **Ticket Numeral** (DM Serif Display 400, 42px / 작은 티켓 34px / 티켓북 한 장 56px): 회차 숫자. 날짜는 같은 글꼴 14px, 꼬리표의 예매 D-day 26px, 달력 큰 날짜 44px.
- **사이 크기** (위 단계 사이에 정해 둔 것만): 15px 페이지 설명(h1 아래)·안내 글 본문, 13px 칩·작은 표의 값, 17px 티켓 제목. 새 크기를 만들지 말고 이 안에서 골라요.
- **정해 둔 큰 크기** (한 곳씩만): 로고 글자 26px, 손글씨 메모 22px, 다이어리 결산 큰 숫자 44px(달력 큰 날짜와 같은 값).

### Named Rules
**The Tabular Numbers Rule.** 가치·수익률·수량·날짜처럼 줄 맞춰 읽는 숫자는 모두 고정폭 숫자(tabular-nums)로 써요.

**The Keep-All Rule.** 한국어 낱말은 중간에서 끊지 않아요. "D-2", "R석 기회"처럼 붙어 읽혀야 하는 묶음은 줄바꿈 금지(whitespace-nowrap)로 감싸요.

## Layout

- **본문 폭:** 일반 화면 최대 1152px(가운데), 증권 홈 최대 1600px, 다이어리 최대 768px. 좌우 여백은 폰 16px, 넓은 화면 32px.
- **배치 기준은 화면 폭이 아니라 본문 폭이에요.** 넓은 화면 오른쪽의 사이드 탭(56px, 펼치면 +320px)을 열면 본문이 좁아지므로 컨테이너 쿼리(@container, page-md 768px ~ page-3xl 1744px)로 다시 배치해요.
- **리듬:** 묶음 안 간격 8~12px, 구역 사이 28~32px. 제목 위 여백이 아래보다 커요.
- **포스터 줄:** 옆으로 넘기는 한 줄. 폰에서는 화면 끝까지 넘겨 다음 포스터가 살짝 보이고, 마우스는 양옆 화살표나 끌어서 넘겨요. 넘치는 쪽 끝은 흐리게(mask) 처리해요.
- **폰:** 아래 탭 막대(증권 홈·둘러보기·피드·내 계좌·더보기 / 다이어리는 내 일지·달력·기록·작품별·더보기)와, 작품 화면에서는 '현재 가치 · 투자하기' 고정 막대가 엄지 자리에 있어요.

## Elevation & Depth

그림자를 거의 쓰지 않는 평평한 화면이에요. 깊이는 바탕 밝기(tint-low → tint-mid)와 얇은 테두리(hairline)로 나타내요. 위에 뜨는 것(바텀 시트, 포스터 줄 화살표, 알림)만 그림자를 써요.

### Shadow Vocabulary
- **Floating control** (`box-shadow: 0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)`): 포스터 줄 양옆 화살표 같은 떠 있는 버튼.
- **VIP glow** (`box-shadow: 0 0 18px rgb(251 191 36 / 0.3)`): VIP석 카드 테두리의 금빛 번짐. 이 카드에만.
- **Wreath on poster** (`filter: drop-shadow(0 2px 3px rgb(0 0 0 / 0.6))`): 포스터 위에 서 있는 작은 화환이 포스터에서 떨어져 보이게.

### Named Rules
**The Flat House Rule.** 카드와 목록은 그림자 없이 테두리와 바탕 밝기로만 구분해요. 그림자는 화면 위에 실제로 떠 있는 것에만 써요.

## Shapes

- **모서리:** 버튼·입력칸·작은 칸 12px(rounded-xl), 카드·시트·큰 묶음 16px(rounded-2xl), 썸네일 8px(rounded-lg), 배지·알약 버튼·칩 완전 둥글게(rounded-full).
- **포스터:** 2:3 비율 그대로, 잘라내지 않아요. 포스터가 없으면 뮤즈증권은 분야 색 바탕에 제목 첫 글자, 뮤즈다이어리는 분야 손그림 포스터(Picture-Diary Layer 참고, 글자 없음)예요.
- **티켓:** 오른쪽 꼬리표 앞에 위아래 반지름 8px 펀치 홈(mask로 뚫음)과 금빛 점선 절취선.
- **화환:** 직접 그린 SVG(꽃 원·가운데·리본·받침대). 작은 화환 흰색, 꽃 화환 분홍, 금빛 화환 금색.

## Components

### Buttons
단정하고 조용하게. 한 덩어리에 도드라지는 버튼은 하나예요.
- **Primary:** 흰 바탕·검정 글자, 알약 모양(시작하기, 첫 글 쓰기) 또는 12px 모서리(기록 시작하기). 마우스를 올리면 살짝 투명해져요(opacity 0.9).
- **Buy:** 진한 빨강 바탕·흰 글자, 12px 모서리, 48px 높이('투자하기', 주문 막대). 회수는 같은 모양에 진한 파랑.
- **Quiet:** 글자색 6% 바탕·회색 글자·12px 모서리·36px 높이(비교, 관심, 알림, 일지에 기록). 올리면 바탕 10%, 글자 밝게.
- **Text link:** 회색 글자, 올리면 밑줄(작품 둘러보기, 막 오른 작품 둘러보기).
- **Focus:** 모든 버튼·링크는 2px 흰 테두리(outline)로 키보드 위치를 보여요.
- **Touch:** 폰(pointer: coarse)에서는 보이는 크기가 작아도 누르는 영역을 44px로 넓혀요(hit-44 유틸리티, ::after).

### Chips
- **Style:** 투명 바탕·얇은 테두리(글자색 15%)·12px 글자·알약 모양('개막 87일째', '누적 관객 29만 명').
- **State:** 실제 데이터는 초록 테두리·초록 글자('최근 7일 예매 1위 · 실제'), 곧 닥치는 날짜는 호박색 바탕 15%·호박색 글자('개막 D-4').

### Cards / Containers
- **Corner Style:** 16px.
- **Background:** 투명 또는 글자색 3~4%.
- **Shadow Strategy:** 없음(The Flat House Rule).
- **Border:** 글자색 10% 1px.
- **Internal Padding:** 16px(폰) ~ 20px.

### Inputs / Fields
- **Style:** 투명 바탕, 글자색 15% 테두리, 12px 모서리, 16px 글자(폰 확대 방지).
- **Focus:** 테두리가 글자색 40%로 밝아져요.
- **Error:** 입력칸 아래 빨간 글자 한 줄(role=alert)로 무엇이 문제이고 어떻게 고치는지.

### Navigation
- **맨 위 구역 탭:** 뮤즈닷컴·증권·다이어리 알약 탭. 지금 구역은 글자색 8% 바탕. 고객센터·이용 안내처럼 같이 쓰는 화면에서는 직전에 쓰던 서비스 구역을 그대로 보여 줘요(구역 탭·머리글·폰 아래 탭 모두).
- **머리글:** 서비스 로고, 넓은 화면은 글자 메뉴와 검색창, 오른쪽 끝에 테두리만 있는 '로그인' 알약(The One Spotlight Rule).
- **폰 아래 탭:** 아이콘+글자 5칸. 지금 칸은 흰 글자·굵게.
- **작품 메뉴 탭:** 글자 탭, 지금 탭은 글자색 8% 바탕·12px 모서리. 폰에서 넘치면 옆으로 넘기고, 지금 탭이 보이게 미리 넘겨 둬요.

### Diary Ticket (Signature)
뮤즈다이어리의 기록 한 장. 따뜻한 검정 종이(ticket-paper), 12px 모서리, 왼쪽 본문(금빛 분야·공연장 → 포스터 → 제목·캐스트·좌석·별점 → 기울인 메모)과 오른쪽 84px 꼬리표(세리프 회차 숫자 42px, '회차', 날짜, 요일·시각)를 금빛 점선 절취선이 나눠요. 위아래 펀치 홈은 mask로 뚫고, 초점 테두리가 잘리지 않게 mask는 안쪽 상자에만 걸어요. 첫 관람도 '1회차'로 보여요.

### Wreath Stage (Signature)
응원 화환이 놓이는 자리. 갈색 무대 바닥 띠 위에 화환 SVG가 크기별(작은 44 / 꽃 56 / 금빛 70px)로 늘어서요. 증권 홈에서는 1위 포스터 양옆으로 늘어선 로비가 되고, 화환이 적으면(1위 3개 미만이고 순위 1편) 한 줄로 줄어요. 포스터 줄에서는 포스터 오른쪽 아래에 작은 화환이 최대 3개 서요.

### Poster Card (Signature)
수집 카드의 좌석 등급은 테두리로 구별해요. A석 어두운 회색, S석 은빛 그라데이션, R석 붉은 막 줄무늬, VIP석 금빛 그라데이션과 금빛 번짐. 별 개수(★~★★★★)는 이름표 안에 있어요.

### Picture-Diary Layer (그림일기 층)
뮤즈다이어리에만 있는 손그림 층. 어른 관객의 관극 그림일기처럼 크레용·분필로 그린 그림을 **감정이 생기는 순간과 빈 자리**에만 조금 얹어요. 티켓 세계(따뜻한 검정 종이·금빛·세리프 숫자)가 주인공이고, 그림일기는 그 옆의 보조예요.
- **쓰는 곳:** 로그인 전 소개의 작은 보조 그림(예시 티켓 아래, 240px 이하), 빈 화면(첫 기록·빈 달), 저장 직후 기념 도장 순간의 아이 그림, 안내 글 목록 아이콘, 달력(검은 도화지 판·분필 줄·오늘 동그라미·별/하트 스티커), 포스터·사진이 없는 작품의 포스터 칸(분야마다 2장 — 뮤지컬 막·마이크, 연극 가면·빈 의자, 영화 필름·스크린. 같은 작품은 늘 같은 모습: 그림 2장 × 좌우 뒤집기로 분야마다 4가지, 테두리는 분야·내 색. 그림 위에 글자를 얹지 않아요 — 포스터를 쓰는 곳마다 제목이 바로 옆에 있어요. 빈 자리를 채우는 그림이라 티켓 안에서는 이 칸만).
- **안 쓰는 곳:** 티켓 본문과 꼬리표(포스터 칸 말고), 숫자(회차·날짜·가치), 기록 창의 입력 칸, 공유 그림(PNG)의 포스터 칸 말고 다른 곳 — 티켓 그림은 티켓북 한 면처럼 도화지 판·금빛 사진 모서리에 끼운 티켓이고, 포스터가 없으면 화면과 같은 손그림 포스터(assets/recap/poster-*.jpg), 증권 화면. 진짜 포스터를 손그림으로 다시 그리지 않아요(권리).
- **화자:** 어른 관객("퇴근하고 친구랑…"). 아이 말투(엄마랑·배우 언니)는 쓰지 않아요.
- **색:** 사이트·다이어리 색 안에서만 — 오늘 표시는 금빛 크레용(빨강은 The Market Colors Rule 대로 등락에만), 별 스티커 marquee-amber, 하트 스티커 다이어리 장미(#d4949a), 분필 줄은 stage-light 16%. 달력 판은 #1a1814 종이에 종이 결, 그림자 없이 hairline 테두리(The Flat House Rule).
- **만드는 법:** 그림은 assets/diary-doodle 의 원본(Rough.js·개구 글꼴)에서 미리 구운 webp, 작은 선은 미리 뽑은 SVG path(app/diary/doodles.tsx). 사이트는 그림 라이브러리를 받지 않고, 그림 속 글씨(개구 글꼴)도 그림에 구워 넣어요. 화면 글자의 손글씨 글꼴(나눔손글씨 펜)은 다이어리 제목 꾸밈·메모에서만 받아요(위 Typography). 그림은 꾸밈이라 alt="" 이고 뜻은 화면 글로 말해요(첫 화면 그림만 장면 설명 alt).

## Do's and Don'ts

### Do:
- **Do** 바탕은 항상 house-dark 하나로 두고, 구분은 hairline 테두리와 tint 바탕으로 해요.
- **Do** 등락은 up-red / down-blue, 매수·매도 버튼은 buy-red / sell-blue로만 칠해요.
- **Do** 숫자는 tabular-nums로, 가장 작은 글자는 11px 이상으로 써요.
- **Do** 폰에서 누르는 곳은 모두 44px 이상(hit-44)으로 만들어요.
- **Do** 극장 소품(막, 화환, 무대 바닥, 티켓)은 그 기능이 있는 자리에만 써요.
- **Do** 로그인 전 화면은 '예시' 표시를 단 예시(예시 계좌, 예시 앨범, 예시 티켓)로 무엇을 받는지 보여 줘요.

### Don't:
- **Don't** 밝은 테마나 와인빛·극장풍 전체 색 바꾸기를 넣지 않아요(시도했다가 되돌린 안이에요).
- **Don't** 화면 전체를 차지하는 큰 첫 화면 연출("오늘의 무대" 같은)을 넣지 않아요.
- **Don't** 빨강·파랑을 경고나 장식에 쓰지 않아요.
- **Don't** 금빛(diary-gold)을 증권 화면에 쓰지 않아요.
- **Don't** 카드·목록에 그림자를 주지 않아요.
- **Don't** 모의 글·가짜 활동으로 빈 화면을 채우지 않아요. 비었으면 실제 활동(화환 리본 등)이나 다음 할 일을 보여 줘요.
- **Don't** 포스터를 잘라 내거나 비율을 바꾸지 않아요.
