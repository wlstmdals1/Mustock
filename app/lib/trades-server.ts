// 서버 전용: 공개 거래 기록(trades)을 Firestore REST 로 읽는다.
// - activity: 최근 ACTIVE_TRADING.days 일 실거래가 활발한 작품 (상장 폐지 유예)
// - flows: 최근 FLOW_FADE_HOURS 시간 회원 체결 (사고판 수량만큼 가치가 움직인다, impact.ts)
// 1시간 동안 저장해 두고 다시 쓴다 (Firestore 는 읽은 문서 수만큼 센다 — 최근 7일치를 최대 3,000건 읽어서, 12월 2일 30분에서 늘렸다).
// 그 사이 체결은 화면이 실시간으로 받아 반영한다 (market.tsx). 규칙을 아직 게시하지 않았으면 403 → 빈 결과

import { ACTIVE_TRADING, type TradeActivity, type TradeFlow } from "./data";
import { FLOW_FADE_HOURS } from "./impact";

const PAGE_SIZE = 300;
const MAX_PAGES = 10; // 최근 기록 3,000건까지만 센다

interface TradeDoc {
  name: string;
  fields?: {
    listingId?: { stringValue?: string };
    uid?: { stringValue?: string };
    side?: { stringValue?: string };
    qty?: { integerValue?: string };
    createdAt?: { timestampValue?: string };
  };
}

export async function loadTrades(): Promise<{ activity: Map<string, TradeActivity>; flows: Map<string, TradeFlow[]> }> {
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  const activity = new Map<string, TradeActivity>();
  const flows = new Map<string, TradeFlow[]>();
  if (!projectId) return { activity, flows };
  const now = Date.now();
  const since = now - ACTIVE_TRADING.days * 86400000;
  const flowSince = now - FLOW_FADE_HOURS * 3600000;
  const counts = new Map<string, { trades: number; traders: Set<string> }>();
  let pageToken = "";
  try {
    // 최신순으로 받다가 기준 기간보다 오래된 기록이 나오면 멈춘다
    for (let page = 0; page < MAX_PAGES; page++) {
      const url =
        `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/trades` +
        `?pageSize=${PAGE_SIZE}&orderBy=createdAt%20desc` +
        ["listingId", "uid", "side", "qty", "createdAt"].map((f) => `&mask.fieldPaths=${f}`).join("") +
        (pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : "") +
        (apiKey ? `&key=${apiKey}` : "");
      const res = await fetch(url, { next: { revalidate: 3600 } });
      if (!res.ok) break;
      const json = (await res.json()) as { documents?: TradeDoc[]; nextPageToken?: string };
      let old = false;
      for (const d of json.documents ?? []) {
        const f = d.fields ?? {};
        const at = Date.parse(f.createdAt?.timestampValue ?? "");
        const id = f.listingId?.stringValue;
        const uid = f.uid?.stringValue;
        if (Number.isNaN(at) || at < since) {
          old = true;
          break;
        }
        if (!id || !uid) continue;
        const c = counts.get(id) ?? { trades: 0, traders: new Set<string>() };
        c.trades++;
        c.traders.add(uid);
        counts.set(id, c);
        const side = f.side?.stringValue;
        const qty = Number(f.qty?.integerValue);
        if (at >= flowSince && (side === "buy" || side === "sell") && qty > 0) {
          const list = flows.get(id) ?? [];
          list.push({ id: d.name.split("/").pop()!, uid, at, side, qty });
          flows.set(id, list);
        }
      }
      if (old || !json.nextPageToken) break;
      pageToken = json.nextPageToken;
    }
  } catch {
    // 못 읽으면 지금까지 센 만큼만
  }
  for (const [id, c] of counts) {
    if (c.trades >= ACTIVE_TRADING.trades && c.traders.size >= ACTIVE_TRADING.traders) {
      activity.set(id, { trades: c.trades, traders: c.traders.size });
    }
  }
  return { activity, flows };
}
