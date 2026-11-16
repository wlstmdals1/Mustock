// 이 브라우저에서 로그인한 사람: <html data-member>. 소개에서 '시작하기'·'먼저 둘러보기'를 고른 적 있는 사람: <html data-intro-seen>.
// 첫 페인트 전에 붙여서(layout 의 <head> 스크립트) 홈의 화면 전체 소개(.home-intro)와 메인(.home-main) 중 하나만 처음부터 보인다
// — 로그인 확인(Firebase)을 기다리면 소개가 잠깐 보였다 사라진다.
// "use client" 파일 밖에 둔다: 서버(layout)에서 읽는 글자가 클라이언트 참조로 바뀌지 않게
export const MEMBER_KEY = "mustock.member";
export const INTRO_KEY = "mustock.intro";
// 소개에서 고르고 메인으로 올 때(로그인을 거쳐 와도) 막이 열리는 장면을 한 번 보여 준다 (HomeStage)
export const CURTAIN_FLAG = "mustock.curtain";
export const CURTAIN_EVENT = "mustock:curtain";
// 증권 소개를 본 것으로: 다음부터 /stock 은 바로 메인. curtain 이면 메인으로 갈 때 막이 열리는 장면을 한 번 (HomeIntro·뮤즈닷컴 첫 화면)
export function markIntroSeen(curtain: boolean): void {
  try {
    localStorage.setItem(INTRO_KEY, "1");
    if (curtain) sessionStorage.setItem(CURTAIN_FLAG, "1");
  } catch {}
  document.documentElement.setAttribute("data-intro-seen", "");
}
export const memberHintScript = `try{var d=document.documentElement;localStorage.getItem("${MEMBER_KEY}")&&d.setAttribute("data-member","");localStorage.getItem("${INTRO_KEY}")&&d.setAttribute("data-intro-seen","")}catch(e){}`;
