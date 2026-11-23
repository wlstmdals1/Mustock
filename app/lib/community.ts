"use client";

// 모두가 함께 보는 글: 피드 글·댓글, 작품 관객 토론 (Firestore).
//   posts/{id}                 피드 글   { uid, author, avatar?, text, image?, tags, card?, likeCount, replyCount, lastReply?, createdAt }
//   posts/{id}/replies/{id}    댓글      { uid, author, avatar?, text, createdAt }
//   talks/{id}                 토론 글   { uid, listingId, author, holding, stance, text, likeCount, createdAt }
//   posts|talks/{id}/likes/{uid}  좋아요  { createdAt }
// 누구나 읽고, 로그인하면 쓰고, 내 글은 내가·모든 글은 관리자가 지운다 (firestore.rules).
// 좋아요를 눌렀는지는 이 브라우저가 기억하고(화면 표시용), 서버는 회원마다 좋아요 문서 하나로 한 번만 센다.

import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  where,
  writeBatch,
  type DocumentData,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
} from "firebase/firestore";
import { FirebaseError } from "firebase/app";
import type { SessionUser } from "./auth-context";
import type { Post, Stance } from "./feed";
import { firestore } from "./firebase";
import type { FeedPost, HoldingCard, Reply } from "./social";

const POSTS = "posts";
const REPLIES = "replies";
const LIKES = "likes";
const TALKS = "talks";
const FEED_LIMIT = 100;
const TALK_LIMIT = 200;

// 서버 시각이 아직 안 정해진(방금 쓴) 글은 추정 시각으로
function atOf(d: QueryDocumentSnapshot<DocumentData>): number {
  return d.get("createdAt", { serverTimestamps: "estimate" })?.toMillis?.() ?? Date.now();
}

function toFeedPost(d: QueryDocumentSnapshot<DocumentData>): FeedPost {
  const v = d.data();
  return {
    id: d.id,
    uid: v.uid,
    author: v.author ?? "(알 수 없음)",
    avatar: v.avatar ?? undefined,
    text: v.text ?? "",
    image: v.image ?? undefined,
    tags: Array.isArray(v.tags) ? v.tags : [],
    card: v.card ?? undefined,
    title: titleOf(v.title),
    likes: typeof v.likeCount === "number" ? Math.max(0, v.likeCount) : 0,
    replyCount: typeof v.replyCount === "number" ? Math.max(0, v.replyCount) : 0,
    at: atOf(d),
  };
}

function toTalk(d: QueryDocumentSnapshot<DocumentData>): Post & { listingId: string } {
  const v = d.data();
  return {
    id: d.id,
    uid: v.uid,
    listingId: v.listingId,
    author: v.author ?? "(알 수 없음)",
    holding: typeof v.holding === "number" ? v.holding : 0,
    stance: v.stance === "up" || v.stance === "down" ? v.stance : null,
    text: v.text ?? "",
    title: titleOf(v.title),
    likes: typeof v.likeCount === "number" ? Math.max(0, v.likeCount) : 0,
    at: atOf(d),
  };
}

const titleOf = (v: unknown) => (typeof v === "string" && v.length <= 10 ? v : undefined);

// 대표 칭호를 붙여 쓰고, 칭호를 받아 주는 보안 규칙(firestore.rules)이 아직 게시되지 않았으면 칭호 없이 다시 (글쓰기가 막히지 않게)
async function writeWithTitle(write: (extra: { title?: string }) => Promise<void>, title?: string): Promise<void> {
  if (!title) return write({});
  try {
    await write({ title });
  } catch (e) {
    if ((e as { code?: string }).code !== "permission-denied") throw e;
    await write({});
  }
}

// Firestore 는 undefined 필드를 받지 않으므로 값이 있는 것만
function defined<T extends Record<string, unknown>>(o: T): Partial<T> {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Partial<T>;
}

// ── 피드 ──────────────────────────────────────────────

export function subscribeFeed(onData: (posts: FeedPost[]) => void, onError: (e: Error) => void): () => void {
  const q = query(collection(firestore(), POSTS), orderBy("createdAt", "desc"), limit(FEED_LIMIT));
  return onSnapshot(q, (s) => onData(s.docs.map(toFeedPost)), onError);
}

