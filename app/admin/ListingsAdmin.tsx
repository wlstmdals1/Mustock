"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { useMarket } from "@/app/lib/market";
import { realListingId, statusText } from "@/app/lib/data";
import {
  delistManually,
  listManually,
  refreshListings,
  removeManual,
  searchWorks,
  useManualDocs,
  type ManualDoc,
  type WorkHit,
} from "@/app/lib/manual";
import { KST } from "@/app/lib/format";

type Kind = "show" | "movie";

// 관리자: 박스오피스 순위와 상관없이 작품을 직접 상장하거나 상장 폐지한다 (manual.ts)
// 바꾸면 서버 캐시를 비우고 목록을 다시 받아서 1분 안에 모든 화면에 반영된다
export function ListingsAdmin({ initialQuery = "" }: { initialQuery?: string }) {
  const { listings, reloadListings } = useMarket();
  const docs = useManualDocs();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const listed = useMemo(() => new Map(listings.map((l) => [l.id, l])), [listings]);
  const added = (docs ?? []).filter((d) => d.action === "list");
  const delisted = (docs ?? []).filter((d) => d.action === "delist");

  async function run(action: () => Promise<void>, done: string) {
    setBusy(true);
    setMsg(null);
    try {
      await action();
      const refreshed = await refreshListings();
      await reloadListings();
      setMsg({ ok: true, text: refreshed ? done : `${done} (서버 목록은 1시간 안에 반영돼요)` });
    } catch {
      setMsg({ ok: false, text: "처리하지 못했어요. 관리자 계정인지, Firestore 규칙(manual)을 게시했는지 확인해 주세요." });
    } finally {
      setBusy(false);
    }
  }

  const idOf = (d: ManualDoc) => (d.category && d.source ? realListingId(d.category, d.source, d.title) : "");

  return (
    <div className="flex flex-col gap-5">
      <Finder
        key={initialQuery}
        initialQuery={initialQuery}
        busy={busy}
        listed={(id) => listed.has(id)}
        addedIds={new Set(added.map((d) => d.id))}
        onList={(w, kind) => {
          const category = kind === "movie" ? "영화" : w.category!;
          if (!confirm(`'${w.title}'(${category})을 직접 상장할까요?`)) return;
          run(() => listManually({ source: kind === "movie" ? "KOBIS" : "KOPIS", code: w.code, category, title: w.title }), `'${w.title}'을 상장했어요.`);
        }}
      />

      {msg && (
        <p role="status" className={`rounded-lg px-3 py-2 text-sm ${msg.ok ? "bg-green-600/10 text-green-600" : "bg-red-600/10 text-red-600"}`}>
          {msg.text}
        </p>
      )}

      <section className="rounded-2xl border border-foreground/10">
        <h2 className="border-b border-foreground/10 p-3 font-bold">직접 상장한 작품 {added.length || ""}</h2>
        {docs === null ? (
          <p className="py-10 text-center text-sm text-muted">불러오는 중…</p>
        ) : added.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted">아직 직접 상장한 작품이 없어요</p>
        ) : (
          <ul className="divide-y divide-foreground/5">
            {added.map((d) => {
              const l = listed.get(idOf(d));
              return (
                <li key={d.id} className="flex items-center gap-3 px-3 py-2.5 text-sm">
                  <div className="min-w-0 flex-1">
                    {l ? (
                      <Link href={`/listing/${l.id}`} className="font-semibold hover:underline">
                        {d.title}
                      </Link>
                    ) : (
                      <span className="font-semibold">{d.title}</span>
                    )}
                    <p className="text-xs text-muted">
                      {d.category} · {new Date(d.at).toLocaleDateString("ko-KR", KST)} 상장 ·{" "}
                      {l ? (statusText(l) ?? "거래 중") : "목록에 없음 (막 내린 지 오래됐거나 정보를 못 받았어요)"}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      if (!confirm(`'${d.title}' 직접 상장을 취소할까요?\n갖고 있던 회원은 6시간 뒤 마지막 가치로 자동 정산돼요.`)) return;
                      run(() => removeManual(d.id), `'${d.title}' 상장을 취소했어요.`);
                    }}
                    className="shrink-0 rounded-lg border border-foreground/10 px-3 py-1.5 text-xs text-muted hover:bg-red-600/10 hover:text-red-600 disabled:opacity-40"
                  >
                    상장 취소
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <Delister
        busy={busy}
        delisted={delisted}
        onDelist={(id, title) => {
          if (!confirm(`'${title}'을 상장 폐지할까요?\n박스오피스에 다시 올라와도 목록에 나오지 않고, 갖고 있던 회원은 6시간 뒤 마지막 가치로 자동 정산돼요.`)) return;
          run(() => delistManually(id, title), `'${title}'을 상장 폐지했어요.`);
        }}
        onRelist={(d) => run(() => removeManual(d.id), `'${d.title}' 상장 폐지를 취소했어요. 기준에 맞으면 다시 목록에 나와요.`)}
      />

      <p className="text-[11px] leading-relaxed text-muted">
        직접 상장한 공연은 공연 기간으로 상태가 정해지고(개막 전 = 개막 예정, 막을 내리면 4주 뒤 상장 폐지), 영화는 개봉일로 정해져요(개봉 전 = 개봉 예정,
        90일 안 = 상영 중, 그 전 = 명작). 예매·박스오피스 순위가 없어서 가치는 순위권 아래쪽에서 시작해요. 박스오피스로 이미 상장된 작품이면 그쪽 정보가 쓰여요.
      </p>
    </div>
  );
}

function Finder({
  initialQuery,
  busy,
  listed,
  addedIds,
  onList,
}: {
  initialQuery: string;
  busy: boolean;
  listed: (id: string) => boolean;
  addedIds: Set<string>;
  onList: (w: WorkHit, kind: Kind) => void;
}) {
  const [kind, setKind] = useState<Kind>("show");
  const [q, setQ] = useState(initialQuery);
  const [hits, setHits] = useState<{ kind: Kind; list: WorkHit[] } | null>(null);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function search(e?: React.FormEvent, k = kind) {
    e?.preventDefault();
    if (!q.trim()) return;
    setSearching(true);
    setError(null);
    try {
      setHits({ kind: k, list: await searchWorks(q, k) });
    } catch (err) {
      setError(err instanceof Error && err.message === "403" ? "관리자 계정으로 로그인해 주세요." : "검색하지 못했어요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setSearching(false);
    }
  }

  return (
    <section className="rounded-2xl border border-foreground/10">
      <form onSubmit={search} className="flex flex-wrap items-center gap-2 border-b border-foreground/10 p-3">
        <h2 className="mr-1 font-bold">작품 찾아 상장하기</h2>
        <div className="flex gap-1 rounded-lg bg-foreground/[0.05] p-1 text-xs">
          {(
            [
              ["show", "뮤지컬·연극"],
              ["movie", "영화"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              aria-pressed={kind === k}
              onClick={() => {
                setKind(k);
                if (hits) search(undefined, k);
              }}
              className={`rounded-md px-2.5 py-1 font-semibold ${kind === k ? "bg-background shadow-sm" : "text-muted hover:text-foreground"}`}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="flex h-9 min-w-[12rem] flex-1 items-center gap-2 rounded-lg bg-foreground/[0.05] px-3 text-sm">
          <Search className="h-4 w-4 shrink-0 text-muted" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={kind === "movie" ? "영화 이름 (KOBIS)" : "공연 이름 (KOPIS, 앞뒤 1년)"}
            aria-label="작품 이름"
            className="w-full bg-transparent outline-none placeholder:text-muted"
          />
        </label>
        <button type="submit" disabled={!q.trim() || searching} className="h-9 rounded-lg bg-foreground px-4 text-sm font-semibold text-background disabled:opacity-40">
          {searching ? "찾는 중…" : "검색"}
        </button>
      </form>
      {error && <p className="m-3 rounded-lg bg-red-600/10 px-3 py-2 text-sm text-red-600">{error}</p>}
      {hits &&
        (hits.list.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted">검색 결과가 없어요</p>
        ) : (
          <ul className="max-h-[28rem] divide-y divide-foreground/5 overflow-y-auto [scrollbar-width:thin]">
            {hits.list.map((w) => {
              const source = hits.kind === "movie" ? "KOBIS" : "KOPIS";
              const already = listed(w.listingId);
              const mine = addedIds.has(`${source}_${w.code}`);
              const noDate = hits.kind === "movie" && !w.openDt;
              return (
                <li key={w.code} className="flex items-center gap-3 px-3 py-2.5 text-sm">
                  {w.poster ? (
                    // eslint-disable-next-line @next/next/no-img-element -- KOPIS 포스터 (관리자 화면 미리보기)
                    <img src={w.poster} alt="" className="h-12 w-9 shrink-0 rounded object-cover" />
                  ) : (
                    <span className="flex h-12 w-9 shrink-0 items-center justify-center rounded bg-foreground/[0.06] text-xs text-muted">
                      {w.title.slice(0, 1)}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">
                      {w.rawTitle ?? w.title}
                      <span className="ml-1.5 text-xs font-normal text-muted">{w.category ?? "영화"}</span>
                    </p>
                    <p className="truncate text-xs text-muted">
                      {hits.kind === "movie"
                        ? [w.openDt ? `${w.openDt} 개봉` : "개봉일 미정", w.nation, w.genre, w.director, w.state].filter(Boolean).join(" · ")
                        : [w.period, w.venue, w.area, w.state].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  {already ? (
                    <span className="shrink-0 rounded-full bg-green-600/10 px-2.5 py-1 text-xs font-semibold text-green-600">상장 중</span>
                  ) : mine ? (
                    <span className="shrink-0 rounded-full bg-foreground/10 px-2.5 py-1 text-xs text-muted">상장함 · 목록에 없음</span>
                  ) : (
                    <button
                      type="button"
                      disabled={busy || noDate}
                      onClick={() => onList(w, hits.kind)}
                      className="shrink-0 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-background hover:opacity-90 disabled:opacity-40"
                    >
                      {noDate ? "개봉일 미정" : "상장"}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        ))}
    </section>
  );
}

function Delister({
  busy,
  delisted,
  onDelist,
  onRelist,
}: {
  busy: boolean;
  delisted: ManualDoc[];
  onDelist: (id: string, title: string) => void;
  onRelist: (d: ManualDoc) => void;
}) {
  const { listings } = useMarket();
  const [q, setQ] = useState("");
  const matches = q.trim() ? listings.filter((l) => l.title.replace(/\s+/g, "").includes(q.replace(/\s+/g, ""))).slice(0, 8) : [];

  return (
    <section className="rounded-2xl border border-foreground/10">
      <div className="flex flex-wrap items-center gap-2 border-b border-foreground/10 p-3">
        <h2 className="mr-1 font-bold">상장 폐지</h2>
        <label className="flex h-9 min-w-[12rem] flex-1 items-center gap-2 rounded-lg bg-foreground/[0.05] px-3 text-sm">
          <Search className="h-4 w-4 shrink-0 text-muted" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="지금 상장된 작품 이름"
            aria-label="상장 폐지할 작품"
            className="w-full bg-transparent outline-none placeholder:text-muted"
          />
        </label>
      </div>
      {matches.length > 0 && (
        <ul className="divide-y divide-foreground/5 border-b border-foreground/10">
          {matches.map((l) => (
            <li key={l.id} className="flex items-center gap-3 px-3 py-2.5 text-sm">
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{l.title}</p>
                <p className="text-xs text-muted">
                  {l.category} · {statusText(l) ?? "거래 중"}
                  {l.manual && " · 직접 상장"}
                </p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => onDelist(l.id, l.title)}
                className="shrink-0 rounded-lg border border-red-600/40 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-600/10 disabled:opacity-40"
              >
                상장 폐지
              </button>
            </li>
          ))}
        </ul>
      )}
      {delisted.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted">운영자가 상장 폐지한 작품이 없어요</p>
      ) : (
        <ul className="divide-y divide-foreground/5">
          {delisted.map((d) => (
            <li key={d.id} className="flex items-center gap-3 px-3 py-2.5 text-sm">
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{d.title}</p>
                <p className="text-xs text-muted">{new Date(d.at).toLocaleDateString("ko-KR", KST)} 상장 폐지</p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => onRelist(d)}
                className="shrink-0 rounded-lg border border-foreground/10 px-3 py-1.5 text-xs text-muted hover:bg-accent/10 hover:text-foreground disabled:opacity-40"
              >
                폐지 취소
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
