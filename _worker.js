// wealthnet.co.kr Cloudflare Worker (2026-11-27). site_build.py 가 site/_worker.js 로 복사한다.
// /api/market 만 처리하고(홈의 증시 지수 띠가 몇 분마다 새 값을 받는 곳), 나머지 요청은 그대로 정적 파일로 보낸다.
// 자료: 네이버 증권(브라우저에서 직접 부를 수 없어 여기서 대신 받는다). 2분 동안 캐시해 원본에 부담을 주지 않는다.
const SOURCES = [
  ["코스피", "https://m.stock.naver.com/api/index/KOSPI/basic"],
  ["코스닥", "https://m.stock.naver.com/api/index/KOSDAQ/basic"],
  ["다우", "https://api.stock.naver.com/index/.DJI/basic"],
  ["S&P500", "https://api.stock.naver.com/index/.INX/basic"],
  ["나스닥", "https://api.stock.naver.com/index/.IXIC/basic"],
  ["닛케이225", "https://api.stock.naver.com/index/.N225/basic"],
  ["상하이종합", "https://api.stock.naver.com/index/.SSEC/basic"],
  ["항셍", "https://api.stock.naver.com/index/.HSI/basic"],
];
const TTL = 120;

async function one([n, u]) {
  try {
    const r = await fetch(u, { headers: { "User-Agent": "Mozilla/5.0 (wealthnet.co.kr market ticker)" }, cf: { cacheTtl: 60 } });
    if (!r.ok) return null;
    const d = await r.json();
    if (!d.closePrice) return null;
    return { n, v: d.closePrice, c: d.compareToPreviousClosePrice, r: d.fluctuationsRatio, k: (d.compareToPreviousPrice || {}).code || "3", s: d.marketStatus, t: d.localTradedAt };
  } catch (e) {
    return null;
  }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === "/api/market") {
      // 신선도는 자료 안의 at 시각으로 직접 판단한다(Cloudflare 영역의 캐시 시간 설정이 헤더를 바꿔도 2분마다 새로 받게).
      const key = new Request(url.origin + "/api/market-cache");
      const cache = caches.default;
      const out = (body, status = 200) => new Response(body, { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
      const hit = await cache.match(key);
      if (hit) {
        const body = await hit.text();
        try {
          if (Date.now() - Date.parse(JSON.parse(body).at) < TTL * 1000) return out(body);
        } catch (e) {}
      }
      const items = (await Promise.all(SOURCES.map(one))).filter(Boolean);
      if (!items.length) return out(JSON.stringify({ at: new Date().toISOString(), items }), 502);
      const body = JSON.stringify({ at: new Date().toISOString(), items });
      ctx.waitUntil(cache.put(key, new Response(body, { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=600" } })));
      return out(body);
    }
    return env.ASSETS.fetch(request);
  },
};
