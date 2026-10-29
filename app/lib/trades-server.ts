// 서버 전용: 공개 거래 기록(trades)을 Firestore REST 로 읽어 작품별 최근 실거래를 센다.
// 활발한 작품(ACTIVE_TRADING 기준)만 돌려준다. 10분 동안 저장해 두고 다시 쓴다.
// 규칙을 아직 게시하지 않았으면 403 → 빈 결과 (원래 상장 폐지 기준 그대로)

import { ACTIVE_TRADING, type TradeActivity } from "./data";

const PAGE_SIZE = 300;
const MAX_PAGES = 10; // 최근 기록 3,000건까지만 센다

interface TradeDoc {
  fields?: { listingId?: { stringValue?: string }; uid?: { stringValue?: string }; createdAt?: { timestampValue?: string } };
}

export async function loadTradeActivity(): Promise<Map<string, TradeActivity>> {
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  const out = new Map<string, TradeActivity>();
  if (!projectId) return out;
  const since = Date.now() - ACTIVE_TRADING.days * 86400000;
  const counts = new Map<string, { trades: number; traders: Set<string> }>();
  let pageToken = "";
  try {
    // 최신순으로 받다가 기준 기간보다 오래된 기록이 나오면 멈춘다
    for (let page = 0; page < MAX_PAGES; page++) {
      const url =
        `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/trades` +
        `?pageSize=${PAGE_SIZE}&orderBy=createdAt%20desc` +
        `&mask.fieldPaths=listingId&mask.fieldPaths=uid&mask.fieldPaths=createdAt` +
        (pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : "") +
        (apiKey ? `&key=${apiKey}` : "");
      const res = await fetch(url, { next: { revalidate: 600 } });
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
      }
      if (old || !json.nextPageToken) break;
      pageToken = json.nextPageToken;
    }
  } catch {
    // 못 읽으면 지금까지 센 만큼만
  }
  for (const [id, c] of counts) {
    if (c.trades >= ACTIVE_TRADING.trades && c.traders.size >= ACTIVE_TRADING.traders) {
      out.set(id, { trades: c.trades, traders: c.traders.size });
    }
  }
  return out;
}
