// ───────── 더 비바 타임즈 주간 메일 구독 (2026-12-08 사용자 결정: Cloudflare 자체 구독 장치) ─────────
// vt_build.py 가 이 조각을 site_worker.js 앞에 붙이고, /api/newsletter/* 요청을 newsletterRoute 로 보낸다.
// 저장소: Workers KV 바인딩 NL_SUBS (키 "s:<이메일>", 값·메타데이터 {e, j, t, src})
// 비밀: NL_ADMIN_TOKEN — 발송 도구(vt_newsletter.py)가 명단을 읽고 지울 때만 쓴다. 사용자가 Cloudflare 화면에서 직접 넣는다.
// 수신 거부하면 기록을 바로 지운다(개인정보처리방침: 해지 시 지체 없이 삭제).
const NL_SITE = "더 비바 타임즈";
// 2026-12-10: 신청 즉시 환영 메일(Resend). 틀(NL_WELCOME)은 vt_build.py 가 넣는다 — 자기 도메인 발송·환영 메일 승인이 모두 있을 때만, 아니면 null.
// 비밀 RESEND_API_KEY 는 사용자가 Cloudflare 화면에서 직접 넣는다. 없거나 실패하면 PC 의 1시간마다 작업이 대신 보낸다.
const NL_WELCOME = null;
const NL_CONTACT = "the.viva.times@gmail.com";
const NL_EMAIL_RE = /^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$/;

function nlPage(title, msg, extra = "", status = 200) {
  const body = `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>${title} · ${NL_SITE}</title></head><body style="margin:0;background:#f2f0eb;font-family:'Apple SD Gothic Neo','Malgun Gothic',sans-serif;color:#222">
<div style="max-width:520px;margin:40px auto;padding:28px 24px;background:#fff;border-top:3px double #111">
<p style="margin:0 0 6px;font-family:Georgia,serif;font-size:22px;font-weight:700;letter-spacing:1px">THE VIVA TIMES</p>
<h1 style="font-size:20px;margin:14px 0 12px">${title}</h1><p style="font-size:15.5px;line-height:1.75;margin:0 0 18px;word-break:keep-all">${msg}</p>${extra}
<p style="margin:22px 0 0;font-size:14px"><a href="/" style="color:#111">홈페이지로 가기 ›</a></p></div></body></html>`;
  return new Response(body, { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" } });
}

function nlJson(obj, status = 200) {
  return new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
}

function nlEsc(s) {
  return String(s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

async function nlSha(s) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].slice(0, 8).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function nlAdmin(request, env) {
  const h = request.headers.get("authorization") || "";
  return env.NL_ADMIN_TOKEN && h === "Bearer " + env.NL_ADMIN_TOKEN;
}

async function nlForm(request) {
  const ct = request.headers.get("content-type") || "";
  if (ct.includes("application/json")) return await request.json().catch(() => ({}));
  const f = await request.formData().catch(() => null);
  const o = {};
  if (f) for (const [k, v] of f.entries()) o[k] = String(v);
  return o;
}

function nlNextLabel(dow, hour) {
  const k = new Date(Date.now() + 9 * 3600 * 1000);                    // 한국 시각
  let add = (dow - k.getUTCDay() + 7) % 7;
  if (add === 0 && k.getUTCHours() >= hour) add = 7;
  const d = new Date(k.getTime() + add * 86400 * 1000);
  return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일`;
}

async function nlWelcome(env, rec, url) {
  if (!NL_WELCOME || !env.RESEND_API_KEY) return false;
  const un = `${url.origin}/api/newsletter/unsubscribe?e=${encodeURIComponent(rec.e)}&t=${encodeURIComponent(rec.t)}`;
  const nx = nlNextLabel(NL_WELCOME.dow, NL_WELCOME.hour);
  const fill = (s, u) => s.split("%%NEXT%%").join(nx).split("%%UNSUB%%").join(u);
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { "authorization": "Bearer " + env.RESEND_API_KEY, "content-type": "application/json" },
    body: JSON.stringify({ from: NL_WELCOME.from, to: [rec.e], subject: NL_WELCOME.subject,
      html: fill(NL_WELCOME.html, nlEsc(un)), text: fill(NL_WELCOME.text, un),
      headers: { "List-Unsubscribe": `<${un}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } }),
  });
  return r.ok;
}

