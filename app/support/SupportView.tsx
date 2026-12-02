"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bug, ChevronDown, Headset, MessageCircleQuestion, PlusCircle, Trash2 } from "lucide-react";
import { FirebaseError } from "firebase/app";
import { useAuth } from "@/app/lib/auth-context";
import { useMarket } from "@/app/lib/market";
import { CATEGORIES, statusText, type Category } from "@/app/lib/data";
import {
  createTicket,
  deleteTicket,
  KIND_LABEL,
  STATUS_CLASS,
  STATUS_LABEL,
  TICKET_BODY_MAX,
  TICKET_TITLE_MAX,
  TICKET_WHERE_MAX,
  useMyTickets,
  type Ticket,
  type TicketKind,
} from "@/app/lib/support";
import { KST } from "@/app/lib/format";

const KINDS: { kind: TicketKind; label: string; desc: string; icon: typeof Bug }[] = [
  { kind: "bug", label: "버그 제보", desc: "화면이 이상하거나 기능이 안 될 때", icon: Bug },
  { kind: "question", label: "문의하기", desc: "이용 방법·계정·투자금·관람 일지 등", icon: MessageCircleQuestion },
  { kind: "listing", label: "작품 상장 건의", desc: "뮤즈증권에 투자하고 싶은 작품이 없을 때", icon: PlusCircle },
];

