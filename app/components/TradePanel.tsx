"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { X } from "lucide-react";
import { useBeginner, useMarket, type Order } from "@/app/lib/market";
import { useAuth } from "@/app/lib/auth-context";
import { groupDigits, signed, won } from "@/app/lib/format";
import { SHORT_MS, shortFee, type Side } from "@/app/lib/orders";
import { maxBuy, walk, type Book, type Level } from "@/app/lib/book";
import { TERMS } from "@/app/lib/terms";
import { Term } from "./Term";
import { signClass } from "./ChangeBadge";
import { PendingTicket, TearOverlay } from "./FillTicket";
import { Sheet } from "./Sheet";
import { BotFlowBars } from "./BotFlow";

type Unit = "qty" | "amount";

// 폰 주문 창 숫자 키패드 (넓은 화면 주문 열에는 없다)
const KEYPAD = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "00", "0", "⌫"];
const QTY_CAP = 1_000_000; // 키패드로 넣을 수 있는 최대 수량
const AMOUNT_CAP = 10_000_000_000; // 최대 금액(원)

// 첫 주문 안내: 처음 온 사람(로그인 전·첫 주문 전)에게 이 브라우저에서 한 번만 (건너뛰거나 끝까지 보면 다시 안 나온다)
const GUIDE_KEY = "mustock.order-guide";
const GUIDE_EVENT = "mustock:order-guide";
function useGuideSeen(): [boolean, () => void] {
  const seen = useSyncExternalStore(
    (cb) => {
      window.addEventListener(GUIDE_EVENT, cb);
      return () => window.removeEventListener(GUIDE_EVENT, cb);
    },
    () => {
      try {
        return localStorage.getItem(GUIDE_KEY) !== null;
      } catch {
        return true; // 저장소를 못 쓰면 안내를 띄우지 않는다 (닫아도 다시 나오지 않게)
      }
    },
    () => true
  );
  const done = () => {
    try {
      localStorage.setItem(GUIDE_KEY, "1");
    } catch {}
    window.dispatchEvent(new Event(GUIDE_EVENT));
  };
  return [seen, done];
}

const SIDE_STYLE: Record<Side, { text: string; bg: string; label: string; verb: string }> = {
  buy: { text: "text-up", bg: "bg-red-600", label: TERMS.buy.label, verb: "투자" },
  sell: { text: "text-down", bg: "bg-blue-600", label: TERMS.sell.label, verb: "회수" },
};

const parseNum = (s: string) => Number(s.replace(/[^\d]/g, "")) || 0;

