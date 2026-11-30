// 뮤즈다이어리 첫 화면 그림일기(public/diary/doodle.webp)를 다시 굽는다.
// 그림 원본은 같은 폴더의 index.html (Rough.js 손그림 + 개구 글꼴 + 크레용 SVG 필터). 문구·날짜는 거기서 고친다.
// 쓰는 법 (프로젝트 폴더에서):
//   1) 헤드리스 Chrome 을 9344 포트로 띄운다
//      Windows: "C:\Program Files\Google\Chrome\Application\chrome.exe" --headless=new --remote-debugging-port=9344 --user-data-dir=%TEMP%\doodle-chrome about:blank
//   2) node assets/diary-doodle/bake.mjs
//   3) 띄운 Chrome 을 끈다
// index.html 은 Rough.js·개구 글꼴을 인터넷(CDN·Google Fonts)에서 받는다. 사이트는 구운 그림만 쓴다.
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join } from "node:path";
import sharp from "sharp";

const here = dirname(fileURLToPath(import.meta.url));
const url = pathToFileURL(join(here, "index.html")).href;
const out = join(here, "../../public/diary/doodle.webp");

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

await send("Emulation.setDeviceMetricsOverride", { width: 700, height: 900, deviceScaleFactor: 2, mobile: false });
await send("Emulation.setDefaultBackgroundColorOverride", { color: { r: 0, g: 0, b: 0, a: 0 } }); // 투명 바탕
await send("Page.navigate", { url });
await wait(6000);
// 그림만 남기고(body.only), 글꼴이 다 받아진 뒤에 찍는다
await ev(`document.body.classList.add("only"); document.fonts.ready.then(() => true)`);
await wait(800);
if (!(await ev(`document.fonts.check('700 20px Gaegu')`))) throw new Error("개구 글꼴을 받지 못했어요 (인터넷 연결 확인)");
// 종이가 살짝 기울어 테이프가 바깥으로 나와서 둘레를 넉넉히
const box = await ev(`(() => { const b = document.getElementById("art").getBoundingClientRect(); return { x: b.x - 14, y: b.y - 14, width: b.width + 28, height: b.height + 28 }; })()`);
const png = Buffer.from((await send("Page.captureScreenshot", { format: "png", clip: { ...box, scale: 1 } })).result.data, "base64");
ws.close();

const info = await sharp(png).resize({ width: 960 }).webp({ quality: 80, alphaQuality: 90, effort: 6 }).toFile(out);
console.log(`구웠어요: ${out} (${info.width}×${info.height}, ${Math.round(info.size / 1024)}KB)`);