// service: 어느 서비스 질문인지 (없으면 둘 다). 값(단타비용·상한가·화환 날수)은 orders.ts·sim.ts·wreath-core.ts 와 맞춘다 — 바뀌면 여기도
const FAQ: { q: string; a: string; service?: "뮤즈증권" | "뮤즈다이어리" }[] = [
  {
    q: "실제 돈이 드나요?",
    a: "아니요. 뮤즈닷컴은 무료예요. 뮤즈증권은 가상 투자금 1,000만 원으로 시작하는 모의투자라 실제 돈이 오가거나 실제 지분이 거래되지 않아요.",
  },
  {
    service: "뮤즈증권",
    q: "작품은 어떻게 올라오나요?",
    a: "영화는 KOBIS 박스오피스, 뮤지컬·연극은 KOPIS 예매 순위를 매일 참고해 자동으로 올라와요. 개봉·개막 전 작품은 '개봉·개막 예정'으로 먼저 올라와 사전 예매할 수 있어요. 목록에 없는 작품은 상장 건의로 알려 주세요.",
  },
  {
    service: "뮤즈증권",
    q: "한 번에 많이 사면 왜 가격이 조금 달라져요?",
    a: "호가에 쌓인 물량을 아래 칸부터 차례로 사기 때문이에요. 큰 주문은 여러 칸에 걸쳐 체결돼 평균 가격이 지금 가치보다 조금 비싸질 수 있어요(회수는 조금 싸질 수 있어요). 하루 가치는 어제 마감보다 30% 넘게 오르거나 내리지 않아요(상한가·하한가).",
  },
  {
    service: "뮤즈증권",
    q: "수수료가 있나요?",
    a: "산 지 1시간 안에 회수할 때만 회수 금액의 0.1%가 단타비용으로 빠져요. 1시간이 지나면 수수료 없이 회수해요. 회수하기 버튼 위 '단타비용' 딱지로 미리 알려 드려요.",
  },
  {
    service: "뮤즈증권",
    q: "'봇'은 뭔가요?",
    a: "혼자 들어와도 시장이 살아 있게, '봇'이라고 밝힌 모의 투자자들이 사고팔고 화환을 보내요. 봇 거래는 작품 가치에 영향이 없고, 회원 거래 소식·회원 화환 순위와는 따로 세요.",
  },
  {
    service: "뮤즈증권",
    q: "응원 화환은 어떻게 보내요?",
    a: "투자로 번 돈(수익) 안에서 작품 화면의 '응원 화환' 탭에서 보내요. 화환은 리본 문구와 함께 7일 동안 놓이고, 많이 받은 작품은 화환 순위에 올라요. Google 계정으로 로그인한 회원만 보낼 수 있어요.",
  },
  {
    service: "뮤즈증권",
    q: "갖고 있던 작품에 최종 막이 내리면요?",
    a: "상영·공연이 끝나고 유지 기간이 지나면 최종 막이 내려 거래가 끝나요. 투자한 작품은 마지막 가치로 자동 정산돼서 내 계좌로 돌아와요.",
  },
  {
    service: "뮤즈다이어리",
    q: "다이어리는 어떻게 쓰나요?",
    a: "다이어리는 한 달에 한 권이에요. 들어오면 책장이 먼저 보이고, 책을 누르면 펼쳐져요. 첫 장은 이달 달력, 빈 장의 '여기에 쓰기'로 바로 기록하고, 저장하면 티켓이 스크랩돼요. 한 달이 지나면 새 다이어리가 생기고, 지난 다이어리도 언제든 꺼내 읽고 고칠 수 있어요.",
  },
  {
    service: "뮤즈다이어리",
    q: "다이어리를 여러 권 만들 수 있나요?",
    a: "네. 책장 맨 위 '내가 만든 다이어리' 선반의 '+ 새 다이어리'로 만들어요. 분야·작품·배우·기간 조건으로 맞는 기록이 저절로 모이게 하거나, 기록 장의 '담기'로 직접 골라 담을 수 있어요. 기록은 하나라 두 번 쓰지 않아도 돼요.",
  },
  {
    service: "뮤즈다이어리",
    q: "관람 기록은 누가 볼 수 있나요?",
    a: "나만 볼 수 있어요. 운영자도 볼 수 없어요. 꾸민 제목·스티커·내가 만든 다이어리도 내 계정에만 있고, 책갈피는 이 기기에만 남아요. 티켓 그림·연말 결산 그림은 내가 저장·공유할 때만 밖으로 나가고, 좌석·메모·날짜는 결산 그림에 들어가지 않아요.",
  },
  {
    service: "뮤즈다이어리",
    q: "작품은 어떻게 기록하나요?",
    a: "작품 이름을 직접 적어요. 제목만 적어도 저장되고, 같은 제목(띄어쓰기는 무시)으로 다시 기록하면 회차가 이어져요. 뮤즈증권 작품 화면의 '다이어리에 기록'으로 오면 출연진 목록·포스터와 함께 기록돼요. 포스터 대신 내 사진을 붙일 수도 있어요.",
  },
  {
    service: "뮤즈다이어리",
    q: "'아직 못 본 캐스트'가 실제와 달라요.",
    a: "다이어리 뒷장에서 작품 줄을 펼치면 나오는 회전문 도장판은 KOPIS 공연 출연진 전체 목록을 기준으로 해서, 회차마다 바뀌는 캐스팅표와 다를 수 있어요. 그날 본 배우는 기록 장의 '고치기'로 직접 고칠 수 있어요.",
  },
  {
    q: "게스트로 쓰던 기록을 옮길 수 있나요?",
    a: "게스트로 쓰는 중에 내 계정에서 Google 로그인을 연결하면 투자 기록과 관람 일지(다이어리)가 그대로 이어져요.",
  },
  {
    q: "계정을 지우면 무엇이 지워지나요?",
    a: "내 계좌(투자 기록), 회원 정보, 관람 일지(기록·예매·올린 사진·다이어리 꾸밈·내가 만든 다이어리), 보낸 응원 화환, 공모주 청약, 고객센터 문의가 바로 지워지고 되돌릴 수 없어요. 내 계정 화면 맨 아래 '계정 삭제'에서 해요. 이름 없이 작품과 수량만 담긴 거래 기록·흥행 예측 선택은 시세와 비율 계산을 위해 남아요.",
  },
];

