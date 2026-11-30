"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ExternalLink, ImageIcon, MessageCircle, RefreshCw, Search, Heart, Trash2 } from "lucide-react";
import { deleteFeedPost, deleteTalk, loadRecentPosts, loadRecentTalks } from "@/app/lib/community";
import { timeAgo, type Post } from "@/app/lib/feed";
import { useMarket } from "@/app/lib/market";
import type { FeedPost } from "@/app/lib/social";
import { deleteWreath, loadRecentWreaths, type Wreath } from "@/app/lib/wreaths";
import { WREATH } from "@/app/lib/wreath-core";

// 관리자: 회원들이 올린 피드 글·토론 글·응원 화환(리본 문구)을 최신순으로 모아 보고 지운다 (모의 글은 서버에 없어서 대상이 아님)
// 피드 글을 지우면 달린 댓글도 함께 지워진다. 댓글 하나만 지울 때는 피드 화면에서 바로 지우면 된다.
type Kind = "feed" | "talk" | "wreath";
type Talk = Post & { listingId: string };

const matches = (p: { author: string; text: string }, q: string) =>
  !q || p.author.toLowerCase().includes(q) || p.text.toLowerCase().includes(q);

export function PostsAdmin() {
  const { listings } = useMarket();
  const [kind, setKind] = useState<Kind>("feed");
  const [feed, setFeed] = useState<FeedPost[] | null>(null);
  const [talks, setTalks] = useState<Talk[] | null>(null);
  const [wreaths, setWreaths] = useState<Wreath[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [query, setQuery] = useState("");
  const titleOf = (id: string) => listings.find((l) => l.id === id)?.title ?? id;

  useEffect(() => {
    let alive = true;
    // 화환은 따로 받는다 (화환 규칙을 아직 게시하지 않았어도 피드·토론 글은 보이게)
    loadRecentWreaths()
      .then((list) => alive && setWreaths(list))
      .catch(() => alive && setWreaths([]));
    Promise.all([loadRecentPosts(), loadRecentTalks()])
      .then(([f, t]) => {
        if (!alive) return;
        setFeed(f);
        setTalks(t);
        setError(null);
        setNow(Date.now());
      })
      .catch(() => {
        if (alive) setError("글을 불러오지 못했어요. Firestore 규칙(posts·talks)을 게시했는지 확인해 주세요.");
      });
    return () => {
      alive = false;
    };
  }, [reloadKey]);

  const q = query.trim().toLowerCase();
  const shownFeed = useMemo(() => (feed ?? []).filter((p) => matches(p, q)), [feed, q]);
  const shownTalks = useMemo(() => (talks ?? []).filter((p) => matches(p, q)), [talks, q]);
  const shownWreaths = useMemo(() => (wreaths ?? []).filter((w) => matches(w, q)), [wreaths, q]);
  const loading = kind === "feed" ? feed === null : kind === "talk" ? talks === null : wreaths === null;
  const count = kind === "feed" ? shownFeed.length : kind === "talk" ? shownTalks.length : shownWreaths.length;

  async function removeFeed(p: FeedPost) {
    if (!confirm(`${p.author}님의 피드 글을 지울까요? 달린 댓글 ${p.replyCount}개도 함께 지워져요.`)) return;
    try {
      await deleteFeedPost(p.id);
      setFeed((list) => list?.filter((x) => x.id !== p.id) ?? null);
    } catch {
      setError("글을 지우지 못했어요. 잠시 후 다시 시도해 주세요.");
    }
  }

  async function removeTalk(p: Talk) {
    if (!confirm(`${p.author}님의 토론 글을 지울까요?`)) return;
    try {
      await deleteTalk(p.id);
      setTalks((list) => list?.filter((x) => x.id !== p.id) ?? null);
    } catch {
      setError("글을 지우지 못했어요. 잠시 후 다시 시도해 주세요.");
    }
  }

  async function removeWreath(w: Wreath) {
    if (!confirm(`${w.author}님의 화환(“${w.text}”)을 치울까요? 보낸 사람이 쓴 돈은 돌려주지 않아요.`)) return;
    try {
      await deleteWreath(w.id);
      setWreaths((list) => list?.filter((x) => x.id !== w.id) ?? null);
    } catch {
      setError("화환을 치우지 못했어요. 잠시 후 다시 시도해 주세요.");
    }
  }

  return (
    <section className="rounded-2xl border border-foreground/10">
      <div className="flex flex-wrap items-center gap-2 border-b border-foreground/10 p-3">
        <div className="flex gap-1 rounded-lg bg-foreground/[0.05] p-1 text-sm">
          {(
            [
              ["feed", `피드 글 ${feed?.length ?? ""}`],
              ["talk", `토론 글 ${talks?.length ?? ""}`],
              ["wreath", `화환 ${wreaths?.length ?? ""}`],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setKind(k)}
              aria-pressed={kind === k}
              className={`rounded-md px-3 py-1 font-semibold ${kind === k ? "bg-background shadow-sm" : "text-muted hover:text-foreground"}`}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-lg bg-foreground/[0.05] px-3 text-sm">
          <Search className="h-4 w-4 shrink-0 text-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="글쓴이·내용 검색"
            aria-label="글 검색"
            className="w-full bg-transparent outline-none placeholder:text-muted"
          />
        </label>
        <button
          type="button"
          onClick={() => setReloadKey((k) => k + 1)}
          className="flex h-9 items-center gap-1.5 rounded-lg border border-foreground/10 px-3 text-sm hover:bg-accent/10"
        >
          <RefreshCw className="h-4 w-4" />
          새로고침
        </button>
      </div>

      {error && (
        <p role="alert" className="m-3 rounded-lg bg-red-600/10 px-3 py-2 text-sm text-danger">
          {error}
        </p>
      )}

      {loading && !error ? (
        <p className="py-12 text-center text-sm text-muted">불러오는 중…</p>
      ) : count === 0 ? (
        <p className="py-12 text-center text-sm text-muted">{q ? "검색 결과가 없어요" : kind === "wreath" ? "아직 보낸 화환이 없어요" : "아직 회원이 올린 글이 없어요"}</p>
      ) : (
        <ul className="divide-y divide-foreground/5">
          {kind === "feed"
            ? shownFeed.map((p) => (
                <Item
                  key={p.id}
                  author={p.author}
                  at={timeAgo(p.at, now)}
                  text={p.text}
                  meta={
                    <>
                      {p.image && (
                        <span className="flex items-center gap-0.5">
                          <ImageIcon className="h-3.5 w-3.5" /> 사진
                        </span>
                      )}
                      {p.tags.length > 0 && <span>#{p.tags.map(titleOf).join(" #")}</span>}
                      <span className="flex items-center gap-0.5">
                        <Heart className="h-3.5 w-3.5" /> {p.likes}
                      </span>
                      <span className="flex items-center gap-0.5">
                        <MessageCircle className="h-3.5 w-3.5" /> {p.replyCount}
                      </span>
                    </>
                  }
                  onDelete={() => removeFeed(p)}
                />
              ))
            : kind === "wreath"
            ? shownWreaths.map((w) => (
                <Item
                  key={w.id}
                  author={w.author}
                  at={timeAgo(w.at, now)}
                  text={w.text}
                  href={`/listing/${w.listingId}/talk`}
                  meta={
                    <>
                      <span className="font-medium text-foreground">{titleOf(w.listingId)}</span>
                      <span>{WREATH[w.tier].name}</span>
                    </>
                  }
                  onDelete={() => removeWreath(w)}
                />
              ))
            : shownTalks.map((p) => (
                <Item
                  key={p.id}
                  author={p.author}
                  at={timeAgo(p.at, now)}
                  text={p.text}
                  href={`/listing/${p.listingId}/talk`}
                  meta={
                    <>
                      <span className="font-medium text-foreground">{titleOf(p.listingId)}</span>
                      {p.stance && (
                        <span className={p.stance === "up" ? "text-up" : "text-down"}>
                          {p.stance === "up" ? "▲ 상승 예상" : "▼ 하락 예상"}
                        </span>
                      )}
                      <span>{p.holding > 0 ? `보유 ${p.holding}주` : "미보유"}</span>
                      <span className="flex items-center gap-0.5">
                        <Heart className="h-3.5 w-3.5" /> {p.likes}
                      </span>
                    </>
                  }
                  onDelete={() => removeTalk(p)}
                />
              ))}
        </ul>
      )}
      <p className="border-t border-foreground/10 px-3 py-2 text-xs text-muted">
        최근 200개까지 보여요. 분위기를 위한 모의 글은 서버에 없어서 여기에 나오지 않아요. 댓글 하나만 지울 때는 피드에서 글을 펼쳐 바로 지우면 돼요. 화환은 리본 문구가 내용이고, 7일이 지나 작품 화면에서 내려간 화환도 보여요.
      </p>
    </section>
  );
}

function Item({
  author,
  at,
  text,
  href,
  meta,
  onDelete,
}: {
  author: string;
  at: string;
  text: string;
  href?: string; // 새 탭에서 볼 화면 (피드를 빼서 피드 글은 없다)
  meta: React.ReactNode;
  onDelete: () => void;
}) {
  return (
    <li className="flex gap-3 px-3 py-3">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 text-sm">
          <span className="truncate font-semibold">{author}</span>
          <span className="shrink-0 text-xs text-muted">· {at}</span>
        </div>
        {text && <p className="mt-0.5 line-clamp-3 whitespace-pre-wrap break-words text-sm">{text}</p>}
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted">{meta}</div>
      </div>
      <div className="flex shrink-0 items-start gap-1">
        {href && (
        <Link
          href={href}
          target="_blank"
          title="새 탭에서 보기"
          aria-label="새 탭에서 보기"
          className="rounded-md p-1.5 text-muted hover:bg-accent/10 hover:text-foreground"
        >
          <ExternalLink className="h-4 w-4" />
        </Link>
        )}
        <button
          type="button"
          onClick={onDelete}
          title="삭제"
          aria-label="삭제"
          className="rounded-md p-1.5 text-muted hover:bg-red-600/10 hover:text-danger"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </li>
  );
}
