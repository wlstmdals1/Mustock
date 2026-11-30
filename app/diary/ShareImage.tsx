"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Download, Link2, RotateCw, Share2, X } from "lucide-react";
import { Sheet } from "@/app/components/Sheet";
import { useAuth } from "@/app/lib/auth-context";
import { makeShareImage } from "@/app/lib/diary";
import { shareRecordPath, toTicketCard } from "@/app/lib/diary-share";
import type { DiaryEntry } from "@/app/lib/diary-stats";

// 공유 그림 창 (연말 결산 · 기록 한 장 티켓 · 회전문 도장판): 서버가 그린 PNG 를 미리 보여 주고 저장·공유
// (폰은 공유 창으로 인스타그램 스토리 등에 바로). 그림에 내 이름을 넣을지 고를 수 있고, 다른 선택(options)은 부른 쪽이 둔다
export function ShareImageSheet({
  kind,
  heading,
  alt,
  fileName,
  shareTitle,
  card,
  options,
  note,
  footer,
  onClose,
}: {
  kind: "recap" | "ticket" | "stamps";
  heading: string;
  alt: string;
  fileName: string;
  shareTitle: string;
  card: (name: string | undefined) => unknown; // 그림 값 (이름을 넣으면 "○○님의")
  options?: ReactNode;
  note: string; // 그림에 무엇이 들어가고 무엇이 빠지는지
  footer?: ReactNode; // 그림 저장·공유 아래 (티켓: 같이 본 친구에게 링크)
  onClose: () => void;
}) {
  const { user } = useAuth();
  const [showName, setShowName] = useState(true);
  const member = user && user.provider !== "guest";
  const name = member && showName ? user.name : undefined;
  // 그림에 들어가는 값 그대로를 열쇠로: 일지가 다시 불려 와 객체가 새로 만들어져도 그림 값이 같으면 다시 그리지 않는다.
  // 한 번 그린 그림은 창이 열려 있는 동안 열쇠마다 기억한다 (좌석·메모·이름을 껐다 켜도 서버에 다시 묻지 않게)
  const key = JSON.stringify(card(name));
  const [images, setImages] = useState<Map<string, { url: string; file: File }>>(() => new Map());
  const [failed, setFailed] = useState<{ key: string; error: string } | null>(null);
  const [attempt, setAttempt] = useState(0); // '다시 만들기'를 누르면 늘려 다시 부른다
  const imagesRef = useRef(images);
  useEffect(() => {
    imagesRef.current = images;
  });
  // 창을 닫을 때 만든 그림 주소를 모두 놓아 준다
  useEffect(
    () => () => {
      for (const v of imagesRef.current.values()) URL.revokeObjectURL(v.url);
    },
    []
  );

  useEffect(() => {
    if (images.has(key)) return;
    let alive = true;
    makeShareImage(kind, JSON.parse(key))
      .then((blob) => {
        if (!alive) return;
        const v = { url: URL.createObjectURL(blob), file: new File([blob], fileName, { type: "image/png" }) };
        setImages((m) => new Map(m).set(key, v));
      })
      .catch(
        (e: unknown) =>
          alive &&
          setFailed({
            key,
            // 422: 그림에 들어갈 글자에 금지어·링크 (서버 unsafeShareText) — 다시 만들어도 같으니 고칠 곳을 알려 준다
            error:
              e instanceof Error && e.message === "422"
                ? "그림에 넣을 수 없는 말이나 링크가 있어요. 메모·이름을 빼거나 기록을 고친 뒤 다시 만들어 주세요."
                : "그림을 만들지 못했어요. 잠시 후 다시 시도해 주세요.",
          })
      );
    return () => {
      alive = false;
    };
    // kind·fileName 은 같은 창에서 바뀌지 않는다. images 는 열쇠가 바뀔 때만 본다 (다른 그림이 들어올 때마다 다시 부르지 않게)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt]);

  const image = images.get(key);
  const ready = image ? { key, ...image, error: undefined } : failed?.key === key ? { key, url: undefined, file: undefined, error: failed.error } : null;
  const canShare = Boolean(ready?.file && typeof navigator !== "undefined" && navigator.canShare?.({ files: [ready.file] }));

  const share = async () => {
    if (!ready?.file) return;
    try {
      await navigator.share({ files: [ready.file], title: shareTitle });
    } catch {
      // 공유 창을 닫은 경우 — 그대로 둔다
    }
  };

  return (
    <Sheet label={heading} onClose={onClose} center="sm">
      <div className="rounded-t-2xl bg-background px-4 pb-5 pt-3 sm:rounded-2xl">
        <div className="flex items-center justify-between">
          <h2 className="font-bold">{heading}</h2>
          <button type="button" onClick={onClose} aria-label="닫기" className="hit-44 -mr-2 rounded-lg p-2 text-muted hover:text-foreground">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="mx-auto mt-3 flex aspect-[9/16] max-h-[55dvh] items-center justify-center overflow-hidden rounded-2xl bg-foreground/[0.04]">
          {ready?.url ? (
            // eslint-disable-next-line @next/next/no-img-element -- 방금 만든 그림(blob 주소)
            <img src={ready.url} alt={alt} className="h-full w-full object-contain" />
          ) : ready?.error ? (
            <div role="alert" className="flex flex-col items-center gap-3 px-6 text-center">
              <p className="text-sm text-danger">{ready.error}</p>
              <button
                type="button"
                onClick={() => {
                  setFailed(null);
                  setAttempt((n) => n + 1);
                }}
                className="flex h-11 items-center gap-1.5 rounded-xl border border-foreground/15 px-4 text-sm font-semibold hover:bg-foreground/[0.06]"
              >
                <RotateCw className="h-4 w-4" aria-hidden />
                다시 만들기
              </button>
            </div>
          ) : (
            <p role="status" className="text-sm text-muted">그림을 만드는 중…</p>
          )}
        </div>
        <div className="mt-3 flex flex-col gap-2">
          {member && (
            <label className="flex items-center gap-2 text-sm pointer-coarse:min-h-11">
              <input type="checkbox" checked={showName} onChange={(e) => setShowName(e.target.checked)} className="h-4 w-4 accent-[#e0b75a] pointer-coarse:h-5 pointer-coarse:w-5" />
              그림에 내 이름({user.name}) 넣기
            </label>
          )}
          {options}
        </div>
        <p className="mt-2 text-xs text-muted">{note}</p>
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
        {footer}
      </div>
    </Sheet>
  );
}

// 그림 창 안의 켜고 끄는 선택 한 줄 (좌석 넣기 등)
export function ShareOption({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <label className="flex items-center gap-2 text-sm pointer-coarse:min-h-11">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4 accent-[#e0b75a] pointer-coarse:h-5 pointer-coarse:w-5" />
      {children}
    </label>
  );
}

// 기록 한 장을 티켓 그림으로 — 티켓북 한 면처럼 앨범 판에 끼운 티켓 ('No. n'). 좌석은 기본으로 넣고, 한 줄 메모는 본인이 켰을 때만
export function TicketShareSheet({ e, round, badge, no, onClose }: { e: DiaryEntry; round: number; badge?: string; no?: number; onClose: () => void }) {
  const [seat, setSeat] = useState(true);
  const [memo, setMemo] = useState(false);
  return (
    <ShareImageSheet
      kind="ticket"
      heading="티켓 그림"
      alt={`${e.title} ${round}회차 관람 티켓 그림`}
      fileName={`뮤즈다이어리-${e.date}-${round}회차.png`}
      shareTitle={`${e.title} ${round}회차`}
      card={(name) => toTicketCard(e, round, badge, { name, seat, memo, no })}
      options={
        <>
          {e.seat && (
            <ShareOption checked={seat} onChange={setSeat}>
              좌석({e.seat}) 넣기
            </ShareOption>
          )}
          {e.memo && (
            <ShareOption checked={memo} onChange={setMemo}>
              한 줄 메모 넣기
            </ShareOption>
          )}
        </>
      }
      note="그림은 저장되지 않아요. 날짜·회차·캐스트·별점·감정 태그가 들어가요."
      footer={<FriendLink e={e} />}
      onClose={onClose}
    />
  );
}

// 같이 본 친구에게: 이 공연(작품·날짜·시각·공연장·캐스트)이 채워진 기록 창을 여는 링크를 보낸다 (diary-share.ts shareRecordPath).
// 폰은 공유 창으로, 공유 창이 없으면 링크를 복사한다
function FriendLink({ e }: { e: DiaryEntry }) {
  const [copied, setCopied] = useState<boolean | null>(null);
  const send = async () => {
    const url = window.location.origin + shareRecordPath(e);
    const text = `${e.title} 같이 본 공연, 뮤즈다이어리에 남겨요`;
    if (navigator.share) {
      try {
        await navigator.share({ title: e.title, text, url });
      } catch {
        // 공유 창을 닫은 경우
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className="mt-4 flex items-center gap-3 border-t border-foreground/10 pt-4">
      <p className="min-w-0 flex-1 text-sm">
        <span className="block font-semibold">같이 본 친구가 있나요?</span>
        <span className="block text-xs text-muted">
          {copied === true
            ? "링크를 복사했어요. 친구에게 붙여 넣어 보내세요."
            : copied === false
              ? "복사하지 못했어요. 다시 눌러 주세요."
              : "링크를 열면 이 공연이 채워진 기록 창이 열려요. 좌석·별점·메모는 보내지 않아요."}
        </span>
      </p>
      <button
        type="button"
        onClick={send}
        className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl border border-foreground/15 px-3.5 text-sm font-semibold hover:bg-foreground/[0.06]"
      >
        <Link2 className="h-4 w-4" aria-hidden />
        링크 보내기
      </button>
      <span role="status" className="sr-only">
        {copied === true ? "링크를 복사했어요." : ""}
      </span>
    </div>
  );
}