// 버그 제보 · 문의 · 작품 상장 건의. 내가 쓴 글과 답변은 아래에 (쓴 사람과 관리자만 볼 수 있다)
export function SupportView({ initialKind }: { initialKind: TicketKind }) {
  const pathname = usePathname();
  const { user, ready } = useAuth();
  const tickets = useMyTickets(user?.id);

  return (
    <>
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent/15 text-accent">
          <Headset className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">고객센터</h1>
          <p className="mt-0.5 text-[15px] text-muted">뮤즈증권·뮤즈다이어리를 쓰다 생긴 문제나 궁금한 점, 상장됐으면 하는 작품을 알려 주세요.</p>
        </div>
      </div>

      {!ready ? (
        <p className="py-16 text-center text-sm text-muted">불러오는 중…</p>
      ) : user ? (
        <TicketForm uid={user.id} author={user.name} initialKind={initialKind} />
      ) : (
        <div className="mt-6 rounded-2xl border border-foreground/10 p-6 text-center">
          <p className="text-sm text-muted">글을 남기고 답변을 받으려면 로그인해 주세요. 게스트로도 남길 수 있어요.</p>
          <Link
            href={`/login?next=${encodeURIComponent(pathname)}`}
            className="mt-4 inline-block rounded-xl bg-accent px-5 py-2.5 font-semibold text-background hover:opacity-90"
          >
            로그인하기
          </Link>
        </div>
      )}

      {user && (
        <section className="mt-8">
          <h2 className="text-lg font-bold">내 문의 내역</h2>
          {tickets === null ? (
            <p className="py-10 text-center text-sm text-muted">불러오는 중…</p>
          ) : tickets.length === 0 ? (
            <p className="mt-3 rounded-2xl bg-foreground/[0.04] py-10 text-center text-sm text-muted">아직 남긴 글이 없어요.</p>
          ) : (
            <ul className="mt-3 flex flex-col gap-2">
              {tickets.map((t) => (
                <MyTicket key={t.id} t={t} />
              ))}
            </ul>
          )}
        </section>
      )}

      <section className="mt-10">
        <h2 className="text-lg font-bold">자주 묻는 질문</h2>
        <div className="mt-3 divide-y divide-foreground/10 rounded-2xl border border-foreground/10">
          {FAQ.map((f) => (
            <details key={f.q} className="group px-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-3.5 font-medium [&::-webkit-details-marker]:hidden">
                <span>
                  {f.service && (
                    <span className="mr-2 inline-block rounded bg-foreground/[0.07] px-1.5 py-0.5 align-[1px] text-xs font-semibold text-muted">
                      {f.service}
                    </span>
                  )}
                  {f.q}
                </span>
                <ChevronDown className="h-4 w-4 shrink-0 text-muted transition-transform group-open:rotate-180" />
              </summary>
              <p className="pb-4 text-sm leading-relaxed text-muted">{f.a}</p>
            </details>
          ))}
        </div>
        <p className="mt-3 text-sm text-muted">
          용어나 레벨·카드가 궁금하면{" "}
          <Link href="/guide" className="font-medium text-foreground hover:underline">
            이용 안내
          </Link>
          을, 운영 소식은{" "}
          <Link href="/notices" className="font-medium text-foreground hover:underline">
            공지사항
          </Link>
          을 봐 주세요.
        </p>
      </section>
    </>
  );
}

// 띄어쓰기·기호를 빼고 비교 (이미 상장된 작품인지 알려 주는 데만 쓴다)
const norm = (s: string) => s.toLowerCase().replace(/[\s\p{P}\p{S}]/gu, "");

