"use client";

// 피드: 트위터처럼 내 투자 이야기·사진·보유 주식 카드를 올리는 곳.
// 회원 글·댓글은 Firestore 에 저장해 모두가 함께 본다 (community.ts).

export const FEED_MAX = 280; // 글 최대 길이
export const REPLY_MAX = 200; // 댓글 최대 길이
export const TAG_MAX = 3; // 글 하나에 붙일 수 있는 작품 수

// 보유 주식 카드: 올린 순간의 수량·평균 투자가 (수익률은 볼 때의 실시간 가치로 계산)
export interface HoldingCard {
  listingId: string;
  qty: number;
  avg: number;
}

export interface Reply {
  id: string;
  uid?: string; // 회원 댓글 (없으면 이 브라우저에만 있는 모의 글 댓글)
  author: string;
  avatar?: string;
  text: string;
  at: number;
}

export interface FeedPost {
  id: string;
  uid?: string; // 회원 글 (없으면 모의 투자자 글)
  author: string;
  avatar?: string;
  text: string;
  image?: string; // 줄여 저장한 사진 (data URL)
  tags: string[]; // 작품 id
  card?: HoldingCard;
  title?: string; // 글쓴이 대표 칭호 (글을 쓸 때 기준)
  likes: number; // 회원 글: 전체 좋아요 수 / 모의 글: 다른 사람 좋아요 수 (내 좋아요는 따로 기억)
  replyCount: number; // 회원 글: 전체 댓글 수 / 모의 글: 모의 댓글 수
  at: number;
}

const LIKES_KEY = "mustock.feed.likes";
const REPLIES_KEY = "mustock.feed.replies";

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

// 저장 공간이 모자라면(사진이 큰 경우) false
function save(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export const loadLikes = () => new Set(load<string[]>(LIKES_KEY, []));
export const saveLikes = (liked: Set<string>) => save(LIKES_KEY, [...liked].slice(-500));

// 좋아요 표시 하나를 바꾼 새 집합 (이 브라우저에도 저장)
export function setLike(liked: Set<string>, id: string, on: boolean): Set<string> {
  const next = new Set(liked);
  if (on) next.add(id);
  else next.delete(id);
  saveLikes(next);
  return next;
}
export const loadReplies = () => load<Record<string, Reply[]>>(REPLIES_KEY, {});
export const saveReplies = (replies: Record<string, Reply[]>) => save(REPLIES_KEY, replies);

// 모의 글에 다는 내 댓글 하나 (지금 시각으로)
export function makeReply(author: string, avatar: string | undefined, text: string): Reply {
  const at = Date.now();
  return { id: `r${at}`, author, avatar, text, at };
}

// 사진은 JPEG 로 줄여 글과 함께 저장한다. Firestore 문서 하나가 1MB 까지라 700KB 안쪽이 될 때까지 줄인다
export const IMAGE_MAX_CHARS = 700_000;
const PHOTO_STEPS: [number, number][] = [[1280, 0.82], [1080, 0.75], [900, 0.7], [720, 0.65], [560, 0.6]];
// steps: [긴 변 px, JPEG 품질] 을 차례로 줄여 maxChars 안에 들 때까지 (썸네일은 작은 단계만 넘긴다)
export async function compressImage(file: File, steps = PHOTO_STEPS, maxChars = IMAGE_MAX_CHARS): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("사진을 읽지 못했어요. 다른 사진을 골라 주세요."));
      el.src = url;
    });
    for (const [max, quality] of steps) {
      const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * scale));
      const h = Math.max(1, Math.round(img.naturalHeight * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("사진을 줄이지 못했어요. 다른 사진을 골라 주세요.");
      ctx.fillStyle = "#ffffff"; // 투명한 PNG 는 흰 바탕으로
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      const url = canvas.toDataURL("image/jpeg", quality);
      if (url.length <= maxChars) return url;
    }
    throw new Error("사진이 너무 커요. 다른 사진을 골라 주세요.");
  } finally {
    URL.revokeObjectURL(url);
  }
}
