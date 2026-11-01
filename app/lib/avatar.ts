// 프로필 사진: 가운데를 정사각형으로 잘라 256px JPEG 로 줄인다.
// Firestore 회원 문서(users/{uid}.photo)에 그대로 넣으므로 작게 (보통 20~40KB, 최대 150KB — firestore.rules 와 같은 값)
export const AVATAR_SIZE = 256;
export const AVATAR_MAX_CHARS = 150_000;

export async function squareAvatar(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("사진 파일만 올릴 수 있어요.");
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("사진을 읽지 못했어요. 다른 사진을 골라 주세요."));
      el.src = url;
    });
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const sx = (img.naturalWidth - side) / 2;
    const sy = (img.naturalHeight - side) / 2;
    const canvas = document.createElement("canvas");
    canvas.width = AVATAR_SIZE;
    canvas.height = AVATAR_SIZE;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("사진을 줄이지 못했어요. 다른 사진을 골라 주세요.");
    ctx.fillStyle = "#ffffff"; // 투명한 PNG 는 흰 바탕으로
    ctx.fillRect(0, 0, AVATAR_SIZE, AVATAR_SIZE);
    ctx.drawImage(img, sx, sy, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
    for (const quality of [0.85, 0.75, 0.6]) {
      const data = canvas.toDataURL("image/jpeg", quality);
      if (data.length <= AVATAR_MAX_CHARS) return data;
    }
    throw new Error("사진을 충분히 줄이지 못했어요. 다른 사진을 골라 주세요.");
  } finally {
    URL.revokeObjectURL(url);
  }
}
