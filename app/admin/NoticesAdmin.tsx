"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ExternalLink, RefreshCw, Trash2 } from "lucide-react";
import { useAuth } from "@/app/lib/auth-context";
import { useMarket } from "@/app/lib/market";
import { timeAgo } from "@/app/lib/feed";
import { statusText, type Disclosure } from "@/app/lib/data";
import {
  ALL_LISTINGS,
  createNotice,
  deleteNotice,
  loadRecentNotices,
  NOTICE_BODY_MAX,
  NOTICE_TITLE_MAX,
  type Notice,
} from "@/app/lib/notices";

const IMPACTS: Disclosure["impact"][] = ["중립", "호재", "악재"];
const IMPACT_CLASS: Record<Disclosure["impact"], string> = {
  호재: "bg-red-600/10 text-red-600",
  악재: "bg-blue-600/10 text-blue-600",
  중립: "bg-foreground/10 text-muted",
};

// 관리자: 공지 쓰기·지우기. 모든 공지는 공지사항(/notices)에, 작품을 고른 공지는 그 작품의 뉴스·공시 탭에도 나온다
export function NoticesAdmin() {
  const { user } = useAuth();
  const { listings } = useMarket();
  const [listingId, setListingId] = useState(ALL_LISTINGS);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [impact, setImpact] = useState<Disclosure["impact"]>("중립");
  const [saving, setSaving] = useState(false);
  const [notices, setNotices] = useState<Notice[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  // 작품 목록: 분야·상태 순서 그대로, 제목으로 찾기 쉽게 가나다순
  const options = useMemo(
    () => [...listings].sort((a, b) => a.title.localeCompare(b.title, "ko")),
    [listings]
  );
  const titleOf = (id: string) => (id === ALL_LISTINGS ? "사이트 공지" : listings.find((l) => l.id === id)?.title ?? id);

  useEffect(() => {
    let alive = true;
    loadRecentNotices()
      .then((list) => {
        if (!alive) return;
        setNotices(list);
        setNow(Date.now());
        setError(null);
      })
      .catch(() => alive && setError("공시를 불러오지 못했어요. Firestore 규칙(notices)을 게시했는지 확인해 주세요."));
    return () => {
      alive = false;
    };
  }, [reloadKey]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);
    setError(null);
    setDone(null);
    try {
      await createNotice(user?.name ?? "관리자", { listingId, title, body, impact });
      setDone(`'${titleOf(listingId)}'에 공시를 올렸어요.`);
      setTitle("");
      setBody("");
      setImpact("중립");
      setReloadKey((k) => k + 1);
    } catch {
      setError("공시를 올리지 못했어요. 관리자 계정인지, Firestore 규칙(notices)을 게시했는지 확인해 주세요.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(n: Notice) {
    if (!confirm(`'${n.title}' 공시를 지울까요?`)) return;
    try {
      await deleteNotice(n.id);
      setNotices((list) => list?.filter((x) => x.id !== n.id) ?? null);
    } catch {
      setError("공시를 지우지 못했어요. 잠시 후 다시 시도해 주세요.");
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <form onSubmit={submit} className="flex flex-col gap-3 rounded-2xl border border-foreground/10 p-4">
        <h2 className="font-bold">공시 쓰기</h2>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted">작품</span>
          <select
            value={listingId}
            onChange={(e) => setListingId(e.target.value)}
            className="h-10 rounded-lg border border-foreground/15 bg-background px-3"
          >
            <option value={ALL_LISTINGS}>사이트 공지 (공지사항에만)</option>
            {options.map((l) => (
              <option key={l.id} value={l.id}>
                {l.title} · {statusText(l) ?? l.category}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="flex justify-between text-muted">
            제목
            <span className="tabular-nums">
              {title.length}/{NOTICE_TITLE_MAX}
            </span>
          </span>
          <input
            value={title}
            maxLength={NOTICE_TITLE_MAX}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="예: 관객과의 대화(GV) 추가 편성"
            className="h-10 rounded-lg border border-foreground/15 bg-transparent px-3 outline-none focus:border-foreground/40"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="flex justify-between text-muted">
            내용 (선택)
            <span className="tabular-nums">
              {body.length}/{NOTICE_BODY_MAX}
            </span>
          </span>
          <textarea
            value={body}
            maxLength={NOTICE_BODY_MAX}
            rows={4}
            onChange={(e) => setBody(e.target.value)}
            className="resize-none rounded-lg border border-foreground/15 bg-transparent p-3 leading-relaxed outline-none focus:border-foreground/40"
          />
        </label>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted">분류</span>
          {IMPACTS.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setImpact(k)}
              aria-pressed={impact === k}
              className={`rounded-full px-3 py-1 font-semibold ${impact === k ? IMPACT_CLASS[k] + " ring-1 ring-current" : "bg-foreground/[0.05] text-muted"}`}
            >
              {k}
            </button>
          ))}
          <button
            type="submit"
            disabled={!title.trim() || saving}
            className="ml-auto rounded-lg bg-foreground px-4 py-2 font-semibold text-background disabled:opacity-40"
          >
            {saving ? "올리는 중…" : "공시 올리기"}
          </button>
        </div>
        {done && <p className="rounded-lg bg-green-600/10 px-3 py-2 text-sm text-green-600">{done}</p>}
      </form>

      <section className="rounded-2xl border border-foreground/10">
        <div className="flex items-center gap-2 border-b border-foreground/10 p-3">
          <h2 className="font-bold">올린 공시 {notices?.length ?? ""}</h2>
          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            className="ml-auto flex h-9 items-center gap-1.5 rounded-lg border border-foreground/10 px-3 text-sm hover:bg-accent/10"
          >
            <RefreshCw className="h-4 w-4" />
            새로고침
          </button>
        </div>
        {error && (
          <p role="alert" className="m-3 rounded-lg bg-red-600/10 px-3 py-2 text-sm text-red-600">
            {error}
          </p>
        )}
        {notices === null && !error ? (
          <p className="py-12 text-center text-sm text-muted">불러오는 중…</p>
        ) : !notices?.length ? (
          <p className="py-12 text-center text-sm text-muted">아직 올린 공시가 없어요</p>
        ) : (
          <ul className="divide-y divide-foreground/5">
            {notices.map((n) => (
              <li key={n.id} className="flex gap-3 px-3 py-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className={`rounded px-1.5 py-0.5 font-semibold ${IMPACT_CLASS[n.impact]}`}>{n.impact}</span>
                    <span className="font-medium">{titleOf(n.listingId)}</span>
                    <span className="text-muted">
                      · {n.author} · {timeAgo(n.at, now)}
                    </span>
                  </div>
                  <p className="mt-1 font-semibold">{n.title}</p>
                  {n.body && <p className="mt-0.5 line-clamp-3 whitespace-pre-wrap break-words text-sm text-muted">{n.body}</p>}
                </div>
                <div className="flex shrink-0 items-start gap-1">
                  {n.listingId !== ALL_LISTINGS && (
                    <Link
                      href={`/listing/${n.listingId}/news`}
                      target="_blank"
                      title="작품 뉴스·공시에서 보기"
                      aria-label="작품 뉴스·공시에서 보기"
                      className="rounded-md p-1.5 text-muted hover:bg-accent/10 hover:text-foreground"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => remove(n)}
                    title="삭제"
                    aria-label="삭제"
                    className="rounded-md p-1.5 text-muted hover:bg-red-600/10 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="border-t border-foreground/10 px-3 py-2 text-[11px] text-muted">
          올린 공지는 공지사항에 나오고(1분 안), 작품을 고르면 그 작품의 뉴스·공시 탭에도 바로 나와요. &lsquo;사이트 공지&rsquo;는 공지사항에만 나와요. 새 공지가 올라오면 머리글 📣 버튼에 빨간 점이 떠요. 작품을 고른 호재·악재 공시는 올리는 즉시 그 작품 가치를 ±3% 움직이고, 효과는 사흘에 걸쳐 사라져요. 박스오피스·상장 공시는 자동으로 만들어져서 여기에 없어요.
        </p>
      </section>
    </div>
  );
}
