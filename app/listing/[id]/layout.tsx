import { ListingShell } from "./ListingShell";

// /listing/[id] 와 하위 정보 페이지가 머리글·메뉴·주문 창을 함께 쓴다
export default function ListingLayout({ children }: { children: React.ReactNode }) {
  return <ListingShell>{children}</ListingShell>;
}
