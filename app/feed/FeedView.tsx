"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Briefcase, EyeOff, Heart, ImagePlus, Link2, MessageCircle, Tag, Trash2, X } from "lucide-react";
import { useMarket, type Holding } from "@/app/lib/market";
import { useAuth } from "@/app/lib/auth-context";
import { addReply, bumpLike, createFeedPost, deleteFeedPost, deleteReply, subscribeFeed, subscribeReplies } from "@/app/lib/community";
import { CATEGORY_COLOR, type Listing } from "@/app/lib/data";
import { groupDigits, pct, won } from "@/app/lib/format";
import { timeAgo } from "@/app/lib/feed";
import { hasBannedWord } from "@/app/lib/feed-filter";
import { TitleChip, useDisplayTitle } from "@/app/components/LevelBadge";
import { RecentRibbons } from "@/app/components/Wreath";
import {
  compressImage,
  FEED_MAX,
  loadLikes,
  loadReplies,
  makeReply,
  REPLY_MAX,
  saveReplies,
  setLike,
  TAG_MAX,
  type FeedPost,
  type HoldingCard,
  type Reply,
} from "@/app/lib/social";

const noSubscribe = () => () => {};

// 내 화면에서만 숨긴 글 (다른 사람 글을 '이 글 숨기기')
const HIDDEN_KEY = "mustock.feed.hidden";
function loadHidden(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(HIDDEN_KEY) ?? "[]") as string[]);
  } catch {
    return new Set();
  }
}
const toneOf = (v: number) => (v > 0 ? "text-up" : v < 0 ? "text-down" : "text-muted");

type Tab = "all" | "holdings" | "mine";
const TABS: { key: Tab; label: string }[] = [
  { key: "all", label: "전체" },
  { key: "holdings", label: "내 보유 작품" },
  { key: "mine", label: "내 글" },
];

// 피드 화면: 글쓰기 + 타임라인 + (넓은 화면) 많이 이야기되는 작품.
// 회원 글·댓글은 Firestore 에서 실시간으로 받는다. 좋아요 표시·시각을 쓰므로 브라우저에서만 그린다.
export function FeedView() {
  const mounted = useSyncExternalStore(noSubscribe, () => true, () => false);
  return (
    <main className="mx-auto w-full max-w-[1100px] flex-1 px-4 py-6 sm:px-8">
      <h1 className="text-2xl font-bold tracking-tight">피드</h1>
      <p className="mt-1 text-sm text-muted">내 작품 투자 이야기와 사진, 투자한 작품을 나눠 보세요. 회원 글은 모두에게 보여요.</p>
      {mounted ? <Feed /> : <p className="py-16 text-center text-sm text-muted">불러오는 중…</p>}
    </main>
  );
}

