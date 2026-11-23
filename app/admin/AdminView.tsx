"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { FirebaseError } from "firebase/app";
import { RefreshCw, Search } from "lucide-react";
import { useAuth } from "@/app/lib/auth-context";
import { useMarket, type Live } from "@/app/lib/market";
import { ADMIN_EMAILS, deleteMemberData, deleteMemberProfile, grantCash, isAdminEmail, loadMembers, MAX_GRANT, resetPortfolio, type Member } from "@/app/lib/admin";
import { SEED_CASH } from "@/app/lib/data";
import { reservedCash, type Ledger } from "@/app/lib/orders";
import { compactWon, groupDigits, KST, pct, won } from "@/app/lib/format";
import { banFromRanking, loadRankingAdmin, rankingFlag, unbanRanking, type RankEntry } from "@/app/lib/ranking";
import { PostsAdmin } from "./PostsAdmin";
import { NoticesAdmin } from "./NoticesAdmin";
import { SupportAdmin } from "./SupportAdmin";
import { ListingsAdmin } from "./ListingsAdmin";
import { DiaryAdmin } from "./DiaryAdmin";

// 관리자 화면: 회원 목록·투자 현황, 수익률 랭킹·통계, 투자금 지급·포트폴리오 초기화, 뮤즈다이어리 익명 통계
// 보이는 것은 user.admin 으로 거르고, 실제 데이터 접근은 firestore.rules 가 관리자 이메일로 막는다
export function AdminView() {
  const { user, ready } = useAuth();
  if (!ready) return <p className="py-20 text-center text-sm text-muted">불러오는 중…</p>;
  if (!user?.admin) {
    return (
      <div className="mx-auto max-w-sm py-16 text-center">
        <div className="text-4xl" aria-hidden>
          🔐
        </div>
        <h1 className="mt-3 text-lg font-bold">관리자만 볼 수 있어요</h1>
        <p className="mt-1 text-sm text-muted">
          {ADMIN_EMAILS.length === 0
            ? "관리자 이메일이 아직 설정되지 않았어요 (.env 의 NEXT_PUBLIC_ADMIN_EMAILS)."
            : user
              ? "지금 로그인한 계정은 관리자 계정이 아니에요."
              : "관리자 Google 계정으로 로그인해 주세요."}
        </p>
        {!user && (
          <Link
            href="/login?next=/admin"
            className="mt-5 inline-block rounded-xl bg-accent px-5 py-2.5 font-semibold text-background hover:opacity-90"
          >
            로그인하기
          </Link>
        )}
      </div>
    );
  }
  return <AdminHome adminEmail={user.email ?? ""} />;
}

function AdminHome({ adminEmail }: { adminEmail: string }) {
  const [tab, setTab] = useState<"members" | "posts" | "notices" | "listings" | "support" | "diary">("members");
  const [findQuery, setFindQuery] = useState(""); // 고객센터 상장 건의 → 상장 관리에서 바로 찾기
  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">관리자</h1>
        <p className="mt-1 text-sm text-muted">{adminEmail}</p>
      </div>
      <div role="tablist" className="flex gap-1 border-b border-foreground/10">
        {(
          [
            ["members", "회원·투자"],
            ["posts", "글 관리"],
            ["notices", "공시"],
            ["listings", "상장 관리"],
            ["support", "고객센터"],
            ["diary", "다이어리"],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            role="tab"
            type="button"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={`relative px-3 py-2.5 text-sm font-semibold ${tab === k ? "text-foreground" : "text-muted hover:text-foreground"}`}
          >
            {label}
            {tab === k && <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-foreground" />}
          </button>
        ))}
      </div>
      {tab === "members" ? (
        <Dashboard />
      ) : tab === "posts" ? (
        <PostsAdmin />
      ) : tab === "notices" ? (
        <NoticesAdmin />
      ) : tab === "listings" ? (
        <ListingsAdmin initialQuery={findQuery} />
      ) : tab === "diary" ? (
        <DiaryAdmin />
      ) : (
        <SupportAdmin
          onFindListing={(title) => {
            setFindQuery(title);
            setTab("listings");
          }}
        />
      )}
    </div>
  );
}