// 토스식 간편 주문: 지금 가치로 '몇 주'만 정하고 아래 '투자하기 | 회수하기' 중 하나를 누르면 바로 거래된다.
// 가격 지정(지정가)·예약·빠른 주문은 뺐다 — 처음 온 사람에게 고를 것이 많았다. 이미 걸어 둔 가격 지정 주문은 아래 '대기 중인 주문'·주문 내역에서 취소할 수 있다
export function TradePanel({
  id,
  initialSide = "buy",
  onClose,
  embedded = false,
  simple = false,
  onMore,
  onLess,
  controls,
}: {
  id: string;
  initialSide?: Side;
  onClose?: () => void; // 하단 시트로 열렸을 때 닫기
  embedded?: boolean; // 주문 방식 탭 안에 들어갈 때는 테두리 없이
  simple?: boolean; // 처음 보는 사람: 수량만 (금액으로는 '다른 주문 방식'에서)
  onMore?: () => void; // simple 일 때 '다른 주문 방식 보기' (폰 주문 창)
  onLess?: () => void; // 처음 보는 사람이 펼친 뒤 '간단히 보기'로 되돌리기
  controls?: ReactNode; // 제목 줄 오른쪽 버튼
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { listings, lives, cash, holdings, orders, sellable, placeOrder, cancelOrder, bookFor } = useMarket();
  const { user, requestUnlock } = useAuth();

  const [side, setSide] = useState<Side>(initialSide);
  const [unit, setUnit] = useState<Unit>("qty");
  const [qty, setQty] = useState(embedded ? 1 : 0); // 폰 주문 창은 비워 두고 키패드로 넣는다
  const [amountText, setAmountText] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [msg, setMsg] = useState<string | null>(null); // 주문이 안 된 까닭 (완료 글씨는 띄우지 않는다)
  const [torn, setTorn] = useState<Order | null>(null); // 방금 회수 체결된 표 (전체 화면으로 꼬리표가 뜯긴다)
  const [showBook, setShowBook] = useState(false); // 호가창 펼치기
  const beginner = useBeginner();
  const [guideSeen, guideDone] = useGuideSeen();
  const [guideStep, setGuideStep] = useState(0);

  const listing = listings.find((l) => l.id === id);
  const live = lives[id];
  if (!listing || !live) return null;

  const price = live.price;
  const holding = holdings[id];
  const guide = beginner && !guideSeen ? guideStep : -1; // 첫 주문 안내 단계 (0: 수량, 1: 버튼, -1: 없음)
  const st = SIDE_STYLE[side]; // 확인 창·결과 문구는 누른 쪽으로
  // 호가: 투자는 팔려는 쪽(asks)을, 회수는 사려는 쪽(bids)을 가까운 칸부터 먹는다 (book.ts) — 작은 주문은 지금 가치 그대로, 큰 주문은 평균 가격이 불리
  const book = bookFor(id) ?? { asks: [{ price, qty: 0 }], bids: [{ price, qty: 0 }] };
  const buyFill = walk(book.asks, qty);
  const sellFill = walk(book.bids, qty);
  const buyMax = user ? maxBuy(book.asks, cash) : 0;
  const sellMax = user ? sellable(id) : 0;
  const slideMax = Math.max(buyMax, sellMax);
  const total = buyFill.total;
  // 단타비용: 마지막으로 산 지 1시간 안에 회수하면 회수 금액의 0.5% (orders.ts). '지금'은 마지막 체결 시각으로 (그리는 중에 시계를 읽지 않게)
  const nowish = live.trades[live.trades.length - 1]?.at ?? live.since ?? 0;
  const sellFee = shortFee(holding, sellFill.total, nowish);
  // 산 지 1시간이 안 됐으면 회수하기 버튼에 '단타비용' 딱지 (누르기 전에 알 수 있게)
  const shortWindow = holding?.boughtAt !== undefined && nowish - holding.boughtAt < SHORT_MS;
  const sellPl = holding ? (sellFill.avg - holding.avg) * qty - sellFee : 0;
  // 버튼마다 지금 못 누르는 까닭 (로그인 전에는 누르면 로그인으로 가서 없다)
  const why = (s: Side): string | null =>
    !user
      ? null
      : qty < 1
        ? "수량을 정해 주세요"
        : s === "buy"
          ? qty > buyMax
            ? "투자 가능 금액이 부족해요"
            : null
          : sellMax === 0
            ? "가진 지분이 없어요"
            : qty > sellMax
              ? `회수할 수 있는 지분은 ${groupDigits(sellMax)}주예요`
              : null;

  const myOrders = orders.filter((o) => o.listingId === id);
  const openOrders = myOrders.filter((o) => o.status === "open");
  const recentFills = myOrders.filter((o) => o.status === "filled").slice(0, 3);

  function changeQty(n: number) {
    const q = Math.max(0, Math.floor(n));
    setQty(q);
    if (unit === "amount") setAmountText(q ? groupDigits(walk(book.asks, q).total) : "");
    setMsg(null);
  }

  // 폰 주문 창의 숫자 키패드: 수량(또는 금액) 끝에 숫자를 붙이거나 한 자리 지운다
  function press(key: string) {
    const cur = unit === "qty" ? qty : parseNum(amountText);
    const next = Math.min(key === "⌫" ? Math.floor(cur / 10) : Number(`${cur || ""}${key}`), unit === "qty" ? QTY_CAP : AMOUNT_CAP);
    if (unit === "qty") return changeQty(next);
    setAmountText(next ? groupDigits(next) : "");
    setQty(maxBuy(book.asks, next));
    setMsg(null);
  }

  // 1단계: 로그인 확인 → 누른 쪽(투자·회수)으로 확인 시트
  function review(s: Side) {
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }
    if (why(s)) return;
    setSide(s);
    setMsg(null);
    setConfirming(true);
  }

  // 2단계: 간편 인증 → 주문
  async function submit() {
    if (!(await requestUnlock())) return;
    const r = placeOrder({ listingId: id, side, type: "market", qty });
    setConfirming(false);
    if (!r.ok || !r.order) {
      setMsg(r.error ?? "주문하지 못했어요. 잠시 후 다시 시도해 주세요.");
      return;
    }
    const o = r.order;
    // 다음 주문을 위해 수량만 되돌린다. 완료 글씨는 띄우지 않는다 — 넓은 화면 주문 열은 잔고·슬라이더가 바로 바뀌고,
    // 폰 주문 창(onClose)은 바로 닫는다. 회수는 표가 뜯기는 연출(이 창 안에 그린다)을 다 본 뒤에 닫는다
    setQty(1);
    setAmountText("");
    if (o.status === "filled" && o.side === "sell") setTorn(o);
    else onClose?.();
  }

  return (
    <div className={`relative flex flex-col bg-background ${embedded ? "" : "rounded-2xl border border-foreground/10"}`}>
      {/* 제목 한 줄 (투자·회수는 아래 두 버튼으로 고른다). 넓은 화면 주문 열에서는 현재 가치까지 이 줄에 (왜 이 가치?와 함께 스크롤 없이 보이게) */}
      <div className={`flex items-center gap-2 border-b border-foreground/10 ${onClose ? "sticky top-0 z-10 rounded-t-2xl bg-background" : ""}`}>
        <span className={`px-4 font-bold ${embedded ? "py-2.5 [@media(max-height:699px)]:py-2 roomy:px-5 roomy:py-4 roomy:text-lg" : "py-3.5"}`}>주문하기</span>
        {embedded && (
          <span className="ml-auto mr-1 text-xs text-muted roomy:mr-3 roomy:text-sm">
            <Term k="price" align="right" /> <span className="text-sm font-semibold tabular-nums text-foreground roomy:text-base">{won(price)}</span>
          </span>
        )}
        {controls && <span className={`flex items-center pr-2 ${embedded ? "" : "ml-auto"}`}>{controls}</span>}
        {onClose && (
          <button type="button" onClick={onClose} aria-label="주문 닫기" className="ml-auto px-4 text-muted hover:text-foreground focus-visible:-outline-offset-2">
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* 넓은 화면 주문 열(embedded): 높이가 낮으면(700px 미만) 여백을 줄여 왜 이 가치?와 함께 스크롤 없이,
          주문하기만 남는 넓은 본문(roomy, globals.css)에서는 글씨·칸·버튼을 크게 */}
      <div className={`flex flex-col p-4 ${embedded ? "gap-2.5 [@media(max-height:699px)]:gap-2 [@media(max-height:699px)]:py-3 roomy:gap-5 roomy:p-5" : "gap-4"}`}>
        {/* 얼마에: 한 줄 (지금 가치로만 거래한다). 넓은 화면은 제목 줄에 */}
        {!embedded && (
          <p className="text-sm text-muted">
            <Term k="price" align="left" /> <span className="font-semibold tabular-nums text-foreground">{won(price)}</span>부터 바로 거래돼요 · 많이 사고팔면 호가를 따라 값이 달라져요
          </p>
        )}

        {guide >= 0 && (
          <div role="dialog" aria-label="처음 주문 안내" className="rounded-xl border border-amber-400/50 bg-amber-400/10 p-3 text-sm">
            <p className="text-xs font-semibold tabular-nums text-amber-400">{guide + 1} / 2</p>
            <p className="mt-0.5 font-bold">{guide === 0 ? "몇 주 할지 정해요" : "투자하기 · 회수하기를 눌러요"}</p>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              {guide === 0
                ? "숫자를 넣거나 −·+, 슬라이더, 10%~최대 버튼으로 정해요. '호가'를 누르면 칸마다 쌓인 물량을 볼 수 있어요."
                : "투자하기는 사고 회수하기는 팔아요. 누르면 확인 창이 떠요. 지금 가치로 바로 거래되고, 한 번에 많이 사면 호가를 따라 조금 비싸져요. 산 지 1시간 안에 회수하면 단타비용 0.5%가 빠져요."}
            </p>
            <div className="mt-2 flex justify-end gap-1">
              {guide === 0 && (
                <button type="button" onClick={guideDone} className="hit-44 h-9 rounded-lg px-3 text-xs text-muted hover:text-foreground">
                  건너뛰기
                </button>
              )}
              <button
                type="button"
                onClick={() => (guide === 0 ? setGuideStep(1) : guideDone())}
                className="hit-44 h-9 rounded-lg bg-amber-400 px-3 text-xs font-bold text-black hover:opacity-90"
              >
                {guide === 0 ? "다음" : "알겠어요"}
              </button>
            </div>
          </div>
        )}

        <BookBalance book={book} />
        <BotFlowBars listingId={id} live={live} />

        {/* 몇 주 */}
        <div>
          <div className={`mb-1 flex items-center justify-between text-sm ${embedded ? "roomy:mb-2 roomy:text-base" : ""}`}>
            <span className="font-semibold">몇 주</span>
            <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowBook((v) => !v)}
              aria-expanded={showBook}
              className={`hit-44 rounded-lg px-2.5 py-1.5 text-xs ${showBook ? "bg-foreground/[0.12] font-semibold" : "bg-foreground/[0.05] text-muted hover:text-foreground"} ${embedded ? "roomy:text-sm" : ""}`}
            >
              호가
            </button>
            <div className={`flex rounded-lg bg-foreground/[0.05] p-0.5 text-xs ${simple ? "hidden" : ""} ${embedded ? "roomy:text-sm" : ""}`}>
              {(["qty", "amount"] as Unit[]).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => {
                    setUnit(u);
                    setAmountText(qty ? groupDigits(buyFill.total) : "");
                  }}
                  className={`hit-44 rounded-md px-2.5 py-1.5 ${unit === u ? "bg-background font-semibold shadow-sm ring-1 ring-foreground/25" : "text-muted"}`}
                >
                  {u === "qty" ? "수량" : "금액"}
                </button>
              ))}
            </div>
            </div>
          </div>
          {/* 입력칸: 수량(또는 금액) 줄 + 테두리 안 아래에 투자 가능·최대·회수 가능 */}
          <div
            className={`rounded-xl border border-foreground/15 has-[input:focus]:outline-2 has-[input:focus]:outline-offset-2 has-[input:focus]:outline-accent ${guide === 0 ? "ring-2 ring-amber-400" : ""}`}
          >
          {unit === "qty" ? (
            <div className="flex items-center">
              <button type="button" onClick={() => changeQty(qty - 1)} aria-label="수량 감소" className={`hit-44 px-3 py-2 text-muted hover:text-foreground ${embedded ? "roomy:px-5 roomy:text-xl" : ""}`}>
                −
              </button>
              <input
                inputMode={embedded ? "numeric" : "none"}
                value={qty || ""}
                placeholder="0"
                onChange={(e) => changeQty(parseNum(e.target.value))}
                aria-label="수량"
                className={`w-full bg-transparent py-2 text-center font-semibold tabular-nums outline-none ${embedded ? "roomy:py-3.5 roomy:text-xl" : ""}`}
              />
              <span className={`pr-1 text-sm text-muted ${embedded ? "roomy:text-base" : ""}`}>주</span>
              <button type="button" onClick={() => changeQty(qty + 1)} aria-label="수량 증가" className={`hit-44 px-3 py-2 text-muted hover:text-foreground ${embedded ? "roomy:px-5 roomy:text-xl" : ""}`}>
                +
              </button>
            </div>
          ) : (
            <div className="flex items-center px-3">
              <input
                inputMode={embedded ? "numeric" : "none"}
                value={amountText}
                placeholder="0"
                onChange={(e) => {
                  const a = parseNum(e.target.value);
                  setAmountText(a ? groupDigits(a) : "");
                  setQty(maxBuy(book.asks, a));
                  setMsg(null);
                }}
                aria-label="금액"
                className={`w-full bg-transparent py-2 text-right font-semibold tabular-nums outline-none ${embedded ? "roomy:py-3.5 roomy:text-xl" : ""}`}
              />
              <span className="pl-1 text-sm text-muted">원</span>
              <span className="ml-2 shrink-0 text-sm tabular-nums text-muted">→ {qty}주</span>
            </div>
          )}
          {user && (
            <p className={`flex flex-wrap justify-between gap-x-3 px-3 pb-1.5 text-[11px] text-muted ${embedded ? "roomy:pb-2 roomy:text-xs" : ""}`}>
              <span>
                투자 가능 <span className="tabular-nums text-foreground">{won(cash)}</span> · 최대 <span className="tabular-nums text-foreground">{groupDigits(buyMax)}주</span>
              </span>
              <span>
                회수 가능 <span className="tabular-nums text-foreground">{groupDigits(sellMax)}주</span>
              </span>
            </p>
          )}
          </div>

          {/* 수량 슬라이더: 투자 최대와 회수 가능 중 큰 쪽까지 (두 버튼이 같은 수량을 쓴다 — 넘친 쪽 버튼은 까닭과 함께 꺼진다).
              폰 주문 창은 키패드와 10%~최대 버튼이 대신한다 (주문 버튼이 화면 아래로 밀리지 않게) */}
          {embedded && slideMax >= 1 && (
            <input
              type="range"
              min={0}
              max={slideMax}
              step={1}
              value={Math.min(qty, slideMax)}
              onChange={(e) => changeQty(Number(e.target.value))}
              aria-label="수량 슬라이더"
              aria-valuetext={`${qty}주`}
              className={`mt-2 h-6 w-full accent-foreground ${embedded ? "[@media(max-height:699px)]:mt-1 [@media(max-height:699px)]:h-5 roomy:mt-3" : ""}`}
            />
          )}
          {/* 빠른 수량: 슬라이더와 같은 범위(투자 최대와 회수 가능 중 큰 쪽)의 10·25·50%·최대 */}
          {slideMax >= 1 && (
            <div className="mt-1.5 grid grid-cols-4 gap-1.5">
              {[10, 25, 50, 100].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => changeQty(Math.max(1, Math.floor((slideMax * pct) / 100)))}
                  aria-label={pct === 100 ? `최대 ${slideMax}주` : `가능한 수량의 ${pct}%`}
                  className={`h-8 rounded-lg bg-foreground/[0.06] text-xs font-semibold tabular-nums hover:bg-foreground/[0.1] pointer-coarse:h-10 ${embedded ? "roomy:h-9 roomy:text-sm" : ""}`}
                >
                  {pct === 100 ? "최대" : `${pct}%`}
                </button>
              ))}
            </div>
          )}
          {!embedded && (
            <div className="mt-2 grid grid-cols-3 gap-1" role="group" aria-label="숫자 키패드">
              {KEYPAD.map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => press(k)}
                  aria-label={k === "⌫" ? "한 자리 지우기" : undefined}
                  className="h-11 rounded-xl text-lg font-semibold tabular-nums hover:bg-foreground/[0.06] active:bg-foreground/[0.1]"
                >
                  {k}
                </button>
              ))}
            </div>
          )}
          {showBook && <BookLadder book={book} qty={qty} />}
        </div>

        {/* 요약 (수수료는 단타비용만 — 산 지 1시간 안에 회수할 때) */}
        <dl className={`flex flex-col gap-1.5 text-sm ${embedded ? "roomy:gap-2 roomy:text-base" : "border-t border-foreground/10 pt-3"}`}>
          <Row label="예상 금액">
            <span className="font-bold">{won(total)}</span>
          </Row>
          {/* 호가를 여러 칸 먹는 큰 주문: 평균 가격이 지금 가치보다 불리해진다는 걸 숫자로 */}
          {buyFill.used > 1 && (
            <Row label={`투자 평균 · 호가 ${buyFill.used}칸`}>
              1주 {won(buyFill.avg)} <span className="text-xs text-up">(+{(((buyFill.avg - price) / price) * 100).toFixed(2)}%)</span>
            </Row>
          )}
          {holding && qty > 0 && sellFee > 0 && (
            <Row label={<Term k="shortFee" align="left" />}>
              <span className="text-danger">−{won(sellFee)}</span>
            </Row>
          )}
          {holding && qty > 0 && (
            <Row label={`회수하면 ${TERMS.pl.label}`}>
              <span className={signClass(sellPl)}>{signed(sellPl)}원</span>
            </Row>
          )}
          {!embedded && !sellFee && <Row label="수수료">0원 · 1시간 안에 회수할 때만 단타비용</Row>}
        </dl>

        {/* 탭 안(창 높이가 모자라 스크롤될 때)에서는 주문 버튼이 늘 아래에 보이게 붙여 둔다 */}
        <div
          className={
            embedded
              ? "sticky bottom-0 z-[1] -mx-4 flex flex-col bg-background px-4 pb-1 roomy:-mx-5 roomy:px-5 before:pointer-events-none before:absolute before:inset-x-0 before:-top-6 before:h-6 before:bg-gradient-to-t before:from-background before:to-transparent"
              : "contents"
          }
        >
          {/* 투자하기 | 회수하기 나란히 (폰 아래 주문 막대와 같은 순서·색). 못 누르면 까닭을 버튼 아래에 */}
          <div className={`grid grid-cols-2 gap-2 rounded-xl ${guide === 1 ? "ring-2 ring-amber-400 ring-offset-2 ring-offset-background" : ""}`}>
            {(["buy", "sell"] as Side[]).map((s) => {
              const reason = why(s);
              return (
                <div key={s} className="flex flex-col">
                  <button
                    type="button"
                    onClick={() => review(s)}
                    disabled={Boolean(reason)}
                    aria-describedby={reason ? `why-${s}-${id}` : undefined}
                    title={s === "sell" && shortWindow ? "산 지 1시간이 안 돼서 지금 회수하면 회수 금액의 0.5%가 단타비용으로 빠져요" : undefined}
                    className={`relative rounded-xl font-bold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40 ${embedded ? "py-3 roomy:py-4 roomy:text-lg" : "py-3.5"} ${SIDE_STYLE[s].bg}`}
                  >
                    {s === "sell" && shortWindow && (
                      <span className="absolute -top-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-amber-400 px-1.5 py-px text-[10px] font-bold text-black">
                        단타비용<span className="sr-only"> 0.5% (산 지 1시간 안)</span>
                      </span>
                    )}
                    {s === "buy" ? "투자하기" : "회수하기"}
                  </button>
                  {reason && qty > 0 && (
                    <span id={`why-${s}-${id}`} className="mt-1 text-center text-xs text-muted">
                      {reason}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
          {!user && !embedded && <p className="mt-1.5 text-center text-xs text-muted">누르면 로그인 화면으로 가요</p>}
        </div>

        {msg && (
          // 주문이 안 됐으면 바로 읽어 주고(alert) 오류 색으로
          <p role="alert" className="text-center text-sm font-medium text-danger">
            {msg}
          </p>
        )}
        {torn && (
          <TearOverlay
            order={torn}
            listing={listing}
            onClose={() => {
              setTorn(null);
              onClose?.();
            }}
          />
        )}

        {simple && onMore && (
          <button type="button" onClick={onMore} className="-mt-1 text-left text-sm text-muted hover:text-foreground">
            다른 주문 방식 보기 <span className="text-xs">(금액으로)</span>
          </button>
        )}
        {!simple && onLess && (
          <button type="button" onClick={onLess} className="-mt-1 text-left text-sm text-muted hover:text-foreground">
            간단히 보기
          </button>
        )}

        {/* 내 지분 (탭 안에서는 아래 ‘보유 주식’ 창이 대신 보여 준다) */}
        {embedded ? null : user ? (
          <dl className="flex flex-col gap-1.5 border-t border-foreground/10 pt-3 text-sm">
            <Row label="내 지분">
              {holding ? `${holding.qty}주 · ${TERMS.avg.label} ${won(holding.avg)}` : "없음"}
            </Row>
            {holding && (
              <Row label={TERMS.pl.label}>
                <span className={price >= holding.avg ? "text-up" : "text-down"}>
                  {signed((price - holding.avg) * holding.qty)}원
                </span>
              </Row>
            )}
            <Row label={<Term k="cash" align="left" />}>{won(cash)}</Row>
          </dl>
        ) : (
          <p className="border-t border-foreground/10 pt-3 text-center text-sm text-muted">
            로그인하면 가상 투자금 <span className="font-semibold text-foreground">1,000만 원</span>으로 바로 투자할 수 있어요.
          </p>
        )}

        {/* 미체결 · 최근 체결 (탭 안에서는 아래 '주문 내역' 창이 대신 보여 준다) */}
        {!embedded && openOrders.length > 0 && (
          <OrderList title={`대기 중인 주문 ${openOrders.length}`}>
            {openOrders.map((o) => (
              <OrderRow key={o.id} o={o} action={<button type="button" onClick={() => cancelOrder(o.id)} className="text-xs text-muted underline-offset-2 hover:text-foreground hover:underline">취소</button>} />
            ))}
          </OrderList>
        )}
        {!embedded && recentFills.length > 0 && (
          <OrderList title="최근 거래">
            {recentFills.map((o) => (
              <OrderRow key={o.id} o={o} />
            ))}
          </OrderList>
        )}
      </div>

      {/* 확인 창: 브라우저 기본 모달 — Esc·바깥 누르기로 취소, 열리면 포커스가 '취소'로(돈이 나가는 쪽이 아니라), 닫으면 주문 버튼으로 돌아온다 */}
      {confirming && (
        <Sheet label={`${listing.title} ${qty}주 ${st.verb} 확인`} onClose={() => setConfirming(false)} center="sm">
          <div className="rounded-t-2xl border border-foreground/10 bg-background p-5 shadow-2xl sm:rounded-2xl">
            {/* 회수: 체결 티켓과 같은 모양의 '발권 전' 표 (회수하면 이 표의 꼬리표가 뜯긴다). 투자: 표 없이 작품·수량·금액 */}
            <h3 className="text-xl font-bold">{side === "sell" ? "이 표로 회수할까요?" : `${listing.title} ${qty}주 투자할까요?`}</h3>
            {side === "sell" && (
              <div className="mt-4">
                <PendingTicket listing={listing} buy={false} qty={qty} unit={sellFill.avg} approx />
              </div>
            )}
            <dl className="mt-4 flex flex-col gap-2 text-sm">
              {side === "buy" && <Row label="예상 투자금">{won(total)}</Row>}
              {side === "sell" && sellFee > 0 && (
                <Row label={`${TERMS.shortFee.label} (산 지 1시간 안)`}>
                  <span className="text-danger">−{won(sellFee)}</span>
                </Row>
              )}
              {side === "sell" && holding && (
                <Row label={TERMS.pl.label}>
                  <span className={signClass(sellPl)}>{signed(sellPl)}원</span>
                </Row>
              )}
              {(side === "buy" ? buyFill : sellFill).used > 1 && (
                <Row label={`평균 1주 · 호가 ${(side === "buy" ? buyFill : sellFill).used}칸`}>{won((side === "buy" ? buyFill : sellFill).avg)}</Row>
              )}
              <Row label={`${st.verb} 후 투자 가능 금액`}>{won(side === "buy" ? cash - buyFill.total : cash + sellFill.total - sellFee)}</Row>
            </dl>
            <p className="mt-2 text-xs text-muted">가치와 호가가 계속 움직여서 실제 거래 가격은 조금 다를 수 있어요.</p>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setConfirming(false)} className="rounded-xl bg-foreground/[0.06] py-3 font-semibold">
                취소
              </button>
              <button type="button" onClick={submit} className={`rounded-xl py-3 font-bold text-white ${st.bg}`}>
                {st.verb}하기
              </button>
            </div>
          </div>
        </Sheet>
      )}
    </div>
  );
}

// 판매·구매 대기: 호가에 쌓인 팔려는 물량(파랑)과 사려는 물량(빨강)의 합계와 비율. 객석 반응을 따라 기운다 (book.ts tiltOf)
function BookBalance({ book }: { book: Book }) {
  const sell = book.asks.reduce((n, l) => n + l.qty, 0);
  const buy = book.bids.reduce((n, l) => n + l.qty, 0);
  const share = sell + buy > 0 ? (sell / (sell + buy)) * 100 : 50;
  return (
    <div className="text-[11px] tabular-nums">
      <div aria-hidden className="flex h-1.5 overflow-hidden rounded-full bg-foreground/10">
        <span className="bg-blue-600" style={{ width: `${share}%` }} />
        <span className="flex-1 bg-red-600" />
      </div>
      <p className="mt-1 flex justify-between text-muted">
        <span>
          판매 대기 <b className="font-semibold text-down">{groupDigits(sell)}주</b>
        </span>
        <span>
          구매 대기 <b className="font-semibold text-up">{groupDigits(buy)}주</b>
        </span>
      </p>
    </div>
  );
}

// 호가창: 위는 팔려는 물량(투자하면 아래 칸부터 산다), 아래는 사려는 물량(회수하면 위 칸부터 판다). 가운데 줄이 지금 가치.
// 지금 수량으로 투자·회수하면 먹을 칸을 옅게 칠한다 (투자는 빨강, 회수는 파랑)
const SHOW_LEVELS = 5;
function BookLadder({ book, qty }: { book: Book; qty: number }) {
  const reach = (levels: Level[]) => {
    let left = qty;
    let n = 0;
    for (const l of levels) {
      if (left <= 0) break;
      left -= l.qty;
      n++;
    }
    return n;
  };
  const buyN = reach(book.asks);
  const sellN = reach(book.bids);
  const asks = book.asks.slice(0, SHOW_LEVELS).map((l, i) => ({ ...l, hit: i < buyN })).reverse();
  const bids = book.bids.slice(0, SHOW_LEVELS).map((l, i) => ({ ...l, hit: i < sellN }));
  return (
    <table className="mt-2 w-full table-fixed text-xs tabular-nums">
      <caption className="sr-only">호가 (위: 팔려는 물량, 아래: 사려는 물량)</caption>
      <thead>
        <tr className="text-[11px] text-muted">
          <th scope="col" className="pb-1 text-left font-normal">팔려는 물량</th>
          <th scope="col" className="pb-1 font-normal">가격</th>
          <th scope="col" className="pb-1 text-right font-normal">사려는 물량</th>
        </tr>
      </thead>
      <tbody>
        {asks.map((l) => (
          <tr key={`a${l.price}`} className={l.hit ? "bg-red-600/10" : ""}>
            <td className="py-0.5 pl-1 text-left text-down">{groupDigits(l.qty)}</td>
            <td className="py-0.5 text-center">{won(l.price)}</td>
            <td />
          </tr>
        ))}
        {bids.map((l) => (
          <tr key={`b${l.price}`} className={`${l.hit ? "bg-blue-600/10" : ""} ${l === bids[0] ? "border-t border-foreground/20" : ""}`}>
            <td />
            <td className="py-0.5 text-center">{won(l.price)}</td>
            <td className="py-0.5 pr-1 text-right text-up">{groupDigits(l.qty)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Row({ label, children }: { label: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right tabular-nums">{children}</dd>
    </div>
  );
}

export function OrderList({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border-t border-foreground/10 pt-3">
      <h4 className="mb-1.5 text-xs font-semibold text-muted">{title}</h4>
      <ul className="flex flex-col gap-1.5">{children}</ul>
    </div>
  );
}

export function OrderRow({ o, action }: { o: Order; action?: React.ReactNode }) {
  const buy = o.side === "buy";
  const p = o.status === "filled" ? o.fillPrice! : o.type === "stop" ? o.trigger! : o.limit!;
  const kind =
    o.type === "limit" ? "가격 지정" : o.type === "stop" ? `예약 · ${o.when === "above" ? "이상" : "이하"}` : "지금 가치로";
  return (
    <li className="flex items-center gap-2 text-sm">
      <span className={`rounded px-1.5 py-0.5 text-xs font-bold ${buy ? "bg-red-600/10 text-up" : "bg-blue-600/10 text-down"}`}>
        {buy ? "투자" : "회수"}
      </span>
      <span className="tabular-nums">
        {o.qty}주 · {won(p)}
      </span>
      <span className="text-xs text-muted">{kind}</span>
      <span className="ml-auto">{action}</span>
    </li>
  );
}