export async function createFeedPost(
  user: SessionUser,
  p: { text: string; image?: string; tags: string[]; card?: HoldingCard },
  title?: string
): Promise<void> {
  await writeWithTitle(async (extra) => {
    const ref = doc(collection(firestore(), POSTS));
    const batch = writeBatch(firestore());
    batch.set(ref, {
      ...defined({ avatar: user.avatar, image: p.image, card: p.card, ...extra }),
      uid: user.id,
      author: user.name,
      text: p.text,
      tags: p.tags,
      likeCount: 0,
      replyCount: 0,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  }, title);
}

// 글을 지우면 달린 댓글도 함께 (Firestore 는 하위 문서를 저절로 지우지 않는다).
// 한 번에 쓸 수 있는 건 500건까지라 댓글은 나눠서 지우고, 글은 마지막에 지운다 (중간에 실패하면 다시 지울 때 남은 댓글부터)
// 좋아요 문서(likes)는 각 회원만 지울 수 있어서 남는다 — 글이 없으면 보이지 않는다
const DELETE_CHUNK = 450;
export async function deleteFeedPost(id: string): Promise<void> {
  const db = firestore();
  const replies = (await getDocs(collection(db, POSTS, id, REPLIES))).docs;
  for (let i = 0; i < replies.length; i += DELETE_CHUNK) {
    const batch = writeBatch(db);
    for (const r of replies.slice(i, i + DELETE_CHUNK)) batch.delete(r.ref);
    await batch.commit();
  }
  await deleteDoc(doc(db, POSTS, id));
}

export function subscribeReplies(postId: string, onData: (r: Reply[]) => void): () => void {
  const q = query(collection(firestore(), POSTS, postId, REPLIES), orderBy("createdAt", "asc"), limit(200));
  return onSnapshot(
    q,
    (s) =>
      onData(
        s.docs.map((d) => {
          const v = d.data();
          return { id: d.id, uid: v.uid, author: v.author ?? "(알 수 없음)", avatar: v.avatar ?? undefined, text: v.text ?? "", at: atOf(d) };
        })
      ),
    () => onData([])
  );
}

// 댓글 수는 그 댓글 id(lastReply)와 함께 바꾼다 — 규칙이 댓글을 실제로 달거나 지웠는지 확인한다 (firestore.rules)
export async function addReply(postId: string, user: SessionUser, text: string): Promise<void> {
  const db = firestore();
  const batch = writeBatch(db);
  const ref = doc(collection(db, POSTS, postId, REPLIES));
  batch.set(ref, {
    ...defined({ avatar: user.avatar }),
    uid: user.id,
    author: user.name,
    text,
    createdAt: serverTimestamp(),
  });
  batch.update(doc(db, POSTS, postId), { replyCount: increment(1), lastReply: ref.id });
  await batch.commit();
}

export async function deleteReply(postId: string, replyId: string): Promise<void> {
  const db = firestore();
  const batch = writeBatch(db);
  batch.delete(doc(db, POSTS, postId, REPLIES, replyId));
  batch.update(doc(db, POSTS, postId), { replyCount: increment(-1), lastReply: replyId });
  await batch.commit();
}

// ── 관객 토론 ─────────────────────────────────────────

// 작품별 최근 글 TALK_LIMIT 개 (새것부터). 서버가 최신순으로 잘라야 글이 쌓인 작품에서도 새 글이 빠지지 않는다
// → 복합 색인 talks(listingId 오름차순, createdAt 내림차순)가 필요하다 (Firebase 콘솔 → Firestore → 색인).
// 색인이 아직 없으면(failed-precondition) 예전처럼 작품으로만 찾고 화면에서 정렬한다
export function subscribeTalks(
  listingId: string,
  onData: (posts: Post[]) => void,
  onError: (e: Error) => void
): () => void {
  const byListing = where("listingId", "==", listingId);
  const show = (s: QuerySnapshot<DocumentData>) => onData(s.docs.map(toTalk).sort((a, b) => b.at - a.at));
  let stop = onSnapshot(query(collection(firestore(), TALKS), byListing, orderBy("createdAt", "desc"), limit(TALK_LIMIT)), show, (e) => {
    if ((e as { code?: string }).code !== "failed-precondition") return onError(e);
    console.warn("관객 토론 색인이 없어 예전 방식으로 불러와요 (아래 주소로 색인을 만들 수 있어요)", e.message);
    stop =onSnapshot(query(collection(firestore(), TALKS), byListing, limit(TALK_LIMIT)), show, onError);
  });
  return () => stop();
}

export async function createTalk(
  user: SessionUser,
  p: { listingId: string; holding: number; stance: Stance; text: string },
  title?: string
): Promise<void> {
  await writeWithTitle(async (extra) => {
    const batch = writeBatch(firestore());
    batch.set(doc(collection(firestore(), TALKS)), {
      ...extra,
      uid: user.id,
      listingId: p.listingId,
      author: user.name,
      holding: p.holding,
      stance: p.stance,
      text: p.text,
      likeCount: 0,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  }, title);
}

export async function deleteTalk(id: string): Promise<void> {
  await deleteDoc(doc(firestore(), TALKS, id));
}

// ── 좋아요 ────────────────────────────────────────────

// 내 좋아요 문서(…/likes/{uid})를 만들거나 지우면서 숫자를 ±1 — 한 사람이 한 글에 한 번만 (firestore.rules).
// 반환값 = 서버 기준 '눌림' 상태 (화면은 이것으로 맞춘다):
//   규칙이 거절하면 서버에 이미 좋아요가 있는 경우라 눌림 — 다른 기기에서 눌렀거나, 규칙이 바뀌기 전에 눌러
//   좋아요 문서 없이 숫자만 올라간 좋아요(취소할 수 없다). 눌림으로 두어야 다시 눌러 한 번 더 세지 않는다.
//   그 밖의 실패(네트워크 등)는 누르기 전 상태로
export async function bumpLike(kind: "post" | "talk", id: string, uid: string, delta: 1 | -1): Promise<boolean> {
  const db = firestore();
  const coll = kind === "post" ? POSTS : TALKS;
  const like = doc(db, coll, id, LIKES, uid);
  const batch = writeBatch(db);
  if (delta > 0) batch.set(like, { createdAt: serverTimestamp() });
  else batch.delete(like);
  batch.update(doc(db, coll, id), { likeCount: increment(delta) });
  try {
    await batch.commit();
    return delta > 0;
  } catch (e) {
    return e instanceof FirebaseError && e.code === "permission-denied" ? true : delta < 0;
  }
}

// ── 관리자: 최근 글 모아 보기 ─────────────────────────

export async function loadRecentPosts(n = 200): Promise<FeedPost[]> {
  const s = await getDocs(query(collection(firestore(), POSTS), orderBy("createdAt", "desc"), limit(n)));
  return s.docs.map(toFeedPost);
}

export async function loadRecentTalks(n = 200): Promise<(Post & { listingId: string })[]> {
  const s = await getDocs(query(collection(firestore(), TALKS), orderBy("createdAt", "desc"), limit(n)));
  return s.docs.map(toTalk);
}
