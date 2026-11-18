"use client";

import { useEffect, useState } from "react";
import { Download, Share2, X } from "lucide-react";
import { Sheet } from "@/app/components/Sheet";
import { useDisplayTitle } from "@/app/components/LevelBadge";
import { useAuth } from "@/app/lib/auth-context";
import { firebaseAuth } from "@/app/lib/firebase";
import { useMarket, usePortfolioTotals } from "@/app/lib/market";
import { BRAG_WORKS, type BragCard } from "@/app/lib/brag-card";
import { RARITY, parseKey, type CardKind } from "@/app/lib/cards";

// 내 계좌 자랑: 서버가 그린 스토리 비율 그림(PNG)을 미리 보여 주고 저장·공유 (연말 결산 그림과 같은 방식, app/api/stock/brag-image)
export function BragButton() {
  const [open, setOpen] = useState(false);
  const { holdings } = useMarket();
  const { totalReturn } = usePortfolioTotals();
  if (!Object.keys(holdings).length && Math.abs(totalReturn) < 0.05) return null; // 아직 보여 줄 게 없다
  const label = totalReturn > 0 ? "수익률 자랑하기" : "내 수익률 공유";
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="hit-44 inline-flex h-9 items-center gap-1.5 rounded-xl bg-foreground/[0.06] px-3 text-sm font-medium text-muted hover:bg-foreground/[0.1] hover:text-foreground"
      >
        <Share2 className="h-4 w-4" aria-hidden />
        {label}
      </button>
      {open && <BragSheet label={label} onClose={() => setOpen(false)} />}
    </>
  );
}

async function makeBragImage(card: BragCard): Promise<Blob> {
  const token = await firebaseAuth().currentUser?.getIdToken();
  const res = await fetch("/api/stock/brag-image", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token ?? ""}` },
    body: JSON.stringify(card),
  });
  if (!res.ok) throw new Error(String(res.status));
  return res.blob();
}

function BragSheet({ label, onClose }: { label: string; onClose: () => void }) {
  const { user } = useAuth();
  const { listings, lives, holdings, cards, sentWreaths, game } = useMarket();
  const { totalReturn, profit } = usePortfolioTotals();
  const title = useDisplayTitle();
  const named = Boolean(user && user.provider !== "guest");
  const [showName, setShowName] = useState(true);

  // 연 순간의 값으로 고정한다 (가치가 몇 초마다 바뀌어도 그림을 다시 그리지 않게)
  // shortcut: 보낸 화환 수는 계좌에 남기는 최근 30개까지만 센다, 더 필요하면 원장에 누적 수를 따로
  const [base] = useState<Omit<BragCard, "name">>(() => {
    const byId = new Map(listings.map((l) => [l.id, l]));
    const works = Object.entries(holdings)
      .map(([id, h]) => {
        const price = lives[id]?.price ?? h.last ?? h.avg;
        const l = byId.get(id);
        return { value: price * h.qty, title: l?.title ?? h.title ?? "작품", ret: h.avg ? ((price - h.avg) / h.avg) * 100 : 0, poster: l?.poster };
      })
      .sort((a, b) => b.value - a.value)
      .slice(0, BRAG_WORKS)
      .map((w) => ({ title: w.title, ret: w.ret, poster: w.poster }));
    const best = Object.keys(cards)
      .map((k) => parseKey(k)?.kind)
      .filter((k): k is CardKind => Boolean(k))
      .sort((a, b) => RARITY[b] - RARITY[a])[0];
    return {
      title: `Lv.${game.level}${title ? ` ${title}` : ""}`,
      ret: totalReturn,
      profit,
      works,
      cards: Object.keys(cards).length,
      best,
      wreaths: sentWreaths.length,
    };
  });
  const name = named && showName ? user!.name : undefined;
  const key = JSON.stringify({ ...base, name });

  const [state, setState] = useState<{ key: string; url?: string; file?: File; error?: string } | null>(null);
  const [attempt, setAttempt] = useState(0); // '다시 만들기'
  useEffect(() => {
    let alive = true;
    let url: string | undefined;
    makeBragImage(JSON.parse(key))
      .then((blob) => {
        if (!alive) return;
        url = URL.createObjectURL(blob);
        setState({ key, url, file: new File([blob], "뮤즈증권-내-수익률.png", { type: "image/png" }) });
      })
      .catch(() => alive && setState({ key, error: "그림을 만들지 못했어요. 잠시 후 다시 시도해 주세요." }));
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [key, attempt]);

  const ready = state?.key === key ? state : null;
  const canShare = Boolean(ready?.file && typeof navigator !== "undefined" && navigator.canShare?.({ files: [ready.file] }));
  const share = async () => {
    if (!ready?.file) return;
    try {
      await navigator.share({ files: [ready.file], title: "뮤즈증권 내 수익률", text: "mustock.kr/stock" });
    } catch {
      // 공유 창을 닫은 경우 — 그대로 둔다
    }
  };

  return (
    <Sheet label={label} onClose={onClose} center="sm">
      <div className="rounded-t-2xl bg-background px-4 pb-5 pt-3 sm:rounded-2xl">
        <div className="flex items-center justify-between">
          <h2 className="font-bold">{label}</h2>
          <button type="button" onClick={onClose} aria-label="닫기" className="hit-44 -mr-2 rounded-lg p-2 text-muted hover:text-foreground">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="mx-auto mt-3 flex aspect-[9/16] max-h-[55dvh] items-center justify-center overflow-hidden rounded-2xl bg-foreground/[0.04]">
          {ready?.url ? (
            // eslint-disable-next-line @next/next/no-img-element -- 방금 만든 그림(blob 주소)
            <img src={ready.url} alt={`내 수익률 그림: ${base.ret.toFixed(1)}%`} className="h-full w-full object-contain" />
          ) : ready?.error ? (
            <div className="flex flex-col items-center gap-3 px-6 text-center">
              <p role="alert" className="text-sm text-danger">
                {ready.error}
              </p>
              <button
                type="button"
                onClick={() => {
                  setState(null);
                  setAttempt((n) => n + 1);
                }}
                className="rounded-lg bg-foreground/[0.08] px-4 py-2 text-sm font-semibold hover:bg-foreground/[0.12]"
              >
                다시 만들기
              </button>
            </div>
          ) : (
            <p role="status" className="text-sm text-muted">그림을 만드는 중…</p>
          )}
        </div>
        {named && (
          <label className="mt-3 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={showName} onChange={(e) => setShowName(e.target.checked)} className="h-4 w-4" />
            그림에 내 이름({user!.name}) 넣기
          </label>
        )}
        <p className="mt-2 text-xs text-muted">그림은 저장되지 않아요. 총자산·현금·주 수는 들어가지 않아요.</p>
        <div className="mt-4 flex gap-2">
          <a
            href={ready?.url}
            download={ready?.file?.name}
            aria-disabled={!ready?.url}
            className={`flex h-12 flex-1 items-center justify-center gap-1.5 rounded-xl border border-foreground/15 font-semibold ${
              ready?.url ? "hover:bg-foreground/[0.06]" : "pointer-events-none opacity-40"
            }`}
          >
            <Download className="h-4 w-4" aria-hidden />
            저장
          </a>
          {canShare && (
            <button type="button" onClick={share} className="flex h-12 flex-1 items-center justify-center gap-1.5 rounded-xl bg-accent font-semibold text-background hover:opacity-90">
              <Share2 className="h-4 w-4" aria-hidden />
              공유
            </button>
          )}
        </div>
      </div>
    </Sheet>
  );
}