interface Row extends Member {
  total: number; // 총자산 (현재 시세 기준)
  principal: number; // 원금 = 처음 투자금 + 관리자가 더 준 돈
  ret: number; // 수익률 %
  stock: number; // 주식 평가액
  reserved: number; // 지정가 매수로 묶인 돈
  holdingCount: number;
  orderCount: number;
  filledCount: number;
}

type SortKey = "ret" | "total" | "lastSeenAt" | "orderCount";
const SORTS: { key: SortKey; label: string }[] = [
  { key: "ret", label: "수익률" },
  { key: "total", label: "총자산" },
  { key: "orderCount", label: "주문 수" },
  { key: "lastSeenAt", label: "최근 접속" },
];

function toRow(m: Member, lives: Record<string, Live>): Row {
  const l: Ledger = m.ledger ?? { cash: SEED_CASH, holdings: {}, orders: [] };
  let stock = 0;
  let holdingCount = 0;
  for (const [id, h] of Object.entries(l.holdings)) {
    if (h.qty <= 0) continue;
    holdingCount++;
    stock += (lives[id]?.price ?? h.avg) * h.qty;
  }
  const reserved = reservedCash(l);
  const total = l.cash + reserved + stock;
  const principal = SEED_CASH + m.granted + (l.bonus ?? 0); // 출석·예측 보상도 원금
  return {
    ...m,
    total,
    principal,
    ret: ((total + (l.spent ?? 0) - principal) / principal) * 100, // 응원 화환에 쓴 돈은 번 돈으로
    stock,
    reserved,
    holdingCount,
    orderCount: l.orders.length,
    filledCount: l.orders.filter((o) => o.status === "filled").length,
  };
}

function ago(ms: number | undefined, now: number): string {
  if (!ms) return "-";
  const m = Math.floor((now - ms) / 60000);
  if (m < 1) return "방금";
  if (m < 60) return `${m}분 전`;
  if (m < 60 * 24) return `${Math.floor(m / 60)}시간 전`;
  return `${Math.floor(m / 60 / 24)}일 전`;
}

