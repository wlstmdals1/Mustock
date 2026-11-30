"use client";

// 예전 피드 글·댓글, 작품 관객 토론 (Firestore). 피드·관객 토론 화면은 뺐다(11월 30일) — 남은 글을 관리자가 보고 지우고(PostsAdmin), 계정을 지울 때 함께 지우는 데만 쓴다.
//   posts/{id}                 피드 글   { uid, author, avatar?, text, image?, tags, card?, likeCount, replyCount, lastReply?, createdAt }
//   posts/{id}/replies/{id}    댓글      { uid, author, avatar?, text, createdAt }
//   talks/{id}                 토론 글   { uid, listingId, author, holding, stance, text, likeCount, createdAt }
//   posts|talks/{id}/likes/{uid}  좋아요  { createdAt }
// 내 글은 내가·모든 글은 관리자가 지운다 (firestore.rules).

import { collection, deleteDoc, doc, getDocs, limit, orderBy, query, writeBatch, type DocumentData, type QueryDocumentSnapshot } from "firebase/firestore";
import type { Post } from "./feed";
import { firestore } from "./firebase";
import type { FeedPost } from "./social";

const POSTS = "posts";
const REPLIES = "replies";
const TALKS = "talks";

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

// ── 피드 ──────────────────────────────────────────────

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

// ── 관객 토론 ─────────────────────────────────────────

export async function deleteTalk(id: string): Promise<void> {
  await deleteDoc(doc(firestore(), TALKS, id));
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
