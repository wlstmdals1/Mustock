// 주식 용어 → 컬쳐 용어 사전. 화면 문구는 여기서 가져와 한곳에서 관리한다.
// 처음 투자하는 사람도 이해할 수 있도록 대중적인 문화 용어를 쓰고,
// 주식에 익숙한 사람을 위해 원래 용어(stock)를 툴팁으로 함께 보여준다.

export interface TermDef {
  label: string; // 화면에 쓰는 컬쳐 용어
  stock: string; // 대응하는 주식 용어
  desc: string; // 한 줄 설명
}

export const TERMS = {
  listing: {
    label: "작품",
    stock: "종목",
    desc: "투자할 수 있는 뮤지컬·연극·영화 한 편이에요.",
  },
  market: {
    label: "작품 시장",
    stock: "시세판",
    desc: "모든 작품의 지금 가치와 흥행 등락을 한눈에 보는 곳이에요.",
  },
  opening: {
    label: "개봉·개막",
    stock: "상장",
    desc: "작품이 거래를 시작하는 것. 영화는 개봉, 공연은 개막이라고 불러요.",
  },
  closing: {
    label: "최종 막",
    stock: "상장폐지",
    desc: "상영·공연을 마친 작품이 정해진 기간 뒤 거래를 끝내는 것이에요. 가진 지분은 마지막 가치로 자동 정산돼요.",
  },
  buy: {
    label: "투자하기",
    stock: "매수",
    desc: "작품의 지분을 사서 흥행에 함께 올라타는 것이에요.",
  },
  sell: {
    label: "투자금 회수",
    stock: "매도",
    desc: "가지고 있던 지분을 팔아 현금으로 돌려받는 것이에요.",
  },
  filled: {
    label: "투자 완료",
    stock: "체결",
    desc: "주문이 실제로 처리되어 거래가 끝난 상태예요.",
  },
  price: {
    label: "현재 가치",
    stock: "현재가",
    desc: "작품 지분 1주를 지금 사고팔 수 있는 가격이에요.",
  },
  prevClose: {
    label: "어제 마감 가치",
    stock: "전일 종가",
    desc: "어제 거래가 끝났을 때의 가치. 오늘의 흥행 등락은 이 값과 비교해요.",
  },
  change: {
    label: "흥행 등락",
    stock: "등락률",
    desc: "어제 마감 가치와 비교해 얼마나 오르거나 내렸는지 보여줘요.",
  },
  volume: {
    label: "거래 규모",
    stock: "거래대금",
    desc: "오늘 이 작품에 오간 투자금의 합계예요. 시세를 만드는 자동(모의) 거래가 대부분이고, 회원이 실제로 사고판 거래는 '왜 이 가치?'에 따로 세어요.",
  },
  book: {
    label: "대기 주문",
    stock: "호가",
    desc: "가격마다 투자·회수하려고 기다리는 주문이에요. 가격을 누르면 그 가격으로 주문할 수 있어요.",
  },
  askQty: {
    label: "회수 대기",
    stock: "매도 잔량",
    desc: "그 가격에 팔려고(투자금 회수) 기다리는 지분 수예요.",
  },
  bidQty: {
    label: "투자 대기",
    stock: "매수 잔량",
    desc: "그 가격에 사려고(투자) 기다리는 지분 수예요.",
  },
  tradePrice: {
    label: "거래 가치",
    stock: "체결가",
    desc: "실제로 거래가 이뤄진 가격이에요.",
  },
  prevDiff: {
    label: "어제보다",
    stock: "전일비",
    desc: "어제 마감 가치보다 얼마나 오르거나 내렸는지예요.",
  },
  tradeQty: {
    label: "거래 수량",
    stock: "체결량",
    desc: "그 거래에서 오간 지분 수예요.",
  },
  pressure: {
    label: "객석 반응",
    stock: "체결강도",
    desc: "최근 거래 중 오른 거래와 내린 거래의 비율이에요. 100%보다 크면 사려는 사람이, 작으면 팔려는 사람이 더 많아요.",
  },
  index: {
    label: "뮤즈증권 지수",
    stock: "종합 지수",
    desc: "전체 작품의 흥행 등락을 평균 낸 값이에요. 시장 분위기를 보여줘요.",
  },
  shares: {
    label: "총 발행 지분",
    stock: "상장 주식 수",
    desc: "이 작품에 투자할 수 있도록 나눠 놓은 지분의 전체 수예요.",
  },
  ticker: {
    label: "작품 코드",
    stock: "티커(종목 코드)",
    desc: "작품을 짧게 부르는 고유 코드예요.",
  },
  cash: {
    label: "투자 가능 금액",
    stock: "예수금",
    desc: "지금 바로 작품에 투자할 수 있는 가상 현금이에요.",
  },
  holdings: {
    label: "투자한 작품",
    stock: "보유 종목",
    desc: "내가 지분을 가지고 있는 작품 목록이에요.",
  },
  avg: {
    label: "평균 투자가",
    stock: "평균 단가(평단)",
    desc: "여러 번 나눠 투자했을 때 1주당 평균으로 낸 금액이에요.",
  },
  evalValue: {
    label: "작품 투자 가치",
    stock: "주식 평가액",
    desc: "가지고 있는 지분을 지금 가치로 계산한 금액이에요.",
  },
  pl: {
    label: "예상 수익",
    stock: "평가손익",
    desc: "지금 회수하면 얻거나 잃게 될 금액이에요.",
  },
  portfolio: {
    label: "내 계좌",
    stock: "포트폴리오",
    desc: "내 전체 자산과 투자한 작품을 모아 보는 곳이에요.",
  },
  dividend: {
    label: "흥행 보너스",
    stock: "배당금",
    desc: "누적 관객 돌파·박스오피스 1위 같은 흥행 공시가 나오면, 그때 지분을 가진 회원이 1주당 정해진 금액을 받아요.",
  },
  ipo: {
    label: "사전 예매",
    stock: "공모주 청약",
    desc: "개봉·개막 전에 예매가로 미리 신청해 두면, 개봉·개막일에 신청한 만큼(몰리면 나눠서) 지분을 받아요.",
  },
  ipoPrice: {
    label: "예매가",
    stock: "공모가",
    desc: "사전 예매로 지분을 받는 가격이에요. 개봉·개막 뒤 가치는 흥행에 따라 오르거나 내려요.",
  },
  stopOrder: {
    label: "예약 주문",
    stock: "조건주문(스톱 주문)",
    desc: "가치가 정한 가격 이상·이하가 되면 자동으로 투자하거나 회수하는 주문이에요. 돈·지분을 미리 묶어 두지 않아요.",
  },
  priceAlert: {
    label: "가격 알림",
    stock: "목표가 알림",
    desc: "가치가 정한 가격에 닿으면 한 번 알려 줘요. 주문은 하지 않아요.",
  },
} satisfies Record<string, TermDef>;

export type TermKey = keyof typeof TERMS;