function Dashboard() {
  const { lives } = useMarket();
  const [members, setMembers] = useState<Member[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [selected, setSelected] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("ret");
  const [ranking, setRanking] = useState<{ entries: Map<string, RankEntry>; bans: Set<string> } | null>(null);

  useEffect(() => {
    let alive = true;
    // 랭킹 기록·막힌 회원 (못 읽어도 회원 목록은 그대로)
    loadRankingAdmin()
      .then((r) => alive && setRanking(r))
      .catch(() => alive && setRanking(null));
    loadMembers()
      .then((m) => {
        if (!alive) return;
        setMembers(m);
        setError(null);
        setNow(Date.now());
      })
      .catch((e) => {
        if (!alive) return;
        setError(
          e instanceof FirebaseError && e.code === "permission-denied"
            ? "회원 데이터를 읽을 권한이 없어요. Firebase 콘솔의 Firestore 규칙에 관리자 이메일이 들어간 최신 firestore.rules 를 게시했는지 확인해 주세요."
            : "회원 목록을 불러오지 못했어요. 잠시 후 새로고침해 주세요."
        );
      });
    return () => {
      alive = false;
    };
  }, [reloadKey]);

  const reload = () => setReloadKey((k) => k + 1);

  const rows = useMemo(() => (members ?? []).map((m) => toRow(m, lives)), [members, lives]);
  const flagOf = (r: Row) => {
    const e = ranking?.entries.get(r.id);
    return e ? rankingFlag(e, r.ret) : undefined;
  };

  const stats = useMemo(() => {
    const day = now - 24 * 60 * 60 * 1000;
    const invested = rows.filter((r) => r.orderCount > 0);
    return {
      total: rows.length,
      google: rows.filter((r) => r.provider === "google").length,
      guest: rows.filter((r) => r.provider === "guest").length,
      active: rows.filter((r) => (r.lastSeenAt ?? 0) > day).length,
      investing: rows.filter((r) => r.holdingCount > 0).length,
      orders: rows.reduce((s, r) => s + r.orderCount, 0),
      filled: rows.reduce((s, r) => s + r.filledCount, 0),
      avgRet: invested.length ? invested.reduce((s, r) => s + r.ret, 0) / invested.length : 0,
    };
  }, [rows, now]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows
      .filter((r) => !q || r.name.toLowerCase().includes(q) || r.email?.toLowerCase().includes(q) || r.id.toLowerCase().startsWith(q))
      .sort((a, b) => ((b[sort] ?? 0) as number) - ((a[sort] ?? 0) as number));
  }, [rows, query, sort]);

  const current = rows.find((r) => r.id === selected) ?? null;

  // ── 여러 명 골라 지우기 (관리자 계정은 고를 수 없다) ──
  const [checked, setChecked] = useState<Set<string>>(() => new Set());
  const [bulkMsg, setBulkMsg] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const selectable = (r: Row) => !isAdminEmail(r.email);
  const toggleCheck = (id: string) =>
    setChecked((cur) => {
      const next = new Set(cur);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const shownSelectable = shown.filter(selectable);
  const allShownChecked = shownSelectable.length > 0 && shownSelectable.every((r) => checked.has(r.id));
  const idleGuests = rows.filter((r) => r.provider === "guest" && r.orderCount === 0 && selectable(r));

  async function deleteChecked() {
    const targets = rows.filter((r) => checked.has(r.id) && selectable(r));
    if (!targets.length || bulkBusy) return;
    const google = targets.filter((r) => r.provider === "google").length;
    if (
      !window.confirm(
        `선택한 ${targets.length}명의 회원 정보·계좌·랭킹을 지울까요?` +
          (google ? `\nGoogle 회원 ${google}명이 들어 있어요.` : "") +
          "\n로그인 계정 자체는 남고, 그 사람이 다시 접속하면 빈 계정으로 시작해요. 되돌릴 수 없어요."
      )
    )
      return;
    setBulkBusy(true);
    let done = 0;
    let failed = 0;
    for (const r of targets) {
      setBulkMsg(`지우는 중… ${done + failed}/${targets.length}`);
      try {
        await deleteMemberData(r.id);
        done++;
      } catch {
        failed++;
      }
    }
    setBulkBusy(false);
    setChecked(new Set());
    if (targets.some((t) => t.id === selected)) setSelected(null);
    setBulkMsg(failed ? `${done}명을 지웠고 ${failed}명은 지우지 못했어요.` : `${done}명을 지웠어요.`);
    reload();
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">총자산·수익률은 이 화면의 현재 시세 기준이에요.</p>
        <button
          type="button"
          onClick={reload}
          className="flex items-center gap-1.5 rounded-lg border border-foreground/10 px-3 py-1.5 text-sm hover:bg-accent/10"
        >
          <RefreshCw className="h-4 w-4" />
          새로고침
        </button>
      </div>

      {error && (
        <p role="alert" className="rounded-lg border border-red-600/30 bg-red-600/10 px-3 py-2 text-sm text-danger">
          {error}
        </p>
      )}

      {/* 통계 */}
      <section className="grid grid-cols-2 gap-3 @page-md:grid-cols-5">
        <Stat label="전체 회원" value={`${stats.total}명`} sub={`Google ${stats.google} · 게스트 ${stats.guest}`} />
        <Stat label="최근 24시간 접속" value={`${stats.active}명`} />
        <Stat label="투자 중인 회원" value={`${stats.investing}명`} sub="보유 주식이 있는 회원" />
        <Stat label="전체 주문" value={`${groupDigits(stats.orders)}건`} sub={`체결 ${groupDigits(stats.filled)}건`} />
        <Stat
          label="평균 수익률"
          value={pct(stats.avgRet)}
          tone={stats.avgRet > 0 ? "text-up" : stats.avgRet < 0 ? "text-down" : ""}
          sub="주문해 본 회원 기준"
        />
      </section>

      <div className="grid items-start gap-6 @page-split:grid-cols-[minmax(0,1fr)_420px]">
        {/* 회원 랭킹 */}
        <section className="min-w-0 rounded-2xl border border-foreground/10">
          <div className="flex flex-wrap items-center gap-2 border-b border-foreground/10 p-3">
            <label className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-lg bg-foreground/[0.05] px-3 text-sm">
              <Search className="h-4 w-4 shrink-0 text-muted" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="이름·이메일·ID 검색"
                aria-label="회원 검색"
                className="w-full bg-transparent outline-none placeholder:text-muted"
              />
            </label>
            <div className="flex gap-1 rounded-lg bg-foreground/[0.05] p-1 text-xs">
              {SORTS.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => setSort(s.key)}
                  aria-pressed={sort === s.key}
                  className={`rounded-md px-2.5 py-1 font-semibold ${
                    sort === s.key ? "bg-background shadow-sm" : "text-muted hover:text-foreground"
                  }`}
                >
                  {s.label}순
                </button>
              ))}
            </div>
          </div>
          {/* 여러 명 골라 지우기 */}
          <div className="flex flex-wrap items-center gap-2 border-b border-foreground/10 px-3 py-2 text-xs">
            <button
              type="button"
              onClick={() => setChecked(new Set(idleGuests.map((r) => r.id)))}
              disabled={idleGuests.length === 0 || bulkBusy}
              className="rounded-md border border-foreground/10 px-2.5 py-1 text-muted hover:text-foreground disabled:opacity-40"
            >
              주문 없는 게스트 선택 ({idleGuests.length})
            </button>
            {checked.size > 0 && (
              <>
                <span className="font-semibold">{checked.size}명 선택</span>
                <button
                  type="button"
                  onClick={() => setChecked(new Set())}
                  disabled={bulkBusy}
                  className="rounded-md px-2 py-1 text-muted hover:text-foreground disabled:opacity-40"
                >
                  선택 해제
                </button>
                <button
                  type="button"
                  onClick={deleteChecked}
                  disabled={bulkBusy}
                  className="ml-auto rounded-md border border-red-600/40 px-2.5 py-1 font-semibold text-danger hover:bg-red-600/10 disabled:opacity-40"
                >
                  선택 삭제
                </button>
              </>
            )}
            {bulkMsg && (
              <span role="status" className="w-full text-muted">
                {bulkMsg}
              </span>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="text-xs text-muted">
                <tr className="border-b border-foreground/10 text-right [&>th]:px-3 [&>th]:py-2 [&>th]:font-medium">
                  <th className="w-10 text-center">
                    <input
                      type="checkbox"
                      aria-label="보이는 회원 모두 선택"
                      checked={allShownChecked}
                      onChange={(e) => setChecked(e.target.checked ? new Set(shownSelectable.map((r) => r.id)) : new Set())}
                      disabled={bulkBusy}
                      className="h-4 w-4 align-middle"
                    />
                  </th>
                  <th className="w-12 text-center">순위</th>
                  <th className="text-left">회원</th>
                  <th>총자산</th>
                  <th>수익률</th>
                  <th>보유</th>
                  <th>주문</th>
                  <th>최근 접속</th>
                </tr>
              </thead>
              <tbody>
                {members === null && !error && (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-muted">
                      불러오는 중…
                    </td>
                  </tr>
                )}
                {members !== null && shown.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-muted">
                      {query ? "검색 결과가 없어요" : "아직 회원이 없어요"}
                    </td>
                  </tr>
                )}
                {shown.map((r, i) => (
                  <tr
                    key={r.id}
                    onClick={() => setSelected(r.id)}
                    className={`cursor-pointer border-b border-foreground/5 text-right tabular-nums last:border-0 [&>td]:px-3 [&>td]:py-2.5 ${
                      r.id === selected ? "bg-accent/[0.08]" : "hover:bg-accent/[0.04]"
                    }`}
                  >
                    {/* 선택 칸을 눌러도 오른쪽 상세가 바뀌지 않게 */}
                    <td className="text-center" onClick={(e) => e.stopPropagation()}>
                      {selectable(r) && (
                        <input
                          type="checkbox"
                          aria-label={`${r.name} 선택`}
                          checked={checked.has(r.id)}
                          onChange={() => toggleCheck(r.id)}
                          disabled={bulkBusy}
                          className="h-4 w-4 align-middle"
                        />
                      )}
                    </td>
                    <td className="text-center font-semibold text-muted">{i + 1}</td>
                    <td className="max-w-[16rem] text-left">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="truncate font-semibold">{r.name}</span>
                        <ProviderBadge provider={r.provider} />
                        {flagOf(r) && (
                          <span title={flagOf(r)} className="shrink-0 rounded-full bg-red-600/10 px-1.5 py-0.5 text-[11px] font-semibold text-danger">
                            랭킹 의심
                          </span>
                        )}
                        {ranking?.bans.has(r.id) && (
                          <span className="shrink-0 rounded-full bg-foreground/10 px-1.5 py-0.5 text-[11px] font-medium text-muted">랭킹 막힘</span>
                        )}
                      </div>
                      {r.email && <div className="truncate text-xs text-muted">{r.email}</div>}
                    </td>
                    <td>{compactWon(r.total)}</td>
                    <td className={r.ret > 0 ? "text-up" : r.ret < 0 ? "text-down" : ""}>{pct(r.ret)}</td>
                    <td>{r.holdingCount}종목</td>
                    <td>{r.orderCount}건</td>
                    <td className="text-muted">{ago(r.lastSeenAt, now)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 선택한 회원 */}
        <section className="min-w-0 rounded-2xl border border-foreground/10 p-4 @page-split:sticky @page-split:top-20">
          {current ? (
            <MemberDetail
              key={current.id}
              row={current}
              now={now}
              onChanged={reload}
              rank={ranking?.entries.get(current.id)}
              banned={ranking?.bans.has(current.id) ?? false}
              flag={flagOf(current)}
            />
          ) : (
            <p className="py-10 text-center text-sm text-muted">목록에서 회원을 고르면 투자 현황과 관리 메뉴가 보여요.</p>
          )}
        </section>
      </div>
    </div>
  );
}

function Stat({ label, value, sub, tone = "" }: { label: string; value: string; sub?: string; tone?: string }) {
  return (
    <div className="rounded-2xl border border-foreground/10 p-4">
      <div className="text-xs text-muted">{label}</div>
      <div className={`mt-1 text-xl font-bold tabular-nums ${tone}`}>{value}</div>
      {sub && <div className="mt-0.5 text-xs text-muted">{sub}</div>}
    </div>
  );
}

function ProviderBadge({ provider }: { provider: Member["provider"] }) {
  const label = provider === "google" ? "Google" : provider === "guest" ? "게스트" : "정보 없음";
  return (
    <span className="shrink-0 rounded-full bg-foreground/[0.06] px-1.5 py-0.5 text-[11px] font-medium text-muted">
      {label}
    </span>
  );
}

const SIDE_LABEL = { buy: "매수", sell: "매도" };
const TYPE_LABEL = { market: "시장가", limit: "지정가", stop: "조건" };
const STATUS_LABEL = { open: "대기", filled: "체결", cancelled: "취소" };

function MemberDetail({
  row,
  now,
  onChanged,
  rank,
  banned,
  flag,
}: {
  row: Row;
  now: number;
  onChanged: () => void;
  rank?: RankEntry; // 이 회원의 공개 랭킹 기록 (참여했으면)
  banned: boolean; // 랭킹 참여가 막혔는지
  flag?: string; // 조작이 의심되는 이유
}) {
  const { listings, lives } = useMarket();
  const [amountText, setAmountText] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const titleOf = (id: string) => listings.find((l) => l.id === id)?.title ?? id;
  const amount = Number(amountText.replace(/[^\d]/g, "")) || 0;
  const ledger = row.ledger;

  async function run(action: () => Promise<void>, done: string) {
    setBusy(true);
    setMsg(null);
    try {
      await action();
      setMsg({ ok: true, text: done });
      setAmountText("");
      onChanged();
    } catch (e) {
      setMsg({
        ok: false,
        text:
          e instanceof FirebaseError && e.code === "permission-denied"
            ? "권한이 없어요. Firestore 규칙에 관리자 이메일이 들어갔는지 확인해 주세요."
            : "처리하지 못했어요. 잠시 후 다시 시도해 주세요.",
      });
    } finally {
      setBusy(false);
    }
  }

  function onGrant() {
    if (amount <= 0 || amount > MAX_GRANT) {
      setMsg({ ok: false, text: `1원 ~ ${won(MAX_GRANT)} 사이로 입력해 주세요.` });
      return;
    }
    if (!window.confirm(`${row.name}님에게 투자금 ${won(amount)}을 지급할까요?`)) return;
    run(() => grantCash(row.id, amount), `${won(amount)}을 지급했어요.`);
  }

  function onBan() {
    if (!window.confirm(`${row.name}님을 랭킹에서 빼고 다시 참여하지 못하게 할까요?\n계좌는 그대로예요.`)) return;
    run(() => banFromRanking(row.id), "랭킹에서 빼고 참여를 막았어요.");
  }

  function onReset() {
    if (
      !window.confirm(
        `${row.name}님의 포트폴리오를 초기화할까요?\n잔고가 ${won(SEED_CASH)}으로 돌아가고 보유 주식·주문 내역·지급한 투자금이 모두 사라져요.`
      )
    )
      return;
    run(() => resetPortfolio(row.id), "포트폴리오를 초기화했어요.");
  }

  function onDeleteProfile() {
    if (!window.confirm(`${row.name}님의 회원 정보를 목록에서 지울까요?\n투자 기록이 없는 회원만 지울 수 있고, 다시 로그인하면 새로 생겨요.`)) return;
    run(() => deleteMemberProfile(row.id), "회원 정보를 지웠어요.");
  }

  const holdings = ledger ? Object.entries(ledger.holdings).filter(([, h]) => h.qty > 0) : [];

  return (
    <div className="flex flex-col gap-4">
      <div>
        <div className="flex items-center gap-2">
          <h2 className="truncate text-lg font-bold">{row.name}</h2>
          <ProviderBadge provider={row.provider} />
        </div>
        <p className="truncate text-xs text-muted">
          {row.email ?? "이메일 없음"} · 가입 {row.createdAt ? new Date(row.createdAt).toLocaleDateString("ko-KR", KST) : "-"} · 접속{" "}
          {ago(row.lastSeenAt, now)}
        </p>
        <p className="truncate font-mono text-[11px] text-muted/70">{row.id}</p>
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 rounded-xl bg-foreground/[0.04] p-3 text-sm tabular-nums">
        <dt className="text-muted">총자산</dt>
        <dd className="text-right font-bold">{won(row.total)}</dd>
        <dt className="text-muted">수익률</dt>
        <dd className={`text-right font-semibold ${row.ret > 0 ? "text-up" : row.ret < 0 ? "text-down" : ""}`}>
          {pct(row.ret)}
        </dd>
        <dt className="text-muted">투자 가능 금액</dt>
        <dd className="text-right">{won(ledger?.cash ?? SEED_CASH)}</dd>
        <dt className="text-muted">주문에 묶인 돈</dt>
        <dd className="text-right">{won(row.reserved)}</dd>
        <dt className="text-muted">주식 평가액</dt>
        <dd className="text-right">{won(row.stock)}</dd>
        <dt className="text-muted">원금 (지급 포함)</dt>
        <dd className="text-right">
          {won(row.principal)}
          {row.granted > 0 && <span className="block text-xs text-muted">관리자 지급 {won(row.granted)}</span>}
        </dd>
      </dl>

      {/* 보유 주식 */}
      <div>
        <h3 className="mb-1.5 text-sm font-semibold">보유 주식 {holdings.length}종목</h3>
        {holdings.length === 0 ? (
          <p className="text-sm text-muted">보유한 주식이 없어요.</p>
        ) : (
          <ul className="divide-y divide-foreground/5 text-sm tabular-nums">
            {holdings.map(([id, h]) => {
              const price = lives[id]?.price ?? h.avg;
              const pl = (price - h.avg) * h.qty;
              return (
                <li key={id} className="flex items-center justify-between gap-3 py-1.5">
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{titleOf(id)}</span>
                    <span className="text-xs text-muted">
                      {h.qty}주 · 평균 {won(h.avg)}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block">{won(price * h.qty)}</span>
                    <span className={`text-xs ${pl > 0 ? "text-up" : pl < 0 ? "text-down" : "text-muted"}`}>
                      {pl > 0 ? "+" : ""}
                      {won(pl)}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* 최근 주문 */}
      <div>
        <h3 className="mb-1.5 text-sm font-semibold">최근 주문 {ledger?.orders.length ?? 0}건</h3>
        {!ledger || ledger.orders.length === 0 ? (
          <p className="text-sm text-muted">주문 내역이 없어요.</p>
        ) : (
          <ul className="max-h-56 divide-y divide-foreground/5 overflow-y-auto text-xs tabular-nums [scrollbar-width:thin]">
            {ledger.orders.slice(0, 30).map((o) => (
              <li key={o.id} className="flex items-center justify-between gap-2 py-1.5">
                <span className="min-w-0 truncate">
                  <span className={o.side === "buy" ? "text-up" : "text-down"}>{SIDE_LABEL[o.side]}</span>{" "}
                  {titleOf(o.listingId)} · {TYPE_LABEL[o.type]} {o.qty}주
                </span>
                <span className="shrink-0 text-muted">
                  {o.fillPrice ? won(o.fillPrice) : o.limit ? won(o.limit) : o.trigger ? won(o.trigger) : ""} ·{" "}
                  {STATUS_LABEL[o.status]} · {ago(o.createdAt, now)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* 랭킹 */}
      <div className="flex flex-col gap-2 border-t border-foreground/10 pt-4 text-sm">
        <h3 className="font-semibold">랭킹</h3>
        {rank ? (
          <p className="text-muted">
            &lsquo;{rank.name}&rsquo; · 랭킹 수익률 {pct(rank.ret)} (계좌로 계산 {pct(row.ret)}) · 총자산 {compactWon(rank.total)}
          </p>
        ) : (
          <p className="text-muted">{banned ? "랭킹 참여가 막혀 있어요." : "랭킹에 참여하지 않았어요."}</p>
        )}
        {flag && <p className="rounded-lg bg-red-600/10 px-3 py-2 text-danger">의심: {flag}</p>}
        <div className="flex gap-2">
          {!banned && (
            <button
              type="button"
              onClick={onBan}
              disabled={busy}
              className="h-9 flex-1 rounded-lg border border-red-600/40 font-semibold text-danger hover:bg-red-600/10 disabled:opacity-40"
            >
              랭킹에서 빼고 막기
            </button>
          )}
          {banned && (
            <button
              type="button"
              onClick={() => run(() => unbanRanking(row.id), "랭킹 참여 막기를 풀었어요.")}
              disabled={busy}
              className="h-9 flex-1 rounded-lg border border-foreground/15 font-semibold hover:bg-accent/10 disabled:opacity-40"
            >
              막기 풀기
            </button>
          )}
        </div>
      </div>

      {/* 관리 */}
      <div className="flex flex-col gap-2 border-t border-foreground/10 pt-4">
        <h3 className="text-sm font-semibold">투자금 지급</h3>
        <div className="flex gap-2">
          <input
            inputMode="numeric"
            value={amountText}
            onChange={(e) => setAmountText(e.target.value.replace(/[^\d]/g, "") ? groupDigits(Number(e.target.value.replace(/[^\d]/g, ""))) : "")}
            placeholder="금액 (원)"
            aria-label="지급할 금액"
            className="h-9 min-w-0 flex-1 rounded-lg border border-foreground/15 bg-transparent px-3 text-right text-sm tabular-nums outline-none focus:border-foreground/40"
          />
          <button
            type="button"
            onClick={onGrant}
            disabled={busy || amount <= 0}
            className="h-9 shrink-0 rounded-lg bg-accent px-4 text-sm font-semibold text-background hover:opacity-90 disabled:opacity-40"
          >
            지급
          </button>
        </div>
        <div className="flex gap-1.5">
          {[1_000_000, 5_000_000, 10_000_000].map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setAmountText(groupDigits(Math.min(MAX_GRANT, amount + v)))}
              className="rounded-md border border-foreground/10 px-2 py-1 text-xs text-muted hover:text-foreground"
            >
              +{compactWon(v)}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted">지급한 돈은 원금으로 쳐서 수익률이 부풀려지지 않아요.</p>

        <button
          type="button"
          onClick={onReset}
          disabled={busy}
          className="mt-2 h-9 rounded-lg border border-red-600/40 text-sm font-semibold text-danger hover:bg-red-600/10 disabled:opacity-40"
        >
          포트폴리오 초기화
        </button>
        {/* 투자 기록이 없는 회원(지운 계정·시험 계정 등)만: 목록에서 정리 */}
        {!ledger && (
          <button
            type="button"
            onClick={onDeleteProfile}
            disabled={busy}
            className="h-9 rounded-lg border border-foreground/15 text-sm font-semibold text-muted hover:bg-foreground/[0.06] hover:text-foreground disabled:opacity-40"
          >
            회원 정보 지우기
          </button>
        )}
        {msg && (
          <p role="status" className={`text-sm ${msg.ok ? "text-muted" : "text-danger"}`}>
            {msg.text}
          </p>
        )}
      </div>
    </div>
  );
}
