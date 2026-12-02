"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { BookOpen, FileUp, X } from "lucide-react";
import { Sheet } from "@/app/components/Sheet";
import { useAuth } from "@/app/lib/auth-context";
import { importEntries, LOAD_MAX, undoImport } from "@/app/lib/diary";
import { IMPORT_MAX, parseDiaryImport, type ImportRow } from "@/app/lib/diary-import";
import { DIARY_CATEGORY_COLOR, type DiaryCategory, type DiaryEntry } from "@/app/lib/diary-stats";

const EXAMPLE = "2024.05.03 뮤지컬 레베카\n2024-06-12 19:30 연극 햄릿\n24.7.1 영화 파묘 | 친구랑 봤다";
const FILE_MAX = 2_000_000;
const CATEGORIES: DiaryCategory[] = ["뮤지컬", "연극", "영화"];
// 건너뛰는 까닭마다 고치는 법 한 마디
const HINT: Record<string, string> = {
  "날짜를 읽지 못했어요": "연도까지 적어 주세요 (예: 2024.5.3)",
  "작품 이름이 없어요": "날짜 뒤에 작품 이름을 적어 주세요",
};
const dot = (date: string) => date.replace(/-/g, ".");

// 가져온 기록 한 줄 요약: 가장 이른 날과 가장 많이 본 작품 (완료 화면)
function importSummary(rows: ImportRow[]) {
  const first = rows.reduce((a, r) => (r.date < a ? r.date : a), rows[0].date);
  const counts = new Map<string, { title: string; n: number }>();
  for (const r of rows) {
    const k = `${r.category}|${r.title.replace(/\s+/g, "")}`;
    counts.set(k, { title: r.title, n: (counts.get(k)?.n ?? 0) + 1 });
  }
  const top = [...counts.values()].reduce((a, c) => (c.n > a.n ? c : a));
  return { first, top: top.n >= 2 ? top : null };
}

