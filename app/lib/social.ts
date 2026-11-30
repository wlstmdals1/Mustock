"use client";

// 예전 피드 글의 꼴(관리자 화면이 남은 글을 읽는다, community.ts)과 사진 줄이기(관람 일지 사진이 쓴다).
// 피드 화면은 뺐다(11월 30일)

// 보유 주식 카드: 올린 순간의 수량·평균 투자가 (수익률은 볼 때의 실시간 가치로 계산)
export interface HoldingCard {
  listingId: string;
  qty: number;
  avg: number;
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
