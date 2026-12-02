"use client";

// 계정 삭제 때 회원이 남긴 데이터를 지운다 (Firebase 로그인 계정은 auth-context 의 deleteAccount 가 마지막에 지운다).
// 지우는 것: 계좌·회원 정보·관람 일지(기록·예매·사진·다이어리 꾸밈·내가 만든 다이어리)·응원 화환·고객센터 문의·공모주 청약 수량, 예전 피드 글(달린 댓글 포함)·토론 글·랭킹
// (계정 화면 DeleteAccount · 고객센터 자주 묻는 질문 · 개인정보처리방침의 설명과 맞춘다)
// 남는 것: 거래 기록·예측 선택(이름 없이 작품·수량만, 시세·비율 계산에 쓴다), 다른 사람 글에 단 댓글·좋아요 기록
// shortcut: 남의 글에 단 댓글은 컬렉션 그룹 색인이 있어야 찾을 수 있어 남긴다, 색인을 만들면 collectionGroup("replies") 로 같이 지운다

import { collection, deleteDoc, doc, getDocs, query, where, writeBatch } from "firebase/firestore";
import { deleteFeedPost } from "./community";
import { firestore, PORTFOLIOS, USERS } from "./firebase";

export async function deleteMyData(uid: string): Promise<void> {
  const db = firestore();
  const mine = (c: string) => getDocs(query(collection(db, c), where("uid", "==", uid)));
  const [posts, talks, tickets, ipos, wreaths, diary, photos, plans, notebooks, books] = await Promise.all([
    mine("posts"),
    mine("talks"),
    mine("support"),
    mine("ipo"),
    mine("wreaths"), // 이름·리본 문구가 남지 않게 (탈퇴 뒤에는 본인이 지울 수 없다)
    getDocs(collection(db, USERS, uid, "diary")), // 회원 정보 문서를 지워도 그 아래 일지는 따로 남아서 먼저 지운다
    getDocs(collection(db, USERS, uid, "diaryPhotos")).catch(() => null), // 일지에 올린 큰 사진 (규칙 게시 전이면 읽지 못한다)
    getDocs(collection(db, USERS, uid, "diaryPlans")).catch(() => null), // 예매한 공연
    getDocs(collection(db, USERS, uid, "diaryNotebooks")).catch(() => null), // 한 달 다이어리에 붙인 스티커
    getDocs(collection(db, USERS, uid, "diaryBooks")).catch(() => null), // 내가 만든 다이어리
  ]);
  for (const p of posts.docs) await deleteFeedPost(p.id);
  await Promise.all([...talks.docs, ...tickets.docs, ...ipos.docs, ...wreaths.docs].map((d) => deleteDoc(d.ref)));
  // 다이어리 '시작함' 표시(users/{uid}/diaryMeta/started)는 내용 없는 빈 문서라 남는다 — 규칙이 지우기를 막는다 (회원 수를 다시 올리지 못하게)
  // 일지는 수백 건일 수 있어 500건씩 한 번에 (Firestore 한 묶음 한도)
  const diaryDocs = [...diary.docs, ...(photos?.docs ?? []), ...(plans?.docs ?? []), ...(notebooks?.docs ?? []), ...(books?.docs ?? [])];
  for (let i = 0; i < diaryDocs.length; i += 500) {
    const batch = writeBatch(db);
    for (const d of diaryDocs.slice(i, i + 500)) batch.delete(d.ref);
    await batch.commit();
  }
  // 계좌는 마지막에: 화면이 아직 열려 있어 그 사이에 계좌를 다시 저장하는 일을 줄인다
  await Promise.all([deleteDoc(doc(db, "rankings", uid)), deleteDoc(doc(db, USERS, uid))]);
  await deleteDoc(doc(db, PORTFOLIOS, uid));
}
