"use client";

import Link from "next/link";
import { useState } from "react";
import { useMarket } from "@/app/lib/market";
import { daysToListing, runProgress, type Listing } from "@/app/lib/data";
import { CARD_HOW, CARD_KINDS, CARD_NAME, collectionTitles, displayTitle, RARITY, setsOf, type Card, type CardKind } from "@/app/lib/cards";
import { kstDate } from "@/app/lib/orders";
import { titleOf, XP } from "@/app/lib/game";
import { PosterCard, Rarity } from "./PosterCard";
import { TitleChip } from "./LevelBadge";
import { Sheet } from "./Sheet";

const SHOWN = 20; // 작품 줄은 최근 20편까지

const md = (day: number) => {
  const t = new Date(day * 86400000);
  return `${t.getUTCMonth() + 1}/${t.getUTCDate()}`;
};

// 아직 못 받은 칸: 받는 방법 (로그인 전 예시 앨범도 같은 규칙)
export function hint(kind: CardKind, l: Listing | undefined, held: boolean): string {
  if (!l) return "지난 기회"; // 목록에서 빠진 작품(최종 막)은 더 받을 수 없다
  if (kind === "normal") return "투자하면";
  if (kind === "gold") return "갖고 있는 동안 실제 1위";
  if (kind === "premiere") return daysToListing(l) !== undefined ? "사전 예매하면" : l.info.openDay === 0 ? "오늘 투자하면" : "지난 기회";
  const end = runProgress(l);
  const until = end ? `공연 종료 ${md(end.end)}` : l.category === "영화" ? "상영 종료" : "공연 종료";
  return held ? `${until}까지 갖고 있으면` : `다시 투자해 ${until}까지`;
}

// 아직 못 받은 칸 (세트 완성용 A석·R석은 점선, 특별 세트용 S석·VIP석은 점점선)
export function EmptySlot({ kind, text }: { kind: CardKind; text: string }) {
  return (
    <div
      className={`flex aspect-[2/3] flex-col items-center justify-center rounded-xl border-[1.5px] p-1 text-center text-[11px] leading-snug text-muted ${
        kind === "premiere" || kind === "gold" ? "border-dotted border-foreground/15" : "border-dashed border-foreground/25"
      }`}
    >
      <b className="font-semibold text-foreground/80">{CARD_NAME[kind]}</b>
      {text}
    </div>
  );
}

// 카드 한 장 크게: 포스터 전체 · 받은 날 · 받는 법
function CardView({ kind, card, listing, onClose }: { kind: CardKind; card: Card; listing?: Listing; onClose: () => void }) {
  const title = listing?.title ?? card.title ?? "작품";
  return (
    <Sheet label={`${title} ${CARD_NAME[kind]} 카드`} onClose={onClose} center>
      <div className="rounded-2xl border border-foreground/10 bg-background p-5 text-center shadow-2xl">
        <div className="mx-auto w-full max-w-64">
          <PosterCard kind={kind} card={card} listing={listing} size="lg" shine="loop" clean />
        </div>
        <h2 className="mt-4 text-lg font-bold">{title}</h2>
        <p className="mt-1 flex items-center justify-center gap-1.5 text-sm font-semibold">
          {CARD_NAME[kind]} 카드
          <Rarity kind={kind} size="h-3.5 w-3.5" />
        </p>
        <p className="mt-1.5 text-sm leading-relaxed text-muted">
          {CARD_HOW[kind]} 받는 카드예요.
          {card.at > 0 && <span className="block tabular-nums">{kstDate(card.at).replaceAll("-", ".")} 받음</span>}
        </p>
        {(listing?.poster ?? card.poster) && (
          <p className="mt-1 text-xs text-muted">포스터 {(listing?.category ?? card.category) === "영화" ? "TMDB" : "KOPIS"}</p>
        )}
        <div className={`mt-5 grid gap-2 ${listing ? "grid-cols-2" : ""}`}>
          {listing && (
            <Link href={`/listing/${listing.id}`} onClick={onClose} className="rounded-xl bg-foreground/[0.06] py-3 font-semibold hover:bg-foreground/[0.1]">
              작품 보기
            </Link>
          )}
          <button type="button" onClick={onClose} className="rounded-xl bg-foreground py-3 font-bold text-background hover:opacity-90">
            닫기
          </button>
        </div>
      </div>
    </Sheet>
  );
}

