"use client";

// 피드: 트위터처럼 내 투자 이야기·사진·보유 주식 카드를 올리는 곳.
// 회원 글·댓글은 Firestore 에 저장해 모두가 함께 본다 (community.ts).
// 분위기를 위한 모의 투자자 글은 작품 토론(feed.ts)의 문장으로 만들고, 그 글에 단 댓글·좋아요 표시는 이 브라우저에 둔다.

import { mulberry32, type Listing } from "./data";
import { botPost } from "./feed";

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

// 다른 투자자 글 하나 (rnd·id 를 주면 결정적)
export function botFeedPost(l: Listing, at: number, rnd: () => number = Math.random, id?: string): FeedPost {
  const p = botPost(l, at, rnd);
  const withCard = p.holding > 0 && rnd() < 0.35;
  return {
    id: id ?? `f${p.id}`,
    author: p.author,
    text: p.text,
    tags: [l.id],
    card: withCard ? { listingId: l.id, qty: p.holding, avg: Math.round(l.basePrice * (0.85 + rnd() * 0.3)) } : undefined,
    likes: p.likes,
    replyCount: Math.floor(rnd() * 12),
    at,
  };
}

// 처음 보이는 다른 투자자 글: 같은 날에는 같은 글(id)이 나와 좋아요가 이어진다
export function seedFeed(listings: Listing[], now: number, n = 24): FeedPost[] {
  if (listings.length === 0) return [];
  const day = Math.floor(now / 86400000);
  const rnd = mulberry32(day * 7919 + 17);
  let ago = 0;
  // 같은 문장이 한 피드에 두 번 나오지 않게 (반복되면 연출된 글이라는 게 바로 보인다)
  const out: FeedPost[] = [];
  const seen = new Set<string>();
  for (let tries = 0; out.length < n && tries < n * 6; tries++) {
    ago += 3 + Math.floor(rnd() * 25);
    const l = listings[Math.floor(rnd() * listings.length)];
    const p = botFeedPost(l, now - ago * 60000, rnd, `s${day}-${out.length}`);
    if (seen.has(p.text)) continue;
    seen.add(p.text);
    out.push(p);
  }
  return out;
}

// 사진은 JPEG 로 줄여 글과 함께 저장한다. Firestore 문서 하나가 1MB 까지라 700KB 안쪽이 될 때까지 줄인다
export const IMAGE_MAX_CHARS = 700_000;
export async function compressImage(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("사진을 읽지 못했어요. 다른 사진을 골라 주세요."));
      el.src = url;
    });
    for (const [max, quality] of [[1280, 0.82], [1080, 0.75], [900, 0.7], [720, 0.65], [560, 0.6]]) {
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
      if (url.length <= IMAGE_MAX_CHARS) return url;
    }
    throw new Error("사진이 너무 커요. 다른 사진을 골라 주세요.");
  } finally {
    URL.revokeObjectURL(url);
  }
}