// 기록 가져오기: 다른 앱·메모장·엑셀에 적어 둔 지난 기록을 붙여 넣거나 파일로 골라 한꺼번에 일지에 붙인다.
// 글은 이 브라우저 안에서 읽고(diary-import), 기록으로 바뀐 것만 내 일지에 저장한다 — 서버로 글을 보내지 않는다
export function ImportSheet({ entries, today, onClose }: { entries: DiaryEntry[]; today: string; onClose: () => void }) {
  const { user } = useAuth();
  const [text, setText] = useState("");
  const [fallback, setFallback] = useState<DiaryCategory>("뮤지컬");
  const [state, setState] = useState<"idle" | "saving" | "slow" | "done" | "error">("idle");
  // 저장한(저장 중인) 묶음 — 저장되면 목록이 다시 불려 와 '이미 있는 기록'이 되므로 따로 기억. ids 는 되돌리기용
  const [batch, setBatch] = useState<{ ids: string[]; summary: ReturnType<typeof importSummary> } | null>(null);
  const [undo, setUndo] = useState<"idle" | "busy" | "done" | "error">("idle");
  const [fileError, setFileError] = useState<string | null>(null);
  const room = Math.max(0, Math.min(IMPORT_MAX, LOAD_MAX - entries.length));
  const result = useMemo(
    () =>
      text.trim()
        ? parseDiaryImport(text, {
            today,
            fallback,
            existing: entries,
            max: room,
          })
        : null,
    [text, today, fallback, entries, room],
  );
  const preview = useMemo(() => [...(result?.rows ?? [])].sort((a, b) => a.date.localeCompare(b.date)).slice(0, 5), [result]);
  const skips = useMemo(() => {
    const m = new Map<string, number[]>();
    for (const s of result?.skipped ?? []) m.set(s.reason, [...(m.get(s.reason) ?? []), s.line]);
    return [...m];
  }, [result]);

  const readFile = async (f: File) => {
    setFileError(null);
    if (f.size > FILE_MAX) return setFileError("파일이 너무 커요. 2MB까지 가져올 수 있어요.");
    const buf = await f.arrayBuffer();
    let s: string;
    try {
      s = new TextDecoder("utf-8", { fatal: true }).decode(buf);
    } catch {
      s = new TextDecoder("euc-kr").decode(buf); // 한국어 윈도우 엑셀이 저장한 CSV
    }
    setText(s);
  };

  const save = async () => {
    if (!user || !result?.rows.length) return;
    const { ids, done } = importEntries(user.id, result.rows);
    setBatch({ ids, summary: importSummary(result.rows) });
    setState("saving");
    const slow = setTimeout(() => setState((s) => (s === "saving" ? "slow" : s)), 8000);
    try {
      await done;
      setState("done");
    } catch {
      setState("error");
    } finally {
      clearTimeout(slow);
    }
  };

  const revert = async () => {
    if (!user || !batch) return;
    setUndo("busy");
    try {
      await undoImport(user.id, batch.ids);
      setUndo("done");
    } catch {
      setUndo("error");
    }
  };

  const busy = state === "saving" || state === "slow";
  const count = batch?.ids.length ?? 0;
  const finished = state === "done" || state === "slow";

  return (
    <Sheet label="기록 가져오기" onClose={onClose} center="sm">
      <div className="rounded-t-2xl bg-background px-4 pb-5 pt-3 sm:rounded-2xl">
        <div className="flex items-center justify-between">
          <h2 className="font-bold">기록 가져오기</h2>
          <button type="button" onClick={onClose} aria-label="닫기" className="hit-44 -mr-2 rounded-lg p-2 text-muted hover:text-foreground">
            <X className="h-5 w-5" />
          </button>
        </div>

        {undo === "done" ? (
          <div role="status" className="py-8 text-center">
            <p className="text-lg font-bold">방금 가져온 {count}건을 되돌렸어요</p>
            <p className="mt-1 text-sm text-muted">다이어리는 가져오기 전 그대로예요.</p>
            <button type="button" onClick={onClose} className="mt-5 inline-flex h-11 items-center rounded-xl bg-accent px-6 font-semibold text-background hover:opacity-90">
              닫기
            </button>
          </div>
        ) : finished && batch ? (
          // 몇 년 치 관극이 한꺼번에 붙는 순간: 영수증 한 줄 대신, 언제부터 무엇을 많이 봤는지와 티켓북으로
          <div role="status" className="py-6 text-center">
            <p className="font-[family-name:var(--font-ticket)] text-5xl leading-none tabular-nums text-[#e0b75a]">{count}</p>
            <p className="mt-2 text-lg font-bold">장의 티켓을 다이어리에 붙였어요</p>
            <p className="mt-1 text-sm text-muted">
              {dot(batch.summary.first)}부터
              {batch.summary.top && ` · 가장 많이 본 작품 ${batch.summary.top.title} ${batch.summary.top.n}번`}
            </p>
            <p className="mt-1 text-sm text-muted">
              {state === "slow" ? "연결이 느려 이 기기에 먼저 넣어 뒀어요. 연결되면 저장돼요." : "회차와 기념 도장은 본 날짜 순서대로 다시 셌어요."}
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <Link href="/diary" onClick={onClose} className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-accent px-5 font-semibold text-background hover:opacity-90">
                <BookOpen className="h-4 w-4" aria-hidden />
                다이어리에서 보기
              </Link>
              <button type="button" onClick={onClose} className="inline-flex h-11 items-center rounded-xl border border-foreground/15 px-5 font-semibold hover:bg-foreground/[0.06]">
                다이어리 보기
              </button>
            </div>
            <button
              type="button"
              onClick={revert}
              disabled={undo === "busy"}
              className="mx-auto mt-4 flex min-h-11 items-center text-sm text-muted underline-offset-2 hover:text-foreground hover:underline disabled:opacity-50"
            >
              {undo === "busy" ? "되돌리는 중…" : `잘못 가져왔나요? 방금 가져온 ${count}건 되돌리기`}
            </button>
            {undo === "error" && (
              <p role="alert" className="text-sm text-danger">
                되돌리지 못했어요. 네트워크를 확인하고 다시 눌러 주세요.
              </p>
            )}
          </div>
        ) : (
          <>
            <p className="mt-1 text-sm text-muted">
              다른 앱·메모장·엑셀에 적어 둔 지난 관람 기록을 한꺼번에 붙여요. 한 줄에 한 편, 날짜와 작품 이름만 있으면 돼요.
            </p>

            {/* 예시는 붙여 넣기 전에만 (붙여 넣으면 접어서 폰에서도 미리 보기가 붙여 넣는 칸 바로 아래에 보이게) */}
            {!text.trim() && (
              <div className="mt-3 rounded-xl bg-foreground/[0.04] px-3 py-2.5">
                <p className="text-xs font-semibold text-muted">이렇게 적으면 돼요</p>
                <pre className="mt-1 whitespace-pre-wrap font-sans text-sm leading-relaxed">{EXAMPLE}</pre>
                <p className="mt-1.5 text-xs text-muted">
                  엑셀·구글 시트 표는 ‘날짜’·‘작품’ 칸 제목까지 함께 복사해 붙여 넣으세요. 뮤즈다이어리에서 내보낸 CSV 파일도 다시 가져올 수 있어요.{" "}
                  <a href="/diary-guide/import-records" target="_blank" rel="noopener" className="font-semibold text-[#e0b75a] hover:underline">
                    읽을 수 있는 꼴 더 보기
                  </a>
                </p>
              </div>
            )}

            <label htmlFor="import-text" className="mt-4 block text-sm font-semibold">
              붙여 넣기
            </label>
            <textarea
              id="import-text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={6}
              placeholder="여기에 붙여 넣으세요"
              spellCheck={false}
              className="mt-1.5 w-full resize-y rounded-xl border border-foreground/15 bg-transparent px-3 py-2 text-base outline-none focus:border-foreground/40"
            />
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
              <label className="flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-foreground/15 px-3.5 text-sm font-semibold hover:bg-foreground/[0.06] focus-within:ring-2 focus-within:ring-foreground/40 pointer-coarse:h-11">
                <FileUp className="h-4 w-4" aria-hidden />
                CSV·텍스트 파일 고르기
                <input
                  type="file"
                  accept=".csv,.tsv,.txt,text/csv,text/plain"
                  className="sr-only"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void readFile(f);
                    e.target.value = "";
                  }}
                />
              </label>
              <label className="flex items-center gap-2 text-sm">
                분야를 안 적은 줄은
                <select
                  value={fallback}
                  onChange={(e) => setFallback(e.target.value as DiaryCategory)}
                  className="h-10 rounded-lg border border-foreground/15 bg-background px-2 text-sm pointer-coarse:h-11"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
            </div>
            {fileError && (
              <p role="alert" className="mt-2 text-sm text-danger">
                {fileError}
              </p>
            )}

            <div role="status" className="mt-4">
              {room === 0 ? (
                <p className="text-sm text-muted">다이어리에 기록이 {LOAD_MAX.toLocaleString()}건 넘게 있어 더 가져올 수 없어요.</p>
              ) : result ? (
                <>
                  <p className="font-semibold">{result.rows.length ? `${result.rows.length}건을 가져올 수 있어요` : "가져올 수 있는 기록이 없어요"}</p>
                  {result.rows.length > 0 && (
                    <ul className="mt-2 space-y-1 text-sm">
                      {preview.map((r, i) => (
                        <li key={i} className="flex min-w-0 items-center gap-2">
                          <span
                            aria-hidden
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{
                              background: DIARY_CATEGORY_COLOR[r.category],
                            }}
                          />
                          <span className="shrink-0 tabular-nums text-muted">{dot(r.date)}</span>
                          <span className="truncate">
                            {r.title}
                            {r.memo && <span className="text-muted"> · {r.memo}</span>}
                          </span>
                          <span className="shrink-0 text-xs text-muted">{r.category}</span>
                        </li>
                      ))}
                      {result.rows.length > 5 && <li className="text-muted">외 {result.rows.length - 5}건</li>}
                    </ul>
                  )}
                  {skips.length > 0 && (
                    <div className="mt-3 text-sm text-muted">
                      <p>건너뛰는 줄 {result.skipped.length}개</p>
                      <ul className="mt-1 list-disc space-y-0.5 pl-5">
                        {skips.map(([reason, lines]) => (
                          <li key={reason}>
                            {reason}: {lines.slice(0, 8).join(", ")}번째 줄{lines.length > 8 && ` 외 ${lines.length - 8}줄`}
                            {HINT[reason] && <span className="block text-xs">→ {HINT[reason]}</span>}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              ) : null}
            </div>
            {state === "error" && (
              <p role="alert" className="mt-3 text-sm text-danger">
                가져오지 못했어요. 다이어리에는 아무것도 들어가지 않았어요. 네트워크를 확인하고 다시 눌러 주세요.
              </p>
            )}

            <button
              type="button"
              onClick={save}
              disabled={!result?.rows.length || busy}
              className="mt-4 flex h-11 w-full items-center justify-center rounded-xl bg-accent font-semibold text-background hover:opacity-90 disabled:opacity-40"
            >
              {busy ? "가져오는 중…" : result?.rows.length ? `${result.rows.length}건 가져오기` : "가져오기"}
            </button>
            <p className="mt-2 text-xs text-muted">붙여 넣은 글은 이 기기에서 읽고, 기록으로 바뀐 것만 내 다이어리에 저장돼요. 한 번에 {IMPORT_MAX}건까지.</p>
          </>
        )}
      </div>
    </Sheet>
  );
}