function Feed() {
  const { listings, holdings } = useMarket();
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [now, setNow] = useState(() => Date.now());
  const [shared, setShared] = useState<FeedPost[]>([]); // 회원 글
  const [liked, setLiked] = useState<Set<string>>(loadLikes);
  const [hidden, setHidden] = useState<Set<string>>(loadHidden);
  const [replies, setReplies] = useState<Record<string, Reply[]>>(loadReplies);
  const [tab, setTab] = useState<Tab>("all");
  const [tagFilter, setTagFilter] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // 회원 글: 누가 올리거나 지우면 바로 반영
  useEffect(
    () => subscribeFeed(setShared, () => setNotice("피드 글을 불러오지 못했어요. 잠시 후 새로고침해 주세요.")),
    []
  );

  // 상대 시각("3분 전") 갱신
  useEffect(() => {
    const clock = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(clock);
  }, []);

  const held = useMemo(() => new Set(Object.keys(holdings)), [holdings]);
  const posts = useMemo(() => {
    const base = tab === "mine" ? shared.filter((p) => p.uid === user?.id) : shared;
    return base
      // 내가 숨긴 글, 금칙어가 들어간 다른 회원 글은 빼고 (관리자는 지울 수 있게 다 본다)
      .filter((p) => user?.admin || p.uid === user?.id || (!hidden.has(p.id) && !(p.uid && hasBannedWord(p.text ?? ""))))
      .filter((p) => tab !== "holdings" || p.tags.some((t) => held.has(t)))
      .filter((p) => !tagFilter || p.tags.includes(tagFilter))
      .sort((a, b) => b.at - a.at);
  }, [tab, shared, held, tagFilter, user?.id, user?.admin, hidden]);

  function hide(post: FeedPost) {
    const next = new Set(hidden).add(post.id);
    setHidden(next);
    try {
      localStorage.setItem(HIDDEN_KEY, JSON.stringify([...next].slice(-500)));
    } catch {}
  }

  // 회원 글의 좋아요는 서버가 회원마다 한 번만 센다 → 로그인 안 했으면 로그인 화면으로 (안내 문구는 화면 위쪽에 떠서 아래 글에서는 안 보였다), 서버 결과로 표시를 맞춘다
  function toggleLike(post: FeedPost) {
    if (post.uid && !user) {
      router.push(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }
    const on = !liked.has(post.id);
    setLiked((cur) => setLike(cur, post.id, on));
    if (post.uid && user)
      bumpLike("post", post.id, user.id, on ? 1 : -1).then((now) => now !== on && setLiked((cur) => setLike(cur, post.id, now)));
  }

  // 회원 글은 내 글이면 내가, 아니면 관리자가 지울 수 있다
  function deleterFor(post: FeedPost): (() => void) | undefined {
    if (!post.uid || !user || (post.uid !== user.id && !user.admin)) return undefined;
    const own = post.uid === user.id;
    return () => {
      if (!confirm(own ? "이 글을 지울까요?" : `관리자 권한으로 ${post.author}님의 글을 지울까요? 달린 댓글도 함께 지워져요.`)) return;
      deleteFeedPost(post.id).catch(() => setNotice("글을 지우지 못했어요. 잠시 후 다시 시도해 주세요."));
    };
  }

  // 모의 글에 단 내 댓글은 이 브라우저에만 남는다 (회원 글 댓글은 PostItem 이 Firestore 로)
  function addMockReply(postId: string, text: string) {
    if (!user) return;
    const next = { ...replies, [postId]: [...(replies[postId] ?? []), makeReply(user.name, user.avatar, text)] };
    setReplies(next);
    saveReplies(next);
  }

  function removeMockReply(postId: string, replyId: string) {
    const next = { ...replies, [postId]: (replies[postId] ?? []).filter((r) => r.id !== replyId) };
    setReplies(next);
    saveReplies(next);
  }

  return (
    <div className="mt-5 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
      <section className="min-w-0">
        {(user || posts.length > 0) && (
          <Composer
            onPosted={() => {
              setTab("all");
              setTagFilter(null);
            }}
          />
        )}
        {notice && (
          <p role="status" className="mt-2 rounded-xl bg-amber-500/10 px-3 py-2 text-xs text-amber-600">
            {notice}
          </p>
        )}

        <div className={`mt-5 flex flex-wrap items-center justify-between gap-2 ${user ? "border-b border-foreground/10" : ""}`}>
          {!user ? (
            <h2 className="py-1 font-semibold">회원 글</h2>
          ) : (
          <div role="tablist" className="flex gap-1">
            {TABS.map((t) => (
              <button
                key={t.key}
                role="tab"
                type="button"
                aria-selected={tab === t.key}
                onClick={() => setTab(t.key)}
                className={`relative px-3 py-2.5 text-sm font-semibold ${tab === t.key ? "text-foreground" : "text-muted hover:text-foreground"}`}
              >
                {t.label}
                {tab === t.key && <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-foreground" />}
              </button>
            ))}
          </div>
          )}
          {tagFilter && (
            <button
              type="button"
              onClick={() => setTagFilter(null)}
              className="mb-1.5 flex items-center gap-1 rounded-full bg-foreground/[0.06] px-2.5 py-1 text-xs font-medium"
            >
              {listings.find((l) => l.id === tagFilter)?.title} 글만
              <X className="h-3 w-3" />
            </button>
          )}
        </div>

        {posts.length === 0 ? (
          <div className="flex flex-col items-center gap-4 py-16 text-center">
            <p className="text-sm text-muted">
              {tab === "mine"
                ? "아직 올린 글이 없어요. 첫 투자 이야기를 남겨 보세요."
                : tab === "holdings"
                ? "내 보유 작품에 대한 글이 아직 없어요."
                : "아직 회원 글이 없어요. 첫 투자 이야기를 남겨 보세요."}
            </p>
            {/* 다음에 할 일: 글쓰기 칸으로 (로그인 전에는 로그인), 아직 투자 전이면 작품부터 */}
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
              {user ? (
                <button type="button" onClick={() => document.getElementById("feed-compose")?.focus()} className="rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-background hover:opacity-90">
                  첫 글 쓰기
                </button>
              ) : (
                <Link href={`/login?next=${encodeURIComponent(pathname)}`} className="rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-background hover:opacity-90">
                  로그인하고 첫 글 쓰기
                </Link>
              )}
              <Link href="/explore" className="text-sm font-medium text-muted underline-offset-4 hover:text-foreground hover:underline">
                작품 둘러보기
              </Link>
            </div>
            {tab === "all" && <RecentRibbons />}
          </div>
        ) : (
          <ul className="divide-y divide-foreground/10">
            {posts.map((p) => (
              <PostItem
                key={p.id}
                post={p}
                now={now}
                liked={liked.has(p.id)}
                replies={replies[p.id] ?? []}
                onLike={() => toggleLike(p)}
                onDelete={deleterFor(p)}
                onHide={p.uid && p.uid !== user?.id ? () => hide(p) : undefined}
                onReply={(text) => addMockReply(p.id, text)}
                onRemoveReply={(rid) => removeMockReply(p.id, rid)}
                onTag={(id) => setTagFilter(id)}
              />
            ))}
          </ul>
        )}
      </section>

      <aside className="hidden lg:sticky lg:top-20 lg:block">
        <Trending posts={shared} onPick={setTagFilter} active={tagFilter} />
      </aside>
    </div>
  );
}

// ── 글쓰기 ────────────────────────────────────────────

function Composer({ onPosted }: { onPosted: () => void }) {
  const pathname = usePathname();
  const { user } = useAuth();
  const { listings, holdings } = useMarket();
  const title = useDisplayTitle();
  const [text, setText] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  const [card, setCard] = useState<HoldingCard | null>(null);
  const [picker, setPicker] = useState<"tag" | "card" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  if (!user) {
    return (
      <div className="rounded-2xl border border-foreground/10 p-5 text-center text-sm text-muted">
        <Link href={`/login?next=${encodeURIComponent(pathname)}`} className="font-semibold text-foreground underline-offset-2 hover:underline">
          로그인
        </Link>
        하면 투자 이야기와 사진을 올릴 수 있어요.
      </div>
    );
  }

  async function pickImage(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return setError("사진 파일만 올릴 수 있어요.");
    setBusy(true);
    setError(null);
    try {
      setImage(await compressImage(file));
    } catch (e) {
      setError(e instanceof Error ? e.message : "사진을 읽지 못했어요. 다른 사진을 골라 주세요.");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function toggleTag(id: string) {
    setTags((t) => (t.includes(id) ? t.filter((x) => x !== id) : t.length >= TAG_MAX ? t : [...t, id]));
  }

  function attachCard(id: string, h: Holding) {
    setCard({ listingId: id, qty: h.qty, avg: h.avg });
    setTags((t) => (t.includes(id) || t.length >= TAG_MAX ? t : [...t, id]));
    setPicker(null);
  }

  const canPost = !busy && (text.trim().length > 0 || image || card);

  async function submit() {
    if (!user || !canPost) return;
    if (hasBannedWord(text)) return setError("다른 사람을 불쾌하게 할 수 있는 말이 있어요. 고쳐서 올려 주세요.");
    setBusy(true);
    setError(null);
    try {
      await createFeedPost(user, { text: text.trim(), image: image ?? undefined, tags, card: card ?? undefined }, title);
      setText("");
      setImage(null);
      setTags([]);
      setCard(null);
      setPicker(null);
      onPosted();
    } catch {
      setError("글을 올리지 못했어요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  const heldEntries = Object.entries(holdings);

  return (
    <div className="rounded-2xl border border-foreground/10 p-4">
      <div className="flex gap-3">
        <Avatar name={user.name} src={user.avatar} />
        <div className="min-w-0 flex-1">
          <textarea
            id="feed-compose"
            value={text}
            maxLength={FEED_MAX}
            rows={3}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                submit();
              }
            }}
            placeholder="어떤 작품에 투자했나요? 투자 이야기를 나눠 보세요."
            aria-label="피드 글쓰기"
            className="w-full resize-none bg-transparent text-[15px] leading-relaxed outline-none placeholder:text-muted"
          />

          {(tags.length > 0 || card) && (
            <div className="mt-1 flex flex-wrap gap-1.5">
              {tags.map((id) => {
                const l = listings.find((x) => x.id === id);
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => toggleTag(id)}
                    className="flex items-center gap-1 rounded-full bg-foreground/[0.06] px-2 py-0.5 text-xs font-medium"
                  >
                    {l?.title ?? id}
                    <X className="h-3 w-3 text-muted" />
                  </button>
                );
              })}
            </div>
          )}

          {card && (
            <div className="relative mt-2">
              <HoldingShare card={card} />
              {/* 카드 오른쪽의 수익률을 가리지 않게 모서리 바깥에 */}
              <RemoveButton label="투자 카드 빼기" onClick={() => setCard(null)} className="-right-2 -top-2 h-6 w-6" />
            </div>
          )}

          {image && (
            <div className="relative mt-2">
              {/* eslint-disable-next-line @next/next/no-img-element -- 브라우저에서 줄인 data URL 이라 next/image 최적화 대상이 아님 */}
              <img src={image} alt="첨부한 사진 미리보기" className="max-h-80 w-full rounded-xl border border-foreground/10 object-cover" />
              <RemoveButton label="사진 빼기" onClick={() => setImage(null)} />
            </div>
          )}

          {error && <p className="mt-2 text-xs text-danger">{error}</p>}

          <div className="relative mt-3 flex items-center gap-1 border-t border-foreground/10 pt-3">
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => pickImage(e.target.files?.[0])} />
            <ToolButton label="사진" onClick={() => fileRef.current?.click()} disabled={busy}>
              <ImagePlus className="h-4 w-4" />
            </ToolButton>
            <ToolButton label="작품 태그" onClick={() => setPicker((p) => (p === "tag" ? null : "tag"))} active={picker === "tag"}>
              <Tag className="h-4 w-4" />
            </ToolButton>
            <ToolButton label="투자 카드" onClick={() => setPicker((p) => (p === "card" ? null : "card"))} active={picker === "card"}>
              <Briefcase className="h-4 w-4" />
            </ToolButton>
            <span className={`ml-auto text-xs tabular-nums ${text.length > FEED_MAX - 20 ? "text-amber-600" : "text-muted"}`}>
              {text.length}/{FEED_MAX}
            </span>
            <button
              type="button"
              onClick={submit}
              disabled={!canPost}
              className="ml-2 rounded-full bg-foreground px-4 py-1.5 text-sm font-bold text-background disabled:opacity-40"
            >
              {busy ? "잠시만요…" : "게시"}
            </button>

            {picker === "tag" && <TagPicker selected={tags} onToggle={toggleTag} onClose={() => setPicker(null)} />}
            {picker === "card" && (
              <Popover onClose={() => setPicker(null)}>
                <p className="px-2 pb-1 text-xs text-muted">보유 수량·평균 투자가와 실시간 수익률이 카드로 붙어요.</p>
                {heldEntries.length === 0 ? (
                  <p className="px-2 py-4 text-center text-sm text-muted">보유한 작품이 없어요.</p>
                ) : (
                  <ul className="max-h-64 overflow-y-auto">
                    {heldEntries.map(([id, h]) => (
                      <li key={id}>
                        <button
                          type="button"
                          onClick={() => attachCard(id, h)}
                          className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-foreground/[0.05]"
                        >
                          <span className="truncate font-medium">{listings.find((l) => l.id === id)?.title ?? id}</span>
                          <span className="shrink-0 text-xs text-muted tabular-nums">{groupDigits(h.qty)}주</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </Popover>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function TagPicker({ selected, onToggle, onClose }: { selected: string[]; onToggle: (id: string) => void; onClose: () => void }) {
  const { listings } = useMarket();
  const [q, setQ] = useState("");
  const shown = listings.filter((l) => !q || l.title.includes(q.trim())).slice(0, 30);
  return (
    <Popover onClose={onClose}>
      <input
        autoFocus
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="작품 이름 검색"
        aria-label="태그할 작품 검색"
        className="mb-1 w-full rounded-lg border border-foreground/15 bg-transparent px-2.5 py-1.5 text-sm outline-none focus:border-foreground/40"
      />
      <p className="px-2 pb-1 text-xs text-muted">최대 {TAG_MAX}개까지 붙일 수 있어요.</p>
      <ul className="max-h-60 overflow-y-auto">
        {shown.map((l) => {
          const on = selected.includes(l.id);
          const full = !on && selected.length >= TAG_MAX;
          return (
            <li key={l.id}>
              <button
                type="button"
                onClick={() => onToggle(l.id)}
                disabled={full}
                aria-pressed={on}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-foreground/[0.05] disabled:opacity-40"
              >
                <span role="img" aria-label={l.category} title={l.category} className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: CATEGORY_COLOR[l.category] }} />
                <span className="truncate">{l.title}</span>
                {on && <span className="ml-auto text-xs font-semibold text-up">✓</span>}
              </button>
            </li>
          );
        })}
        {shown.length === 0 && <li className="px-2 py-3 text-center text-sm text-muted">찾는 작품이 없어요.</li>}
      </ul>
    </Popover>
  );
}

// 바깥을 누르거나 Esc 로 닫히는 작은 창 (글쓰기 도구 아래)
function Popover({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && onClose();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    // 여는 클릭이 바로 닫지 않도록 다음 틱부터
    const t = setTimeout(() => document.addEventListener("mousedown", onDown));
    document.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose]);
  return (
    <div ref={ref} className="absolute left-0 top-full z-30 mt-2 w-72 rounded-2xl border border-foreground/10 bg-background p-2 shadow-xl">
      {children}
    </div>
  );
}

function ToolButton({
  label,
  onClick,
  active = false,
  disabled = false,
  children,
}: {
  label: string;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      title={label}
      className={`flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-medium transition-colors disabled:opacity-40 ${
        active ? "bg-foreground/[0.1] text-foreground" : "text-muted hover:bg-foreground/[0.06] hover:text-foreground"
      }`}
    >
      {children}
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}

function RemoveButton({
  label,
  onClick,
  className = "right-2 top-2 h-7 w-7",
}: {
  label: string;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={`absolute flex items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80 ${className}`}
    >
      <X className="h-4 w-4" />
    </button>
  );
}

// ── 글 하나 ───────────────────────────────────────────

function PostItem({
  post,
  now,
  liked,
  replies,
  onLike,
  onDelete,
  onHide,
  onReply,
  onRemoveReply,
  onTag,
}: {
  post: FeedPost;
  now: number;
  liked: boolean;
  replies: Reply[];
  onLike: () => void;
  onDelete?: () => void;
  onHide?: () => void;
  onReply: (text: string) => void;
  onRemoveReply: (id: string) => void;
  onTag: (id: string) => void;
}) {
  const { user } = useAuth();
  const { listings, lives } = useMarket();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [zoom, setZoom] = useState(false);
  const shared = Boolean(post.uid); // 회원 글: 댓글·좋아요가 모두에게 보인다
  const [sharedReplies, setSharedReplies] = useState<Reply[]>([]);
  const [replyError, setReplyError] = useState<string | null>(null);

  // 회원 글의 댓글은 펼쳤을 때만 실시간으로 받는다
  useEffect(() => {
    if (!shared || !open) return;
    return subscribeReplies(post.id, setSharedReplies);
  }, [shared, open, post.id]);

  const shownReplies = (shared ? sharedReplies : replies).filter((r) => user?.admin || r.uid === user?.id || !hasBannedWord(r.text));
  const replyTotal = shared ? post.replyCount : post.replyCount + replies.length;
  const likeTotal = shared ? post.likes : post.likes + (liked ? 1 : 0);
  const canRemoveReply = (r: Reply) =>
    !shared || Boolean(user && (r.uid === user.id || post.uid === user.id || user.admin));
  const [copied, setCopied] = useState(false);

  async function share() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/feed#${post.id}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  }

  async function sendReply() {
    const t = draft.trim();
    if (!t || !user) return;
    if (hasBannedWord(t)) return setReplyError("다른 사람을 불쾌하게 할 수 있는 말이 있어요. 고쳐서 올려 주세요.");
    setDraft("");
    if (!shared) return onReply(t);
    try {
      setReplyError(null);
      await addReply(post.id, user, t);
    } catch {
      setDraft(t);
      setReplyError("댓글을 달지 못했어요. 잠시 후 다시 시도해 주세요.");
    }
  }

  // 지운 댓글은 되돌릴 수 없어 내 댓글도 한 번 묻는다
  function removeReply(r: Reply) {
    const mine = !shared || r.uid === user?.id;
    if (!confirm(mine ? "이 댓글을 지울까요?" : `${r.author}님의 댓글을 지울까요?`)) return;
    if (!shared) return onRemoveReply(r.id);
    deleteReply(post.id, r.id).catch(() => setReplyError("댓글을 지우지 못했어요. 잠시 후 다시 시도해 주세요."));
  }

  return (
    <li id={post.id} className="flex gap-3 py-4">
      <Avatar name={post.author} src={post.avatar} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 text-sm">
          <span className="truncate font-semibold">{post.author}</span>
          {post.title && post.title !== "관객" && <TitleChip title={post.title} className="shrink-0" />}
          {shared && post.uid === user?.id && <span className="rounded bg-foreground/10 px-1 text-xs font-semibold">나</span>}
          {/* 회원 글이 아닌 분위기용 예시 글은 글마다 표시 (머리말 안내만으로는 놓친다) */}
          {!shared && <span className="shrink-0 rounded bg-foreground/[0.06] px-1 text-xs text-muted">예시 글</span>}
          <span className="shrink-0 text-xs text-muted">· {timeAgo(post.at, now)}</span>
          {onDelete && (
            <button
              type="button"
              onClick={onDelete}
              aria-label="글 삭제"
              title={post.uid === user?.id ? "글 삭제" : "글 삭제 (관리자)"}
              className="ml-auto rounded-full p-1 text-muted hover:bg-red-600/10 hover:text-danger"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
          {!onDelete && onHide && (
            <button
              type="button"
              onClick={onHide}
              aria-label="이 글 숨기기"
              title="이 글 숨기기 (내 화면에서만)"
              className="ml-auto rounded-full p-1 text-muted hover:bg-foreground/[0.06] hover:text-foreground"
            >
              <EyeOff className="h-4 w-4" />
            </button>
          )}
        </div>

        {post.text && <p className="mt-1 whitespace-pre-wrap break-words text-[15px] leading-relaxed">{post.text}</p>}

        {post.tags.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {post.tags.map((id) => {
              const l = listings.find((x) => x.id === id);
              const live = lives[id];
              if (!l) return null;
              const rate = live ? ((live.price - live.prevClose) / live.prevClose) * 100 : 0;
              return (
                <span key={id} className="flex items-center overflow-hidden rounded-full border border-foreground/10 text-xs">
                  <Link href={`/listing/${id}`} className="flex items-center gap-1 py-0.5 pl-2 pr-1.5 font-medium hover:bg-foreground/[0.05]">
                    {l.title}
                    {live && <span className={`tabular-nums ${toneOf(rate)}`}>{pct(rate)}</span>}
                  </Link>
                  <button
                    type="button"
                    onClick={() => onTag(id)}
                    title={`${l.title} 글만 보기`}
                    aria-label={`${l.title} 글만 보기`}
                    className="border-l border-foreground/10 px-1.5 py-0.5 text-muted hover:bg-foreground/[0.05] hover:text-foreground"
                  >
                    #
                  </button>
                </span>
              );
            })}
          </div>
        )}

        {post.card && (
          <div className="mt-2">
            <HoldingShare card={post.card} />
          </div>
        )}

        {post.image && (
          <button type="button" onClick={() => setZoom(true)} className="mt-2 block w-full" aria-label="사진 크게 보기">
            {/* eslint-disable-next-line @next/next/no-img-element -- 브라우저에서 줄인 data URL 이라 next/image 최적화 대상이 아님 */}
            <img src={post.image} alt={`${post.author}님이 올린 사진`} className="max-h-[420px] w-full rounded-xl border border-foreground/10 object-cover" />
          </button>
        )}

        <div className="mt-2 flex items-center gap-1 text-xs text-muted">
          <ActionButton onClick={() => setOpen((o) => !o)} label="댓글" active={open}>
            <MessageCircle className="h-4 w-4" />
            <span className="tabular-nums">{replyTotal}</span>
          </ActionButton>
          <ActionButton onClick={onLike} label={liked ? "좋아요 취소" : "좋아요"} active={liked} activeClass="text-up">
            <Heart className={`h-4 w-4 ${liked ? "fill-current" : ""}`} />
            <span className="tabular-nums">{likeTotal}</span>
          </ActionButton>
          <ActionButton onClick={share} label="링크 복사">
            <Link2 className="h-4 w-4" />
            <span>{copied ? "복사됨" : "공유"}</span>
          </ActionButton>
        </div>

        {open && (
          <div className="mt-2 rounded-xl bg-foreground/[0.03] p-3">
            {!shared && post.replyCount > 0 && replies.length === 0 && (
              <p className="pb-2 text-xs text-muted">다른 투자자 댓글 {post.replyCount}개는 모의 수치예요.</p>
            )}
            {replyError && <p className="pb-2 text-xs text-danger">{replyError}</p>}
            {shownReplies.length > 0 && (
              <ul className="mb-2 flex flex-col gap-2">
                {shownReplies.map((r) => (
                  <li key={r.id} className="flex gap-2 text-sm">
                    <Avatar name={r.author} src={r.avatar} size="sm" />
                    <div className="min-w-0 flex-1">
                      <span className="font-semibold">{r.author}</span>{" "}
                      <span className="text-xs text-muted">· {timeAgo(r.at, now)}</span>
                      <p className="whitespace-pre-wrap break-words">{r.text}</p>
                    </div>
                    {canRemoveReply(r) && (
                      <button
                        type="button"
                        onClick={() => removeReply(r)}
                        aria-label="댓글 삭제"
                        title={!shared || r.uid === user?.id ? "댓글 삭제" : "댓글 삭제 (관리자·글쓴이)"}
                        className="-m-1.5 self-start rounded-full p-1.5 text-muted hover:bg-red-600/10 hover:text-danger"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {user ? (
              <div className="flex gap-2">
                <input
                  value={draft}
                  maxLength={REPLY_MAX}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && sendReply()}
                  placeholder="댓글 달기"
                  aria-label="댓글 입력"
                  className="min-w-0 flex-1 rounded-lg border border-foreground/15 bg-transparent px-2.5 py-1.5 text-sm outline-none focus:border-foreground/40"
                />
                <button
                  type="button"
                  onClick={sendReply}
                  disabled={!draft.trim()}
                  className="rounded-lg bg-foreground px-3 text-sm font-semibold text-background disabled:opacity-40"
                >
                  등록
                </button>
              </div>
            ) : (
              <p className="text-xs text-muted">로그인하면 댓글을 달 수 있어요.</p>
            )}
          </div>
        )}
      </div>

      {zoom && post.image && (
        <div
          role="dialog"
          aria-modal
          aria-label="사진 크게 보기"
          onClick={() => setZoom(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- 브라우저에서 줄인 data URL */}
          <img src={post.image} alt={`${post.author}님이 올린 사진`} className="max-h-full max-w-full rounded-xl" />
          <button
            type="button"
            onClick={() => setZoom(false)}
            aria-label="닫기"
            className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      )}
    </li>
  );
}

function ActionButton({
  onClick,
  label,
  active = false,
  activeClass = "text-foreground",
  children,
}: {
  onClick: () => void;
  label: string;
  active?: boolean;
  activeClass?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={`flex items-center gap-1 rounded-full px-2 py-1 hover:bg-foreground/[0.06] ${active ? activeClass : "hover:text-foreground"}`}
    >
      {children}
    </button>
  );
}

// 보유 주식 카드: 수량·평균 투자가는 올린 때 값, 수익률·가치는 지금 실시간 값
function HoldingShare({ card }: { card: HoldingCard }) {
  const { listings, lives } = useMarket();
  const l: Listing | undefined = listings.find((x) => x.id === card.listingId);
  const price = lives[card.listingId]?.price ?? card.avg;
  const rate = ((price - card.avg) / card.avg) * 100;
  if (!l) return null;
  return (
    <Link
      href={`/listing/${l.id}`}
      className="flex items-center gap-3 rounded-xl border border-foreground/10 bg-foreground/[0.03] p-3 hover:bg-foreground/[0.06]"
    >
      <span className="h-9 w-1 shrink-0 rounded-full" style={{ backgroundColor: CATEGORY_COLOR[l.category] }} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{l.title}</span>
        <span className="text-xs text-muted tabular-nums">
          {groupDigits(card.qty)}주 · 평균 {won(card.avg)}
        </span>
      </span>
      <span className="text-right tabular-nums">
        <span className={`block text-sm font-bold ${toneOf(rate)}`}>{pct(rate)}</span>
        <span className="text-xs text-muted">{won(price * card.qty)}</span>
      </span>
    </Link>
  );
}

function Avatar({ name, src, size = "md" }: { name: string; src?: string; size?: "sm" | "md" }) {
  const cls = size === "sm" ? "h-7 w-7 text-xs" : "h-10 w-10 text-sm";
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element -- 로그인 제공자 프로필 사진 (외부 주소)
    return <img src={src} alt="" className={`${cls} shrink-0 rounded-full object-cover`} />;
  }
  return (
    <span className={`${cls} flex shrink-0 items-center justify-center rounded-full bg-foreground/10 font-bold`} aria-hidden>
      {name.slice(0, 1)}
    </span>
  );
}

// 많이 이야기되는 작품: 피드 글에 붙은 태그 수 순
function Trending({ posts, onPick, active }: { posts: FeedPost[]; onPick: (id: string | null) => void; active: string | null }) {
  const { listings, lives } = useMarket();
  const counts = new Map<string, number>();
  for (const p of posts) for (const t of p.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  if (top.length === 0) return null; // 작품을 단 회원 글이 아직 없으면 빈 상자 대신 숨긴다
  return (
    <div className="rounded-2xl border border-foreground/10 p-4">
      <h2 className="text-sm font-semibold">많이 이야기되는 작품</h2>
      <ol className="mt-2 flex flex-col">
        {top.map(([id, n], i) => {
          const l = listings.find((x) => x.id === id);
          const live = lives[id];
          if (!l) return null;
          const rate = live ? ((live.price - live.prevClose) / live.prevClose) * 100 : 0;
          return (
            <li key={id}>
              <button
                type="button"
                onClick={() => onPick(active === id ? null : id)}
                aria-pressed={active === id}
                className={`flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-foreground/[0.05] ${
                  active === id ? "bg-foreground/[0.06]" : ""
                }`}
              >
                <span className="w-4 text-xs font-semibold text-muted tabular-nums">{i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{l.title}</span>
                  <span className="text-xs text-muted">글 {n}개</span>
                </span>
                {live && <span className={`text-xs font-medium tabular-nums ${toneOf(rate)}`}>{pct(rate)}</span>}
              </button>
            </li>
          );
        })}
      </ol>
      <p className="mt-2 text-xs text-muted">누르면 그 작품 글만 모아 봐요.</p>
    </div>
  );
}
