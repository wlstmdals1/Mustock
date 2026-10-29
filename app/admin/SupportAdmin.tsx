"use client";

import { useEffect, useMemo, useState } from "react";
import { RefreshCw, Trash2 } from "lucide-react";
import { timeAgo } from "@/app/lib/feed";
import {
  answerTicket,
  deleteTicket,
  KIND_LABEL,
  loadTickets,
  STATUS_CLASS,
  STATUS_LABEL,
  TICKET_BODY_MAX,
  type Ticket,
  type TicketKind,
  type TicketStatus,
} from "@/app/lib/support";

const KIND_FILTERS: (TicketKind | "all")[] = ["all", "bug", "question", "listing"];
const STATUSES: TicketStatus[] = ["open", "progress", "answered"];

// 관리자: 고객센터 글 보기·답변·상태 바꾸기. 답변을 달면 쓴 회원의 고객센터 내역과 🔔 알림에 바로 나온다
export function SupportAdmin({ onFindListing }: { onFindListing: (title: string) => void }) {
  const [tickets, setTickets] = useState<Ticket[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [kind, setKind] = useState<TicketKind | "all">("all");
  const [onlyOpen, setOnlyOpen] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    loadTickets()
      .then((list) => {
        if (!alive) return;
        setTickets(list);
        setNow(Date.now());
        setError(null);
      })
      .catch(() => alive && setError("고객센터 글을 불러오지 못했어요. Firestore 규칙(support)을 게시했는지 확인해 주세요."));
    return () => {
      alive = false;
    };
  }, [reloadKey]);

  const shown = useMemo(
    () => (tickets ?? []).filter((t) => (kind === "all" || t.kind === kind) && (!onlyOpen || t.status !== "answered")),
    [tickets, kind, onlyOpen]
  );
  const count = (k: TicketKind | "all") =>
    (tickets ?? []).filter((t) => (k === "all" || t.kind === k) && t.status !== "answered").length;
  const current = tickets?.find((t) => t.id === selected) ?? null;

  function patch(id: string, change: Partial<Ticket> | null) {
    setTickets((list) =>
      change ? (list?.map((t) => (t.id === id ? { ...t, ...change } : t)) ?? null) : (list?.filter((t) => t.id !== id) ?? null)
    );
  }

  return (
    <div className="grid items-start gap-5 @page-split:grid-cols-[minmax(0,1fr)_440px]">
      <section className="min-w-0 rounded-2xl border border-foreground/10">
        <div className="flex flex-wrap items-center gap-2 border-b border-foreground/10 p-3">
          <div className="flex gap-1 rounded-lg bg-foreground/[0.05] p-1 text-xs">
            {KIND_FILTERS.map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setKind(k)}
                aria-pressed={kind === k}
                className={`rounded-md px-2.5 py-1 font-semibold ${kind === k ? "bg-background shadow-sm" : "text-muted hover:text-foreground"}`}
              >
                {k === "all" ? "전체" : KIND_LABEL[k]}
                {count(k) > 0 && <span className="ml-1 text-red-500">{count(k)}</span>}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-1.5 text-sm text-muted">
            <input type="checkbox" checked={onlyOpen} onChange={(e) => setOnlyOpen(e.target.checked)} />
            답변 안 한 글만
          </label>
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
        {tickets === null && !error ? (
          <p className="py-12 text-center text-sm text-muted">불러오는 중…</p>
        ) : shown.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted">{onlyOpen ? "답변할 글이 없어요" : "아직 글이 없어요"}</p>
        ) : (
          <ul className="divide-y divide-foreground/5">
            {shown.map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  onClick={() => setSelected(t.id)}
                  className={`block w-full px-3 py-3 text-left ${t.id === selected ? "bg-accent/[0.08]" : "hover:bg-accent/[0.04]"}`}
                >
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className={`rounded px-1.5 py-0.5 font-semibold ${STATUS_CLASS[t.status]}`}>{STATUS_LABEL[t.status]}</span>
                    <span className="font-medium">{KIND_LABEL[t.kind]}</span>
                    <span className="text-muted">
                      · {t.author} · {timeAgo(t.at, now)}
                    </span>
                  </div>
                  <p className="mt-1 truncate font-semibold">
                    {t.category && <span className="text-muted">[{t.category}] </span>}
                    {t.title}
                  </p>
                  {t.body && <p className="mt-0.5 line-clamp-2 break-words text-sm text-muted">{t.body}</p>}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="min-w-0 rounded-2xl border border-foreground/10 p-4 @page-split:sticky @page-split:top-20">
        {current ? (
          <TicketDetail key={current.id} t={current} onChanged={(c) => patch(current.id, c)} onFindListing={onFindListing} />
        ) : (
          <p className="py-10 text-center text-sm text-muted">목록에서 글을 고르면 내용과 답변 칸이 보여요.</p>
        )}
      </section>
    </div>
  );
}

function TicketDetail({
  t,
  onChanged,
  onFindListing,
}: {
  t: Ticket;
  onChanged: (change: Partial<Ticket> | null) => void;
  onFindListing: (title: string) => void;
}) {
  const [reply, setReply] = useState(t.reply ?? "");
  const [status, setStatus] = useState<TicketStatus>(t.status === "open" && !t.reply ? "answered" : t.status);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function save() {
    setBusy(true);
    setMsg(null);
    try {
      await answerTicket(t.id, status, reply);
      onChanged({ status, reply: reply.trim() || undefined, repliedAt: reply.trim() ? Date.now() : undefined });
      setMsg({ ok: true, text: "저장했어요." });
    } catch {
      setMsg({ ok: false, text: "저장하지 못했어요. 관리자 계정인지, Firestore 규칙(support)을 게시했는지 확인해 주세요." });
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!confirm(`'${t.title}' 글을 지울까요?`)) return;
    setBusy(true);
    try {
      await deleteTicket(t.id);
      onChanged(null);
    } catch {
      setMsg({ ok: false, text: "지우지 못했어요." });
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div>
        <div className="flex items-center gap-1.5 text-xs">
          <span className={`rounded px-1.5 py-0.5 font-semibold ${STATUS_CLASS[t.status]}`}>{STATUS_LABEL[t.status]}</span>
          <span className="font-medium">{KIND_LABEL[t.kind]}</span>
          {t.category && <span className="text-muted">· {t.category}</span>}
        </div>
        <h2 className="mt-1.5 break-words text-lg font-bold">{t.title}</h2>
        <p className="text-xs text-muted">
          {t.author} · {new Date(t.at).toLocaleString("ko-KR")}
        </p>
        <p className="truncate font-mono text-[10px] text-muted/70">{t.uid}</p>
      </div>

      <div className="rounded-xl bg-foreground/[0.04] p-3 text-sm">
        {t.where && <p className="mb-1 text-xs text-muted">화면: {t.where}</p>}
        <p className="whitespace-pre-wrap break-words leading-relaxed">{t.body || <span className="text-muted">내용 없음</span>}</p>
        {t.ua && <p className="mt-2 break-all text-[10px] text-muted/80">{t.ua}</p>}
      </div>

      {t.kind === "listing" && (
        <button
          type="button"
          onClick={() => onFindListing(t.title)}
          className="h-9 rounded-lg border border-foreground/15 text-sm font-semibold hover:bg-accent/10"
        >
          상장 관리에서 &lsquo;{t.title}&rsquo; 찾기
        </button>
      )}

      <label className="flex flex-col gap-1 text-sm">
        <span className="flex justify-between text-muted">
          답변
          <span className="tabular-nums">
            {reply.length}/{TICKET_BODY_MAX}
          </span>
        </span>
        <textarea
          value={reply}
          maxLength={TICKET_BODY_MAX}
          rows={6}
          onChange={(e) => setReply(e.target.value)}
          placeholder="회원에게 보일 답변"
          className="resize-none rounded-lg border border-foreground/15 bg-transparent p-3 leading-relaxed outline-none focus:border-foreground/40"
        />
      </label>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted">상태</span>
        {STATUSES.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setStatus(s)}
            aria-pressed={status === s}
            className={`rounded-full px-3 py-1 font-semibold ${status === s ? STATUS_CLASS[s] + " ring-1 ring-current" : "bg-foreground/[0.05] text-muted"}`}
          >
            {STATUS_LABEL[s]}
          </button>
        ))}
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={save}
          disabled={busy}
          className="h-9 flex-1 rounded-lg bg-foreground text-sm font-semibold text-background disabled:opacity-40"
        >
          저장
        </button>
        <button
          type="button"
          onClick={remove}
          disabled={busy}
          title="삭제"
          aria-label="삭제"
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-foreground/10 text-muted hover:bg-red-600/10 hover:text-red-600 disabled:opacity-40"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
      {msg && (
        <p role="status" className={`text-sm ${msg.ok ? "text-muted" : "text-red-600"}`}>
          {msg.text}
        </p>
      )}
      <p className="text-[11px] text-muted">
        답변은 쓴 회원의 고객센터 내역과 🔔 알림에 바로 나와요. 상장 건의는 상장 관리 탭에서 작품을 찾아 바로 상장할 수 있어요.
      </p>
    </div>
  );
}
