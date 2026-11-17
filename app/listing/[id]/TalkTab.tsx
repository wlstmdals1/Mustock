"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Heart, Trash2 } from "lucide-react";
import type { Listing } from "@/app/lib/data";
import { useMarket } from "@/app/lib/market";
import { useAuth } from "@/app/lib/auth-context";
import { bumpLike, createTalk, deleteTalk, subscribeTalks } from "@/app/lib/community";
import { timeAgo, type Post, type Stance } from "@/app/lib/feed";
import { loadLikes, setLike } from "@/app/lib/social";
import { TitleChip, useDisplayTitle } from "@/app/components/LevelBadge";
import { WreathBox } from "@/app/components/Wreath";

const MAX_LEN = 300;

// 토스증권 커뮤니티처럼: 같은 작품 투자자들의 실시간 의견 교환.
// 회원 글은 Firestore 에서 실시간으로 받는다(모두가 같은 글을 본다). 예시 글은 섞지 않는다 (빈 방을 연출한 것처럼 보였다).
// 이 탭은 클릭해야 열리므로 항상 클라이언트에서 처음 렌더된다(localStorage·시각 사용 가능).
export function TalkTab({ listing }: { listing: Listing }) {
  const pathname = usePathname();
  const router = useRouter();
  const { holdings } = useMarket();
  const title = useDisplayTitle();
  const { user } = useAuth();
  const [now, setNow] = useState(() => Date.now());
  const [shared, setShared] = useState<Post[]>([]); // 회원 글
  const [liked, setLiked] = useState<Set<string>>(loadLikes);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [onlyHolders, setOnlyHolders] = useState(false);
  const [order, setOrder] = useState<"new" | "top">("new");
  const [text, setText] = useState("");
  const [stance, setStance] = useState<Stance>(null);

  // 회원 글: 누가 올리거나 지우면 바로 반영
  useEffect(
    () =>
      subscribeTalks(listing.id, setShared, () =>
        setError("토론 글을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.")
      ),
    [listing.id]
  );

  // 상대 시각("3분 전") 갱신
  useEffect(() => {
    const clock = setInterval(() => setNow(Date.now()), 10000);
    return () => clearInterval(clock);
  }, []);

  // 회원 글의 좋아요 수에는 내 좋아요가 이미 들어 있다
  const likesOf = (p: Post) => p.likes;

  const all = useMemo(() => {
    const list = shared.filter((p) => !onlyHolders || p.holding > 0);
    return list.sort((a, b) => (order === "top" ? b.likes - a.likes : b.at - a.at));
  }, [shared, onlyHolders, order]);

  const ups = shared.filter((p) => p.stance === "up").length;
  const downs = shared.filter((p) => p.stance === "down").length;
  const upPct = ups + downs ? Math.round((ups / (ups + downs)) * 100) : 50;
  const myQty = holdings[listing.id]?.qty ?? 0;

  async function submit() {
    const body = text.trim();
    if (!user || !body || busy) return;
    setBusy(true);
    setError(null);
    try {
      await createTalk(user, { listingId: listing.id, holding: myQty, stance, text: body.slice(0, MAX_LEN) }, title);
      setText("");
      setStance(null);
      setNow(Date.now());
    } catch {
      setError("글을 올리지 못했어요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(p: Post) {
    const notMine = p.uid !== user?.id;
    if (!confirm(notMine ? `관리자 권한으로 ${p.author}님의 글을 지울까요?` : "이 글을 지울까요?")) return;
    try {
      await deleteTalk(p.id);
    } catch {
      setError("글을 지우지 못했어요. 잠시 후 다시 시도해 주세요.");
    }
  }

  // 회원 글의 좋아요는 서버가 회원마다 한 번만 센다 → 로그인 안 했으면 로그인 화면으로 (안내 문구는 화면 위쪽에 떠서 아래 글에서는 안 보였다), 서버 결과로 표시를 맞춘다
  function toggleLike(p: Post) {
    if (p.uid && !user) {
      router.push(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }
    const on = !liked.has(p.id);
    setLiked((cur) => setLike(cur, p.id, on));
    if (p.uid && user) bumpLike("talk", p.id, user.id, on ? 1 : -1).then((now) => now !== on && setLiked((cur) => setLike(cur, p.id, now)));
  }

  return (
    <div className="flex flex-col gap-4">
      {/* 응원 화환: 투자로 번 돈으로 보내는 화환 (wreath-core.ts) */}
      <WreathBox listing={listing} />
      {/* 의견 게이지 (글이 하나도 없으면 아래 빈 안내 한 곳에서만 말한다) */}
      {ups + downs === 0 ? (
        shared.length > 0 && <p className="text-sm text-muted">아직 오를지 내릴지 의견을 남긴 투자자가 없어요.</p>
      ) : (
      <div>
        <div className="flex justify-between text-sm font-semibold">
          <span className="text-up">오를 것 같아요 {upPct}%</span>
          <span className="text-down">{100 - upPct}% 내릴 것 같아요</span>
        </div>
        <div className="mt-1.5 flex h-2 overflow-hidden rounded-full bg-blue-600/80">
          <div className="h-full bg-red-600/80 transition-[width]" style={{ width: `${upPct}%` }} />
        </div>
        <p className="mt-1 text-xs text-muted">의견을 남긴 투자자 {ups + downs}명 기준</p>
      </div>
      )}

      {/* 글쓰기 */}
      {user ? (
        <div className="rounded-xl border border-foreground/10 p-3">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value.slice(0, MAX_LEN))}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) submit();
            }}
            rows={3}
            placeholder={`${listing.title}에 대한 생각을 나눠 주세요`}
            aria-label="토론 글 입력"
            className="w-full resize-none bg-transparent text-sm outline-none placeholder:text-muted"
          />
          <div className="mt-2 flex items-center gap-1.5">
            <StanceButton on={stance === "up"} tone="up" onClick={() => setStance(stance === "up" ? null : "up")}>
              오를 것 같아요
            </StanceButton>
            <StanceButton on={stance === "down"} tone="down" onClick={() => setStance(stance === "down" ? null : "down")}>
              내릴 것 같아요
            </StanceButton>
            <span className="ml-auto text-xs tabular-nums text-muted">
              {text.length}/{MAX_LEN}
            </span>
            <button
              type="button"
              onClick={submit}
              disabled={!text.trim() || busy}
              className="rounded-lg bg-foreground px-3.5 py-1.5 text-sm font-semibold text-background disabled:opacity-30"
            >
              {busy ? "등록 중" : "등록"}
            </button>
          </div>
          <p className="mt-1.5 text-xs text-muted">
            {myQty > 0 ? `내 글에 ‘보유 ${myQty}주’ 배지가 붙어요.` : "보유하지 않은 작품이라 ‘미보유’로 표시돼요."}{" "}
            투자 권유·비방 글은 삼가 주세요.
          </p>
        </div>
      ) : (
        <div className="rounded-xl bg-foreground/[0.04] p-4 text-center text-sm">
          <p className="text-muted">
            {/* 화환 수는 위 화환 칸이 말한다 (여기서 '화환도 없어요'라고 하면 화환이 놓인 작품에서 틀린 말이 된다) */}
            {shared.length === 0 ? "아직 첫 의견이 없어요. 로그인하고 첫 의견을 남기거나 화환을 보내 보세요." : "로그인하면 토론에 참여하고 화환을 보낼 수 있어요."}
          </p>
          <Link
            href={`/login?next=${encodeURIComponent(pathname)}`}
            className="hit-44 mt-2 inline-block rounded-lg bg-foreground px-4 py-1.5 font-semibold text-background"
          >
            로그인하기
          </Link>
        </div>
      )}

      {error && (
        <p role="alert" className="rounded-lg bg-red-600/10 px-3 py-2 text-sm text-danger">
          {error}
        </p>
      )}

      {/* 보기 옵션 (글이 생기면) */}
      {shared.length > 0 && (
      <div className="flex items-center justify-between text-sm">
        <label className="flex min-h-8 cursor-pointer items-center gap-1.5 text-muted pointer-coarse:min-h-11">
          <input
            type="checkbox"
            checked={onlyHolders}
            onChange={(e) => setOnlyHolders(e.target.checked)}
            className="accent-current"
          />
          보유자 글만
        </label>
        <div className="flex gap-2">
          {(["new", "top"] as const).map((o) => (
            <button
              key={o}
              type="button"
              onClick={() => setOrder(o)}
              className={`hit-44 min-h-8 px-1 ${order === o ? "font-semibold" : "text-muted hover:text-foreground"}`}
            >
              {o === "new" ? "최신순" : "인기순"}
            </button>
          ))}
        </div>
      </div>
      )}

      {/* 글 목록 */}
      {all.length === 0 && (user || shared.length > 0) && (
        <p className="py-10 text-center text-sm text-muted">
          {onlyHolders ? "보유한 투자자의 글이 아직 없어요." : "아직 글이 없어요. 이 작품에 대한 첫 의견을 남겨 보세요."}
        </p>
      )}
      <ul className="flex flex-col">
        {all.map((p) => {
          const isLiked = liked.has(p.id);
          const canDelete = Boolean(p.uid && user && (p.uid === user.id || user.admin));
          return (
            <li key={p.id} className="border-b border-foreground/5 py-3 last:border-0">
              <div className="flex items-center gap-2 text-xs">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-foreground/10 font-bold">
                  {p.author.slice(0, 1)}
                </span>
                <span className="font-semibold">{p.author}</span>
                {p.title && p.title !== "관객" && <TitleChip title={p.title} className="" />}
                {p.uid && p.uid === user?.id && <span className="rounded bg-foreground/10 px-1 text-xs font-semibold">나</span>}
                <span
                  className={`rounded px-1.5 py-0.5 ${
                    p.holding > 0 ? "bg-amber-500/15 text-amber-600" : "bg-foreground/[0.06] text-muted"
                  }`}
                >
                  {p.holding > 0 ? `보유 ${p.holding}주` : "미보유"}
                </span>
                {p.stance && (
                  <span className={p.stance === "up" ? "text-up" : "text-down"}>
                    {p.stance === "up" ? "▲ 상승 예상" : "▼ 하락 예상"}
                  </span>
                )}
                <span className="ml-auto text-muted">{timeAgo(p.at, now)}</span>
              </div>
              <p className="mt-1.5 whitespace-pre-wrap break-words pl-8 text-sm leading-relaxed">{p.text}</p>
              <div className="mt-1.5 flex items-center gap-3 pl-8 text-xs text-muted">
                <button
                  type="button"
                  onClick={() => toggleLike(p)}
                  aria-pressed={isLiked}
                  className={`-mx-1 flex min-h-8 items-center gap-1 px-1 hover:text-foreground ${isLiked ? "text-red-500" : ""}`}
                >
                  <Heart className="h-3.5 w-3.5" fill={isLiked ? "currentColor" : "none"} />
                  {likesOf(p)}
                </button>
                {canDelete && (
                  <button
                    type="button"
                    onClick={() => remove(p)}
                    className="flex items-center gap-1 hover:text-danger"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {p.uid === user?.id ? "삭제" : "삭제 (관리자)"}
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-muted">
        회원 글은 모든 투자자에게 보여요.
      </p>
    </div>
  );
}

function StanceButton({
  on,
  tone,
  onClick,
  children,
}: {
  on: boolean;
  tone: "up" | "down";
  onClick: () => void;
  children: React.ReactNode;
}) {
  const color = tone === "up" ? "red" : "blue";
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
        on
          ? color === "red"
            ? "border-red-600 bg-red-600 text-white"
            : "border-blue-600 bg-blue-600 text-white"
          : "border-foreground/15 text-muted hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}
