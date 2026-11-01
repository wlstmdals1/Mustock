"use client";

// 계정 삭제 때 회원이 남긴 데이터를 지운다 (Firebase 로그인 계정은 auth-context 의 deleteAccount 가 마지막에 지운다).
// 지우는 것: 계좌·랭킹·회원 정보, 내 피드 글(달린 댓글 포함)·토론 글·고객센터 문의·공모주 청약 수량
// 남는 것: 거래 기록·예측 선택(이름 없이 작품·수량만, 시세·비율 계산에 쓴다), 다른 사람 글에 단 댓글·좋아요 기록
// shortcut: 남의 글에 단 댓글은 컬렉션 그룹 색인이 있어야 찾을 수 있어 남긴다, 색인을 만들면 collectionGroup("replies") 로 같이 지운다

import { collection, deleteDoc, doc, getDocs, query, where } from "firebase/firestore";
import { deleteFeedPost } from "./community";
import { firestore, PORTFOLIOS, USERS } from "./firebase";

export async function deleteMyData(uid: string): Promise<void> {
  const db = firestore();
  const mine = (c: string) => getDocs(query(collection(db, c), where("uid", "==", uid)));
  const [posts, talks, tickets, ipos] = await Promise.all([mine("posts"), mine("talks"), mine("support"), mine("ipo")]);
  for (const p of posts.docs) await deleteFeedPost(p.id);
  await Promise.all([...talks.docs, ...tickets.docs, ...ipos.docs].map((d) => deleteDoc(d.ref)));
  // 계좌는 마지막에: 화면이 아직 열려 있어 그 사이에 계좌를 다시 저장하는 일을 줄인다
  await Promise.all([deleteDoc(doc(db, "rankings", uid)), deleteDoc(doc(db, USERS, uid))]);
  await deleteDoc(doc(db, PORTFOLIOS, uid));
}