// 내 계좌: 포스터 카드 앨범 (작품별 세트) · 내 수집 (마니아 배지 · 수집 칭호 · 대표 칭호)
export function CardAlbum() {
  const { cards, listings, holdings, game, chooseTitle } = useMarket();
  const byId = new Map(listings.map((l) => [l.id, l]));
  const sets = setsOf(cards);
  const done = sets.filter((s) => s.complete);
  const col = collectionTitles(cards);
  const levelTitle = titleOf(game.level);
  const current = displayTitle(levelTitle, game.title, cards);
  const options = [{ title: levelTitle, need: `Lv.${game.level}`, earned: true, level: true }, ...col.titles.map((t) => ({ ...t, level: false }))];
  const [open, setOpen] = useState<{ kind: CardKind; card: Card; listing?: Listing }>();

  return (
    <>
      <h2 id="cards" className="mb-1 mt-8 flex scroll-mt-24 items-baseline gap-2 font-semibold">
        포스터 카드
        <span className="text-sm font-normal tabular-nums text-muted">
          세트 완성 {col.complete} · 특별 세트 {col.special}
        </span>
      </h2>
      <p className="mb-3 text-xs text-muted">{CARD_NAME.normal} + {CARD_NAME.curtain}을 모으면 세트 완성(경험치 +{XP.set}), {CARD_NAME.premiere}·{CARD_NAME.gold}까지 넷 다 모으면 특별 세트예요. 별이 많을수록 받기 어려워요. 투자금은 쓰지 않아요.{" "}
        <Link href="/guide#game" className="underline underline-offset-2 hover:text-foreground">
          받는 법
        </Link>
      </p>
      {sets.length === 0 ? (
        <p className="rounded-xl border border-dashed border-foreground/15 p-6 text-center text-sm text-muted">
          작품에 투자하면 그 작품의 포스터 카드를 받아요. 공연·상영 종료까지 갖고 있으면 {CARD_NAME.curtain} 카드도 받아요.
        </p>
      ) : (
        <ul className="grid gap-3 @2xl:grid-cols-2">
          {sets.slice(0, SHOWN).map((s) => {
            const l = byId.get(s.listingId);
            const title = l?.title ?? Object.values(s.cards)[0]?.title ?? "작품";
            return (
              <li
                key={s.listingId}
                className={`rounded-2xl border p-3 ${s.special ? "border-amber-500/50 shadow-[0_0_18px_rgb(251_191_36/0.12)]" : s.complete ? "border-green-600/40" : "border-foreground/10"}`}
              >
                <div className="flex items-center gap-2">
                  {l ? (
                    <Link href={`/listing/${s.listingId}`} className="truncate font-semibold hover:underline">
                      {title}
                    </Link>
                  ) : (
                    <span className="truncate font-semibold">{title}</span>
                  )}
                  {s.special ? (
                    <span className="shrink-0 rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-bold text-warn">특별 세트</span>
                  ) : s.complete ? (
                    <span className="shrink-0 rounded-full bg-green-600/15 px-2 py-0.5 text-xs font-bold text-good">세트 완성</span>
                  ) : null}
                  <span className="ml-auto shrink-0 text-xs tabular-nums text-muted">{CARD_KINDS.filter((k) => s.cards[k]).length} / 4</span>
                </div>
                <div className="mt-2.5 grid grid-cols-4 gap-1.5">
                  {CARD_KINDS.map((k) => {
                    const card = s.cards[k];
                    return card ? (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setOpen({ kind: k, card, listing: l })}
                        aria-label={`${title} ${CARD_NAME[k]} 카드, 희귀도 ${RARITY[k]}, 크게 보기`}
                        className="block rounded-xl transition-transform hover:-translate-y-0.5 motion-reduce:transition-none"
                      >
                        <PosterCard kind={k} card={card} listing={l} caption={false} />
                      </button>
                    ) : (
                      <EmptySlot key={k} kind={k} text={hint(k, l, !!holdings[s.listingId])} />
                    );
                  })}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {sets.length > SHOWN && <p className="mt-1 text-xs text-muted">최근 {SHOWN}편만 보여요.</p>}
      {open && <CardView {...open} onClose={() => setOpen(undefined)} />}

      <h2 id="collection" className="mb-3 mt-8 scroll-mt-24 font-semibold">
        내 수집
      </h2>
      <div className="grid gap-3 @2xl:grid-cols-2">
        <section aria-label="마니아 배지" className="rounded-2xl border border-foreground/10 p-4">
          <div className="flex items-baseline justify-between">
            <h3 className="font-semibold">마니아 배지</h3>
            <span className="text-xs tabular-nums text-muted">{done.length}개</span>
          </div>
          {done.length === 0 ? (
            <p className="mt-3 text-sm text-muted">세트를 완성한 작품마다 ‘○○ 마니아’ 배지를 받아요.</p>
          ) : (
            <ul className="mt-3 flex flex-wrap gap-3">
              {done.map((s) => {
                const l = byId.get(s.listingId);
                const card = s.cards.normal!;
                const poster = l?.poster ?? card.poster;
                const title = l?.title ?? card.title ?? "작품";
                return (
                  <li key={s.listingId} className="w-16 text-center text-[11px] leading-tight">
                    <span
                      className={`mx-auto block h-14 w-14 overflow-hidden rounded-full bg-foreground/10 ${s.special ? "ring-[3px] ring-amber-400" : "ring-1 ring-foreground/15"}`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- 외부 포스터 */}
                      {poster && <img src={poster} alt="" className="h-full w-full object-cover" loading="lazy" />}
                    </span>
                    <span className="mt-1 block truncate">{title}</span>
                    <span className="block text-muted">{s.special ? "특별" : "마니아"}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section aria-label="수집 칭호와 대표 칭호" className="rounded-2xl border border-foreground/10 p-4">
          <h3 className="font-semibold">대표 칭호</h3>
          <p className="mt-0.5 text-xs text-muted">랭킹·피드·관객 토론에서 이름 옆에 하나만 보여요. 받은 칭호 중에서 골라요.</p>
          <ul role="radiogroup" aria-label="대표 칭호" className="mt-3 flex flex-col gap-1.5">
            {options.map((o) => {
              const on = current === o.title;
              return (
                <li key={o.title}>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={on}
                    disabled={!o.earned}
                    tabIndex={on ? 0 : -1}
                    onClick={() => chooseTitle(o.title)}
                    onKeyDown={(e) => {
                      const step = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
                      if (!step) return;
                      e.preventDefault();
                      const earned = options.filter((x) => x.earned);
                      const next = earned[(earned.findIndex((x) => x.title === o.title) + step + earned.length) % earned.length];
                      chooseTitle(next.title);
                      const group = e.currentTarget.closest('[role="radiogroup"]');
                      requestAnimationFrame(() => group?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus());
                    }}
                    className={`flex min-h-11 w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-sm disabled:cursor-default ${
                      on ? "border-foreground bg-foreground/[0.05]" : "border-foreground/10 enabled:hover:bg-foreground/[0.03]"
                    } ${o.earned ? "" : "opacity-70"}`}
                  >
                    <span aria-hidden className={`h-4 w-4 shrink-0 rounded-full ${on ? "border-[5px] border-foreground" : "border-2 border-foreground/30"}`} />
                    <TitleChip title={o.title} className="ml-0" />
                    <span className="text-xs text-muted">
                      {o.level ? `${o.need} 레벨 칭호` : o.earned ? `${o.need} 달성` : `${o.need} 모으면`}
                    </span>
                    {!o.level && !o.earned && "now" in o && (
                      <span className="ml-auto text-xs tabular-nums text-muted">
                        {o.now} / {o.goal}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </>
  );
}
