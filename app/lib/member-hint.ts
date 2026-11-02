// 이 브라우저에서 로그인한 사람: <html data-member>. 첫 페인트 전에 붙여서(layout 의 <head> 스크립트) 회원에게는
// 홈 소개(.home-intro)를 처음부터 숨긴다 — 로그인 확인(Firebase)을 기다리면 소개가 잠깐 보였다 사라진다.
// "use client" 파일 밖에 둔다: 서버(layout)에서 읽는 글자가 클라이언트 참조로 바뀌지 않게
export const MEMBER_KEY = "mustock.member";
export const memberHintScript = `try{localStorage.getItem("${MEMBER_KEY}")&&document.documentElement.setAttribute("data-member","")}catch(e){}`;