function TicketForm({ uid, author, initialKind }: { uid: string; author: string; initialKind: TicketKind }) {
  const { listings } = useMarket();
  const [kind, setKind] = useState<TicketKind>(initialKind);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [where, setWhere] = useState("");
  const [category, setCategory] = useState<Category>("뮤지컬");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const listing = kind === "listing";
  // 상장 건의: 이름이 비슷한 작품이 이미 있으면 알려 준다
  const existing = useMemo(() => {
    const q = norm(title);
    if (!listing || q.length < 2) return [];
    return listings.filter((l) => norm(l.title).includes(q) || (norm(l.title).length >= 2 && q.includes(norm(l.title)))).slice(0, 3);
  }, [listing, title, listings]);

  // 상장 건의는 작품명만 있어도 되고, 나머지는 내용이 있어야 한다
  const ready = title.trim().length > 0 && (listing || body.trim().length > 0);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready || saving) return;
    setSaving(true);
    setError(null);
    setDone(null);
    try {
      await createTicket(uid, author, { kind, title, body, category, where });
      setDone(
        listing
          ? `'${title.trim()}' 상장 건의를 받았어요. 검토 후 아래 내역에 답변을 남길게요.`
          : "접수됐어요. 답변이 달리면 아래 내역과 🔔 알림에서 볼 수 있어요."
      );
      setTitle("");
      setBody("");
      setWhere("");
    } catch (e) {
      // 규칙이 거절한 경우는 대부분 1분 안에 또 보낸 경우 (firestore.rules supportLimits)
      setError(
        e instanceof FirebaseError && e.code === "permission-denied"
          ? "글은 1분에 한 번 보낼 수 있어요. 잠시 후 다시 보내 주세요."
          : "보내지 못했어요. 잠시 후 다시 시도해 주세요."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-6 flex flex-col gap-4 rounded-2xl border border-foreground/10 p-4 sm:p-5">
      <div role="radiogroup" aria-label="문의 종류" className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {KINDS.map(({ kind: k, label, desc, icon: Icon }) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={kind === k}
            onClick={() => {
              setKind(k);
              setDone(null);
            }}
            className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition-colors ${
              kind === k ? "border-foreground/40 bg-foreground/[0.04]" : "border-foreground/10 hover:bg-foreground/[0.03]"
            }`}
          >
            <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${kind === k ? "text-foreground" : "text-muted"}`} />
            <span className="min-w-0">
              <span className="block text-sm font-semibold">{label}</span>
              <span className="block text-xs text-muted">{desc}</span>
            </span>
          </button>
        ))}
      </div>

      {listing && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted">분야</span>
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              aria-pressed={category === c}
              className={`rounded-full px-3 py-1 font-semibold ${
                category === c ? "bg-foreground text-background" : "bg-foreground/[0.05] text-muted hover:text-foreground"
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      )}

      <label className="flex flex-col gap-1 text-sm">
        <span className="flex justify-between text-muted">
          {listing ? "작품명" : "제목"}
          <span className="tabular-nums">
            {title.length}/{TICKET_TITLE_MAX}
          </span>
        </span>
        <input
          value={title}
          maxLength={TICKET_TITLE_MAX}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={
            listing ? "예: 레미제라블" : kind === "bug" ? "예: 저장 버튼을 눌러도 반응이 없어요" : "예: 게스트 기록을 Google 계정으로 옮길 수 있나요?"
          }
          className="h-10 rounded-lg border border-foreground/15 bg-transparent px-3 outline-none focus:border-foreground/40"
        />
      </label>

      {existing.length > 0 && (
        <div className="rounded-lg bg-amber-500/10 px-3 py-2 text-sm">
          <p className="font-medium text-amber-700 dark:text-amber-500">이미 상장된 작품일 수 있어요</p>
          <ul className="mt-1 flex flex-col gap-0.5">
            {existing.map((l) => (
              <li key={l.id}>
                <Link href={`/listing/${l.id}`} className="hover:underline">
                  {l.title}
                </Link>
                <span className="text-xs text-muted"> · {statusText(l) ?? l.category}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {kind === "bug" && (
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted">어느 화면에서 생겼나요? (선택)</span>
          <input
            value={where}
            maxLength={TICKET_WHERE_MAX}
            onChange={(e) => setWhere(e.target.value)}
            placeholder="예: 작품 상세 > 주문하기, 다이어리 > 기록하기"
            className="h-10 rounded-lg border border-foreground/15 bg-transparent px-3 outline-none focus:border-foreground/40"
          />
        </label>
      )}

      <label className="flex flex-col gap-1 text-sm">
        <span className="flex justify-between text-muted">
          {listing ? "건의 이유 (선택)" : "내용"}
          <span className="tabular-nums">
            {body.length}/{TICKET_BODY_MAX}
          </span>
        </span>
        <textarea
          value={body}
          maxLength={TICKET_BODY_MAX}
          rows={5}
          onChange={(e) => setBody(e.target.value)}
          placeholder={
            kind === "bug"
              ? "무엇을 했더니 어떻게 됐는지 순서대로 적어 주세요. 기대한 결과도 함께 적어 주시면 빨리 고칠 수 있어요."
              : listing
                ? "공연장·공연 기간·개봉일 등을 알려 주시면 찾기 쉬워요."
                : "궁금한 점을 자세히 적어 주세요."
          }
          className="resize-none rounded-lg border border-foreground/15 bg-transparent p-3 leading-relaxed outline-none focus:border-foreground/40"
        />
      </label>

      <div className="flex flex-wrap items-center gap-3">
        <p className="min-w-0 flex-1 text-xs text-muted">
          {kind === "bug"
            ? "원인을 찾는 데 쓰도록 브라우저 정보가 함께 보내져요."
            : listing
              ? "작품은 박스오피스·예매 순위로 자동으로 올라와요. 건의는 검토 후 반영 여부를 알려 드려요."
              : "남긴 글은 나와 운영자만 볼 수 있어요."}
        </p>
        <button
          type="submit"
          disabled={!ready || saving}
          className="rounded-xl bg-accent px-5 py-2.5 font-semibold text-background hover:opacity-90 disabled:opacity-40"
        >
          {saving ? "보내는 중…" : "보내기"}
        </button>
      </div>
      {done && (
        <p role="status" className="rounded-lg bg-green-600/10 px-3 py-2 text-sm text-good">
          {done}
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-lg bg-red-600/10 px-3 py-2 text-sm text-danger">
          {error}
        </p>
      )}
    </form>
  );
}

function MyTicket({ t }: { t: Ticket }) {
  const [busy, setBusy] = useState(false);

  async function remove() {
    if (!confirm("이 글을 지울까요?")) return;
    setBusy(true);
    try {
      await deleteTicket(t.id);
    } catch {
      setBusy(false);
    }
  }

  return (
    <li>
      <details className="group rounded-2xl border border-foreground/10">
        <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 [&::-webkit-details-marker]:hidden">
          <span className={`shrink-0 rounded px-1.5 py-0.5 text-xs font-semibold ${STATUS_CLASS[t.status]}`}>
            {STATUS_LABEL[t.status]}
          </span>
          <span className="shrink-0 text-xs text-muted">{KIND_LABEL[t.kind]}</span>
          <span className="min-w-0 flex-1 truncate font-medium">
            {t.category && <span className="text-muted">[{t.category}] </span>}
            {t.title}
          </span>
          <span className="shrink-0 text-xs text-muted">{new Date(t.at).toLocaleDateString("ko-KR", KST)}</span>
          <ChevronDown className="h-4 w-4 shrink-0 text-muted transition-transform group-open:rotate-180" />
        </summary>
        <div className="border-t border-foreground/10 px-4 py-3 text-sm">
          {t.where && <p className="text-xs text-muted">화면: {t.where}</p>}
          {t.body ? (
            <p className="whitespace-pre-wrap break-words leading-relaxed">{t.body}</p>
          ) : (
            <p className="text-muted">내용 없음</p>
          )}
          {t.reply ? (
            <div className="mt-3 rounded-xl bg-foreground/[0.04] p-3">
              <p className="text-xs font-semibold">
                운영자 답변
                {t.repliedAt && <span className="ml-1.5 font-normal text-muted">{new Date(t.repliedAt).toLocaleDateString("ko-KR", KST)}</span>}
              </p>
              <p className="mt-1 whitespace-pre-wrap break-words leading-relaxed">{t.reply}</p>
            </div>
          ) : (
            <p className="mt-3 text-xs text-muted">아직 답변이 없어요. 답변이 달리면 🔔 알림으로 알려 드려요.</p>
          )}
          <div className="mt-2 flex justify-end">
            <button
              type="button"
              onClick={remove}
              disabled={busy}
              className="flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted hover:bg-red-600/10 hover:text-danger disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" />
              지우기
            </button>
          </div>
        </div>
      </details>
    </li>
  );
}
