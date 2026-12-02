import type { ReactNode } from "react";
import { Crown, Drama, Flower2, Music } from "lucide-react";
import type { StickerKind } from "@/app/lib/notebook";
import { HeartSticker, StarSticker } from "./doodles";

// 다이어리 스티커 그림 (종류 목록은 app/lib/notebook.ts STICKER_KINDS). 하얀 칼선(globals.css .nb-sticker)을 둘러 진짜 스티커처럼.
// 꾸밈이라 그림 자체는 화면 읽기에서 빼고, 붙인 스티커 버튼에 이름(STICKER_NAME)을 붙인다
export const STICKER_NAME: Record<StickerKind, string> = {
  star: "별",
  heart: "하트",
  bravo: "브라보",
  encore: "앙코르",
  best: "인생작",
  again: "또 볼래",
  mask: "가면",
  note: "음표",
  crown: "왕관",
  flower: "꽃",
};

const word = (text: string, bg: string, rotate = "") => (
  <span className={`block whitespace-nowrap rounded-md px-2 py-1 text-[13px] font-extrabold leading-none text-[#17130d] ${rotate}`} style={{ backgroundColor: bg }}>
    {text}
  </span>
);
const round = (icon: ReactNode, bg: string) => (
  <span className="flex h-9 w-9 items-center justify-center rounded-full text-[#17130d]" style={{ backgroundColor: bg }}>
    {icon}
  </span>
);

const ART: Record<StickerKind, ReactNode> = {
  star: <StarSticker className="h-9 w-9" />,
  heart: <HeartSticker className="h-9 w-9" />,
  bravo: word("BRAVO!", "#e0b75a"),
  encore: word("앙코르", "#d4949a"),
  best: word("인생작", "#8fb39a"),
  again: word("또 볼래", "#e8a87c"),
  mask: round(<Drama className="h-5 w-5" strokeWidth={2.4} />, "#c9b79c"),
  note: round(<Music className="h-5 w-5" strokeWidth={2.4} />, "#b5b26a"),
  crown: round(<Crown className="h-5 w-5" strokeWidth={2.4} />, "#e0b75a"),
  flower: round(<Flower2 className="h-5 w-5" strokeWidth={2.4} />, "#d4949a"),
};

export function StickerArt({ kind }: { kind: StickerKind }) {
  return (
    <span aria-hidden className="nb-sticker block">
      {ART[kind]}
    </span>
  );
}
