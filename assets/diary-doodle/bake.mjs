// 뮤즈다이어리 손그림을 사이트용 그림(public/diary/*.webp)으로 다시 굽는다.
// 원본은 같은 폴더의 HTML (Rough.js 손그림 + 개구 글꼴 + 크레용 SVG 필터). 그림·문구는 거기서 고친다.
//   index.html  → doodle.webp            첫 화면 그림일기 (로그인 전 소개)
//   extras.html → empty.webp             첫 기록 빈 화면 (내 일지)
//                 guide-<글>.webp        안내 글 목록의 작은 그림 6장
//                 cheer.webp             기념 도장 순간 (저장 직후 티켓 위)
//                 empty-month.webp       달력 빈 달
//   posters.html → poster-<분야>-<a|b>.webp 포스터·사진이 없는 작품의 포스터 칸 (분야마다 2장, 제목은 화면 글자로)
//   paths.html  → 달력의 작은 손그림 선(오늘 동그라미·스티커·밑줄): 브라우저로 열어 나온 JSON 을 app/diary/doodles.tsx 에 붙인다
// 쓰는 법 (프로젝트 폴더에서):
//   1) 헤드리스 Chrome 을 9344 포트로 띄운다
//      Windows: "C:\Program Files\Google\Chrome\Application\chrome.exe" --headless=new --remote-debugging-port=9344 --user-data-dir=%TEMP%\doodle-chrome about:blank
//   2) node assets/diary-doodle/bake.mjs            (몇 장만: node assets/diary-doodle/bake.mjs guide-year-recap.webp ...)
//      다시 구우면 손대지 않은 그림도 조금씩 달라지니, 바꾼 그림만 고른다
//   3) 띄운 Chrome 을 끈다
// HTML 은 Rough.js·개구 글꼴을 인터넷(CDN·Google Fonts)에서 받는다. 사이트는 구운 그림만 쓴다.
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join } from "node:path";
import sharp from "sharp";

const here = dirname(fileURLToPath(import.meta.url));
const pub = join(here, "../../public/diary");

// 굽는 목록: 원본 파일 · 그림 요소 · 둘레 여유(px) · 내보낼 폭(px, 화면에 보이는 크기의 2~3배)
const JOBS = [
  { page: "index.html", sel: "#art", pad: 14, width: 960, out: "doodle.webp" },
  { page: "extras.html", sel: "#s1", pad: 4, width: 480, out: "empty.webp" },
  { page: "extras.html", sel: "#g1", pad: 2, width: 192, out: "guide-theater-log.webp" },
  { page: "extras.html", sel: "#g2", pad: 2, width: 192, out: "guide-revolving-door.webp" },
  { page: "extras.html", sel: "#g3", pad: 2, width: 192, out: "guide-cast-combo.webp" },
  { page: "extras.html", sel: "#g4", pad: 2, width: 192, out: "guide-movie-log.webp" },
  { page: "extras.html", sel: "#g5", pad: 2, width: 192, out: "guide-import-records.webp" },
  { page: "extras.html", sel: "#g6", pad: 2, width: 192, out: "guide-year-recap.webp" },
  { page: "extras.html", sel: "#s3", pad: 4, width: 300, out: "cheer.webp" },
  { page: "extras.html", sel: "#s4", pad: 4, width: 440, out: "empty-month.webp" },
  ...["musical", "play", "movie"].flatMap((c) => ["a", "b"].map((v) => ({ page: "posters.html", sel: `#p-${c}-${v}`, pad: 0, width: 240, out: `poster-${c}-${v}.webp` }))),
];

const list = await (await fetch("http://127.0.0.1:9344/json/list")).json();
const ws = new WebSocket(list.find((t) => t.type === "page").webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r));
let id = 0;
const pending = new Map();
ws.addEventListener("message", (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) {
    pending.get(m.id)(m);
    pending.delete(m.id);
  }
});
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (e) => (await send("Runtime.evaluate", { expression: e, returnByValue: true, awaitPromise: true })).result.result?.value;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

await send("Emulation.setDeviceMetricsOverride", { width: 700, height: 1700, deviceScaleFactor: 1, mobile: false });
await send("Emulation.setDefaultBackgroundColorOverride", { color: { r: 0, g: 0, b: 0, a: 0 } }); // 투명 바탕

const only = process.argv.slice(2);
let opened = "";
for (const job of JOBS.filter((j) => !only.length || only.includes(j.out))) {
  if (opened !== job.page) {
    await send("Page.navigate", { url: pathToFileURL(join(here, job.page)).href });
    await wait(6000);
    // 그림만 남기고(body.only), 글꼴이 다 받아진 뒤에 찍는다
    await ev(`document.body.classList.add("only"); document.fonts.ready.then(() => true)`);
    await wait(800);
    if (!(await ev(`document.fonts.check('700 20px Gaegu', '공연')`))) throw new Error("개구 글꼴을 받지 못했어요 (인터넷 연결 확인)");
    opened = job.page;
  }
  const box = await ev(`(() => { const b = document.querySelector(${JSON.stringify(job.sel)}).getBoundingClientRect(); return { x: b.x - ${job.pad}, y: b.y - ${job.pad} + scrollY, width: b.width + ${job.pad * 2}, height: b.height + ${job.pad * 2} }; })()`);
  // 내보낼 폭보다 크게 그려 찍고(선명하게) 줄인다
  const scale = Math.max(1, Math.ceil(job.width / box.width));
  const png = Buffer.from((await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip: { ...box, scale } })).result.data, "base64");
  const info = await sharp(png).resize({ width: job.width }).webp({ quality: 80, alphaQuality: 90, effort: 6 }).toFile(join(pub, job.out));
  console.log(`구웠어요: ${job.out} (${info.width}×${info.height}, ${Math.round(info.size / 1024)}KB)`);
}
ws.close();