async function newsletterRoute(request, env, url) {
  const p = url.pathname.replace(/\/+$/, "");
  const wantsJson = (request.headers.get("accept") || "").includes("application/json");
  if (!env.NL_SUBS) {
    return wantsJson || p.endsWith("/list") ? nlJson({ ok: false, msg: "구독 기능을 준비하고 있습니다." }, 503)
      : nlPage("준비 중입니다", "주간 메일 구독 기능을 준비하고 있습니다. 조금 뒤에 다시 와 주세요.", "", 503);
  }
  const KV = env.NL_SUBS;

  // 구독 신청: 홈페이지 /newsletter/ 의 양식
  if (p === "/api/newsletter/subscribe" && request.method === "POST") {
    const f = await nlForm(request);
    const done = (ok, msg, code = 200) => wantsJson ? nlJson({ ok, msg }, code)
      : Response.redirect(url.origin + "/newsletter/?" + (ok ? "ok=1" : "err=" + encodeURIComponent(msg)), 303);
    if (f.website) return done(true, "신청을 받았습니다.");                // 자동 등록 프로그램이 채우는 숨은 칸
    const email = String(f.email || "").trim().toLowerCase();
    if (!NL_EMAIL_RE.test(email) || email.length > 254) return done(false, "이메일 주소를 다시 확인해 주세요.", 400);
    if (!f.agree) return done(false, "개인정보 수집·이용에 동의해 주셔야 신청할 수 있습니다.", 400);
    const ip = request.headers.get("cf-connecting-ip") || "";
    const rk = "r:" + (await nlSha(ip)) + ":" + new Date().toISOString().slice(0, 13);  // IP 원문은 저장하지 않는다(해시, 1시간 뒤 사라짐)
    const n = parseInt((await KV.get(rk)) || "0", 10);
    if (n >= 5) return done(false, "잠시 뒤에 다시 시도해 주세요.", 429);
    await KV.put(rk, String(n + 1), { expirationTtl: 3600 });
    const key = "s:" + email;
    if (!(await KV.get(key))) {
      const rec = { e: email, j: new Date().toISOString(), t: crypto.randomUUID().replace(/-/g, ""), src: "site" };
      await KV.put(key, JSON.stringify(rec), { metadata: rec });
      try {
        if (await nlWelcome(env, rec, url)) {                            // 보냈으면 표시(PC 작업이 두 번 보내지 않게)
          rec.wl = new Date().toISOString();
          await KV.put(key, JSON.stringify(rec), { metadata: rec });
        }
      } catch (e) { /* 실패하면 PC 작업이 보낸다 */ }
    }
    return done(true, "구독 신청을 받았습니다. 이번 주 토요일 아침부터 보내 드립니다.");
  }

  // 수신 거부: 메일 아래 링크(GET → 확인 단추), 단추·메일 프로그램의 '한 번에 수신 거부'(POST)
  if (p === "/api/newsletter/unsubscribe") {
    const email = String(url.searchParams.get("e") || "").trim().toLowerCase();
    const tok = String(url.searchParams.get("t") || "");
    const raw = email ? await KV.get("s:" + email) : null;
    const rec = raw ? JSON.parse(raw) : null;
    if (!rec || rec.t !== tok) {
      return nlPage("이미 처리됐습니다", "이 주소는 구독 명단에 없습니다. 이미 수신 거부가 됐거나 링크 주소가 바뀐 경우입니다. 그래도 메일이 계속 오면 ${NL_CONTACT} 으로 알려 주세요.");
    }
    if (request.method === "POST") {
      await KV.delete("s:" + email);
      return nlPage("수신 거부됐습니다", `${nlEsc(email)} 주소로는 다음 호부터 주간 메일을 보내지 않습니다. 이 주소는 구독 명단에서 지웠습니다. 그동안 읽어 주셔서 고맙습니다.`);
    }
    const form = `<form method="post" action="/api/newsletter/unsubscribe?e=${encodeURIComponent(email)}&t=${encodeURIComponent(tok)}">
<button type="submit" style="padding:11px 22px;border:1px solid #111;background:#111;color:#fff;font-size:15px;font-weight:700;border-radius:4px;cursor:pointer">수신 거부하기</button></form>`;
    return nlPage("주간 메일 수신 거부", `${nlEsc(email)} 주소로 오는 더 비바 타임즈 주간 메일을 그만 받으시려면 아래 단추를 눌러 주세요.`, form);
  }

  // 발송 도구 전용: 명단 읽기·지우기 (비밀 열쇠 필요)
  if (p === "/api/newsletter/list" && request.method === "GET") {
    if (!nlAdmin(request, env)) return nlJson({ ok: false }, 403);
    const subs = [];
    let cursor;
    do {
      const r = await KV.list({ prefix: "s:", cursor });
      for (const k of r.keys) subs.push(k.metadata || { e: k.name.slice(2) });
      cursor = r.list_complete ? null : r.cursor;
    } while (cursor);
    return nlJson({ ok: true, subs });
  }
  if (p === "/api/newsletter/remove" && request.method === "POST") {
    if (!nlAdmin(request, env)) return nlJson({ ok: false }, 403);
    const f = await nlForm(request);
    const email = String(f.email || "").trim().toLowerCase();
    if (email) await KV.delete("s:" + email);
    return nlJson({ ok: true });
  }
  return nlJson({ ok: false, msg: "없는 주소" }, 404);
}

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
    if (url.hostname === "www.thevivatimes.com") {      // www → 본 주소(301)
      url.hostname = "thevivatimes.com";
      return Response.redirect(url.toString(), 301);
    }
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
    if (url.pathname.startsWith("/api/newsletter/")) return newsletterRoute(request, env, url);
    return env.ASSETS.fetch(request);
  },
};
