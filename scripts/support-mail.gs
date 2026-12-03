// 고객센터 새 글 → 관리자 Gmail 알림 (Google Apps Script 웹 앱)
// 사이트 서버(app/api/support/notify)가 { subject, text } 를 보내면, 이 스크립트 주인(관리자)의 Gmail 이 자기 자신에게 메일을 보낸다.
//
// 설치 (관리자 Google 계정으로, 한 번만):
//   1. https://script.google.com → 새 프로젝트 → 이 파일 내용을 그대로 붙여 넣고 저장
//   2. 배포 → 새 배포 → 유형 '웹 앱' → 실행 계정 '나', 액세스 권한 '모든 사용자' → 배포 → Gmail 권한 허용
//   3. 나온 웹 앱 주소(https://script.google.com/macros/s/…/exec)를 Vercel 환경 변수 SUPPORT_MAIL_URL 에 넣고 다시 배포
//      (주소는 비밀처럼 다룬다. 받는 사람은 이 스크립트 주인으로 고정이라 주소가 새도 남에게는 못 보낸다)
// 스크립트를 고치면 배포 → 배포 관리 → 수정 → 새 버전으로 다시 배포해야 반영된다.

function doPost(e) {
  var data = JSON.parse(e.postData.contents);
  MailApp.sendEmail({
    to: Session.getEffectiveUser().getEmail(),
    subject: String(data.subject || "[뮤즈닷컴] 고객센터에 새 글이 올라왔어요").slice(0, 150),
    body: String(data.text || "").slice(0, 5000),
    name: "뮤즈닷컴 고객센터",
  });
  return ContentService.createTextOutput("ok");
}
