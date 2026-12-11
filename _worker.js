// ───────── 주간 메일 구독 Worker 조각 — 두 사이트 공용 한 벌 (2026-12-11, 클로드·헤르메스 공용) ─────────
// 사이트 생성기(wn_build.py · vt_build.py)가 reader_subs.worker_js() 로 아래 __자리표__ 를 채워 _worker.js 앞에 붙이고,
// /api/newsletter/* 요청을 newsletterRoute 로 보낸다. 이 파일을 고치면 두 사이트가 다음 생성 때 함께 바뀐다.
// 저장소: Workers KV 바인딩 NL_SUBS — 키 "<접두어><이메일>"(웰스넷 w:, 비바 s:), 값·메타데이터 {e, j, t, src, tp?, wl?}
//   tp = 독자가 고른 관심 분야 키 목록(없거나 비면 '모든 분야'). wl = 신청 즉시 환영 메일을 보낸 시각.
// 비밀: NL_ADMIN_TOKEN(발송 도구 전용), RESEND_API_KEY(환영 메일) — 사용자가 Cloudflare 화면에서 직접 넣는다.
// 수신 거부하면 기록을 바로 지운다(개인정보처리방침: 해지 시 지체 없이 삭제).
const NL_SITE = "비바 타임즈";
const NL_BRAND = "THE VIVA TIMES";
const NL_CONTACT = "news@thevivatimes.com";
const NL_P = "s:";
const NL_RK = "r:";
const NL_OKMSG = "구독 신청을 받았습니다. 이번 주 토요일 아침부터 보내 드립니다.";
// 관심 분야 [[키, 이름], …] — 사이트 생성기가 사이트 구조(섹션·글 종류)에서 자동으로 만든다.
const NL_TOPICS = [["health", "건강과 의학"], ["invest", "투자"], ["travel", "여행과 미식"], ["news", "시사와 공부"], ["life", "생활정보·비교순위"], ["people", "인물의 스토리"], ["otd", "그날, 지구에서는"], ["onthisday", "비바 타임즈 그날, 지구에서는"]];
// 신청 즉시 환영 메일(Resend) 틀 — 자기 도메인 발송·환영 메일 승인이 모두 있을 때만, 아니면 null.
const NL_WELCOME = {"from": "더 비바 타임즈 <news@thevivatimes.com>", "subject": "[더 비바 타임즈] 구독해 주셔서 고맙습니다 — 매주 토요일 오전 7시에 찾아갑니다", "html": "<!DOCTYPE html>\n<html lang=\"ko\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n<meta name=\"color-scheme\" content=\"light\"><meta name=\"supported-color-schemes\" content=\"light\"><title>[더 비바 타임즈] 구독해 주셔서 고맙습니다 — 매주 토요일 오전 7시에 찾아갑니다</title></head>\n<body style=\"margin:0;padding:0;background:#f2f0eb\">\n<div style=\"display:none;max-height:0;overflow:hidden;opacity:0\">주간 메일은 매주 토요일 오전 7시에 보내 드립니다. 첫 메일은 %%NEXT%% 토요일 아침에 도착합니다.</div>\n<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"background:#f2f0eb\"><tr><td align=\"center\" style=\"padding:16px 8px\">\n<table role=\"presentation\" width=\"600\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"width:100%;max-width:600px;background:#ffffff;border-collapse:collapse\">\n<tr><td style=\"padding:0;border-bottom:3px double #111111\"><a href=\"https://thevivatimes.com/?utm_source=newsletter&amp;utm_medium=email&amp;utm_campaign=welcome\" target=\"_blank\"><img src=\"https://thevivatimes.com/mail/home-top.jpg?v=20261211\" width=\"600\" alt=\"더 비바 타임즈 홈페이지(thevivatimes.com) 첫 화면\" style=\"display:block;width:100%;max-width:600px;height:auto;border:0\"></a></td></tr><tr><td style=\"padding:8px 24px 0;font-family:'Apple SD Gothic Neo','Malgun Gothic','맑은 고딕',sans-serif;font-size:12.5px;color:#888888;text-align:center\">더 비바 타임즈 홈페이지 첫 화면 · thevivatimes.com</td></tr>\n<tr><td style=\"padding:20px 24px 8px\">\n <p style=\"margin:0 0 14px;font-family:'Apple SD Gothic Neo','Malgun Gothic','맑은 고딕',sans-serif;font-size:15.5px;line-height:1.8;color:#222222;word-break:keep-all\">안녕하세요, 더 비바 타임즈입니다.</p>\n <p style=\"margin:0 0 14px;font-family:'Apple SD Gothic Neo','Malgun Gothic','맑은 고딕',sans-serif;font-size:15.5px;line-height:1.8;color:#222222;word-break:keep-all\">주간 메일을 구독해 주셔서 진심으로 고맙습니다. 읽어 주시는 한 분 한 분이 저희가 글을 쓰는 이유입니다.</p>\n\n <p style=\"margin:24px 0 10px;padding-top:8px;border-top:2px solid #111111;font-family:'Apple SD Gothic Neo','Malgun Gothic','맑은 고딕',sans-serif;font-size:14px;font-weight:700;color:#111111\">더 비바 타임즈가 지키려는 두 가지</p>\n <p style=\"margin:0 0 10px;font-family:'Apple SD Gothic Neo','Malgun Gothic','맑은 고딕',sans-serif;font-size:15px;line-height:1.75;color:#333333;word-break:keep-all\"><strong>실용</strong> — 읽고 나서 바로 쓸 수 있는 정보를 담습니다. 건강 검사 수치를 읽는 법, 제도를 신청하는 순서, 돈을 맡길 곳을 고를 때 따져 볼 기준처럼, 생활에서 판단하고 행동하는 데 필요한 내용을 구체적인 숫자와 사례로 정리합니다. 어려운 말은 풀어 쓰고, 처음 나오는 사람과 기관은 누구인지 함께 적습니다.</p>\n <p style=\"margin:0 0 10px;font-family:'Apple SD Gothic Neo','Malgun Gothic','맑은 고딕',sans-serif;font-size:15px;line-height:1.75;color:#333333;word-break:keep-all\"><strong>정도(正道)</strong> — 공동체가 바른 길로 가는 데 보탬이 되는 글을 쓰려고 합니다. 특정 정당이나 업체의 이익에 치우치지 않고, 정부·공공기관 통계와 학술 자료 같은 원자료로 사실을 확인한 뒤 글마다 출처를 밝힙니다. 공적인 자리에 있는 사람은 말과 행동이 같은지 기록으로 살핍니다. 상품 홍보 글이나 제휴 링크는 싣지 않으며, 틀린 내용이 확인되면 고치고 고친 날짜를 밝힙니다.</p>\n\n <p style=\"margin:24px 0 10px;padding-top:8px;border-top:2px solid #111111;font-family:'Apple SD Gothic Neo','Malgun Gothic','맑은 고딕',sans-serif;font-size:14px;font-weight:700;color:#111111\">주간 메일은 이렇게 받으십니다</p>\n <p style=\"margin:0 0 10px;font-family:'Apple SD Gothic Neo','Malgun Gothic','맑은 고딕',sans-serif;font-size:15px;line-height:1.75;color:#333333;word-break:keep-all\">· <strong>매주 토요일 오전 7시</strong>에 보내 드립니다. 첫 메일은 <strong>%%NEXT%% 토요일 아침</strong>에 도착합니다.</p>\n <p style=\"margin:0 0 10px;font-family:'Apple SD Gothic Neo','Malgun Gothic','맑은 고딕',sans-serif;font-size:15px;line-height:1.75;color:#333333;word-break:keep-all\">· 그 주에 홈페이지에 실린 글 가운데 건강과 의학, 투자, 여행과 미식, 시사와 공부, 생활정보·비교순위, 인물의 스토리, 그리고 역사 속 같은 날짜의 일을 돌아보는 「그날, 지구에서는」까지 일곱 분야에서 한 편씩 골라 사진과 짧은 요약을 담습니다.</p>\n <p style=\"margin:0 0 10px;font-family:'Apple SD Gothic Neo','Malgun Gothic','맑은 고딕',sans-serif;font-size:15px;line-height:1.75;color:#333333;word-break:keep-all\">· 끝에는 여러 편에 걸쳐 이어지는 연재의 최근 글도 함께 안내합니다.</p>\n <p style=\"margin:0 0 10px;font-family:'Apple SD Gothic Neo','Malgun Gothic','맑은 고딕',sans-serif;font-size:15px;line-height:1.75;color:#333333;word-break:keep-all\">· 고르신 관심 분야: <strong>%%TOPICS%%</strong>. 고른 분야의 글을 메일 맨 앞에 놓아 드리고, 다른 분야의 글도 뒤쪽에 그대로 담습니다. <a href=\"%%PREFS%%\" style=\"color:#111111;font-weight:700\">관심 분야 바꾸기 ›</a></p>\n <p style=\"margin:0 0 10px;font-family:'Apple SD Gothic Neo','Malgun Gothic','맑은 고딕',sans-serif;font-size:15px;line-height:1.75;color:#333333;word-break:keep-all\">· 메일이 받은편지함 대신 '프로모션'이나 스팸 편지함으로 갈 수 있습니다. 보내는 주소 news@thevivatimes.com 을 주소록에 넣어 두시면 받은편지함으로 잘 들어옵니다.</p>\n</td></tr>\n<tr><td style=\"padding:4px 24px 26px\"><table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"border-collapse:separate\"><tr><td style=\"border:1px solid #111111;border-radius:4px;background:#111111\"><a href=\"https://thevivatimes.com/?utm_source=newsletter&amp;utm_medium=email&amp;utm_campaign=welcome\" target=\"_blank\" style=\"display:inline-block;padding:9px 18px;font-family:'Apple SD Gothic Neo','Malgun Gothic','맑은 고딕',sans-serif;font-size:14px;font-weight:700;color:#ffffff;text-decoration:none\">토요일 전에 홈페이지 먼저 둘러보기 ›</a></td></tr></table></td></tr>\n<tr><td style=\"padding:16px 24px 22px;background:#f7f6f2;font-family:'Apple SD Gothic Neo','Malgun Gothic','맑은 고딕',sans-serif;font-size:12px;line-height:1.7;color:#777777;word-break:keep-all\">\n 이 메일은 더 비바 타임즈 주간 메일 구독 신청이 들어와 한 번 보내 드리는 안내입니다. 직접 신청하신 적이 없다면 <a href=\"%%UNSUB%%\" style=\"color:#555555\">수신 거부</a>를 눌러 주세요. 다시는 보내지 않습니다.<br>\n 문의: <a href=\"mailto:news@thevivatimes.com\" style=\"color:#555555\">news@thevivatimes.com</a> · 홈페이지: <a href=\"https://thevivatimes.com/?utm_source=newsletter&amp;utm_medium=email&amp;utm_campaign=welcome\" style=\"color:#555555\">thevivatimes.com</a>\n</td></tr>\n</table></td></tr></table></body></html>", "text": "안녕하세요, 더 비바 타임즈입니다.\n주간 메일을 구독해 주셔서 진심으로 고맙습니다.\n\n[실용] 읽고 나서 바로 쓸 수 있는 정보를 구체적인 숫자와 사례로 정리합니다.\n[정도] 공동체가 바른 길로 가는 데 보탬이 되는 글을 씁니다. 특정 정당이나 업체의 이익에 치우치지 않고, 원자료로 사실을 확인해 출처를 밝힙니다. 틀린 내용은 고치고 고친 날짜를 밝힙니다.\n\n주간 메일은 매주 토요일 오전 7시에 보내 드립니다. 첫 메일은 %%NEXT%% 토요일 아침에 도착합니다.\n일곱 분야(건강과 의학, 투자, 여행과 미식, 시사와 공부, 생활정보·비교순위, 인물의 스토리, 「그날, 지구에서는」)에서 한 편씩, 그리고 연재의 최근 글을 담습니다.\n보내는 주소 news@thevivatimes.com 을 주소록에 넣어 두시면 받은편지함으로 잘 들어옵니다.\n\n홈페이지: https://thevivatimes.com\n직접 신청하신 적이 없다면 수신 거부: %%UNSUB%%\n문의: news@thevivatimes.com\n고르신 관심 분야: %%TOPICS%% · 바꾸기: %%PREFS%%", "dow": 6, "hour": 7};
const NL_EMAIL_RE = /^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$/;

function nlPage(title, msg, extra = "", status = 200) {
  const body = `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>${title} · ${NL_SITE}</title></head><body style="margin:0;background:#f2f0eb;font-family:'Apple SD Gothic Neo','Malgun Gothic',sans-serif;color:#222">
<div style="max-width:520px;margin:40px auto;padding:28px 24px;background:#fff;border-top:3px double #111">
<p style="margin:0 0 6px;font-family:Georgia,serif;font-size:22px;font-weight:700;letter-spacing:1px">${NL_BRAND}</p>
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

// 같은 이름이 여러 번 오는 칸(관심 분야 체크박스 tp)은 목록으로 모은다.
async function nlForm(request) {
  const ct = request.headers.get("content-type") || "";
  if (ct.includes("application/json")) return await request.json().catch(() => ({}));
  const f = await request.formData().catch(() => null);
  const o = {};
  if (f) for (const [k, v] of f.entries()) {
    if (k === "tp") (o.tp = o.tp || []).push(String(v));
    else o[k] = String(v);
  }
  return o;
}

// 고른 관심 분야 중 사이트에 있는 키만, 사이트 순서대로. 모두 골랐으면 빈 목록(= 모든 분야)과 같다.
function nlTopics(v) {
  const want = new Set((Array.isArray(v) ? v : String(v || "").split(",")).map((x) => String(x).trim()));
  const tp = (NL_TOPICS || []).map((t) => t[0]).filter((k) => want.has(k));
  return tp.length === (NL_TOPICS || []).length ? [] : tp;
}

function nlTopicNames(tp) {
  const m = new Map((NL_TOPICS || []).map((t) => [t[0], t[1]]));
  return tp && tp.length ? tp.map((k) => m.get(k) || k).join(", ") : "모든 분야";
}

function nlLinks(url, rec) {
  const q = `e=${encodeURIComponent(rec.e)}&t=${encodeURIComponent(rec.t)}`;
  return { un: `${url.origin}/api/newsletter/unsubscribe?${q}`, pf: `${url.origin}/api/newsletter/prefs?${q}` };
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
  const { un, pf } = nlLinks(url, rec);
  const nx = nlNextLabel(NL_WELCOME.dow, NL_WELCOME.hour);
  const tn = nlTopicNames(rec.tp);
  const fill = (s, u, p, t) => s.split("%%NEXT%%").join(nx).split("%%UNSUB%%").join(u).split("%%PREFS%%").join(p).split("%%TOPICS%%").join(t);
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { "authorization": "Bearer " + env.RESEND_API_KEY, "content-type": "application/json" },
    body: JSON.stringify({ from: NL_WELCOME.from, to: [rec.e], subject: NL_WELCOME.subject,
      html: fill(NL_WELCOME.html, nlEsc(un), nlEsc(pf), nlEsc(tn)), text: fill(NL_WELCOME.text, un, pf, tn),
      headers: { "List-Unsubscribe": `<${un}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } }),
  });
  return r.ok;
}

async function nlGet(KV, email) {
  const raw = email ? await KV.get(NL_P + email) : null;
  return raw ? JSON.parse(raw) : null;
}

async function nlPut(KV, rec) {
  await KV.put(NL_P + rec.e, JSON.stringify(rec), { metadata: rec });
}

function nlPrefsForm(email, tok, tp) {
  const all = !tp || !tp.length;
  const boxes = (NL_TOPICS || []).map((t) => `<label style="display:block;padding:7px 0;border-bottom:1px solid #eee;font-size:15.5px">`
    + `<input type="checkbox" name="tp" value="${nlEsc(t[0])}"${all || tp.includes(t[0]) ? " checked" : ""} style="margin-right:8px">${nlEsc(t[1])}</label>`).join("");
  return `<form method="post" action="/api/newsletter/prefs?e=${encodeURIComponent(email)}&t=${encodeURIComponent(tok)}">${boxes}
<p style="font-size:13.5px;color:#666;line-height:1.6;margin:12px 0">고른 분야의 글을 메일 맨 앞에 놓아 드립니다. 고르지 않은 분야의 글도 뒤쪽에 그대로 담기므로 놓치는 글은 없습니다. 모두 고르거나 모두 비우면 '모든 분야'로 고르게 담습니다.</p>
<button type="submit" style="padding:11px 22px;border:1px solid #111;background:#111;color:#fff;font-size:15px;font-weight:700;border-radius:4px;cursor:pointer">저장하기</button></form>`;
}

async function newsletterRoute(request, env, url) {
  const p = url.pathname.replace(/\/+$/, "");
  const wantsJson = (request.headers.get("accept") || "").includes("application/json");
  if (!env.NL_SUBS) {
    return wantsJson || p.endsWith("/list") ? nlJson({ ok: false, msg: "구독 기능을 준비하고 있습니다." }, 503)
      : nlPage("준비 중입니다", "주간 메일 구독 기능을 준비하고 있습니다. 조금 뒤에 다시 와 주세요.", "", 503);
  }
  const KV = env.NL_SUBS;

  // 구독 신청: 홈페이지 /newsletter/ 의 양식(관심 분야 tp 는 선택)
  if (p === "/api/newsletter/subscribe" && request.method === "POST") {
    const f = await nlForm(request);
    const done = (ok, msg, code = 200) => wantsJson ? nlJson({ ok, msg }, code)
      : Response.redirect(url.origin + "/newsletter/?" + (ok ? "ok=1" : "err=" + encodeURIComponent(msg)), 303);
    if (f.website) return done(true, "신청을 받았습니다.");                // 자동 등록 프로그램이 채우는 숨은 칸
    const email = String(f.email || "").trim().toLowerCase();
    if (!NL_EMAIL_RE.test(email) || email.length > 254) return done(false, "이메일 주소를 다시 확인해 주세요.", 400);
    if (!f.agree) return done(false, "개인정보 수집·이용에 동의해 주셔야 신청할 수 있습니다.", 400);
    const ip = request.headers.get("cf-connecting-ip") || "";
    const rk = NL_RK + (await nlSha(ip)) + ":" + new Date().toISOString().slice(0, 13);  // IP 원문은 저장하지 않는다(해시, 1시간 뒤 사라짐)
    const n = parseInt((await KV.get(rk)) || "0", 10);
    if (n >= 5) return done(false, "잠시 뒤에 다시 시도해 주세요.", 429);
    await KV.put(rk, String(n + 1), { expirationTtl: 3600 });
    const tp = nlTopics(f.tp);
    const old = await nlGet(KV, email);
    if (!old) {
      const rec = { e: email, j: new Date().toISOString(), t: crypto.randomUUID().replace(/-/g, ""), src: "site" };
      if (tp.length) rec.tp = tp;
      await nlPut(KV, rec);
      try {
        if (await nlWelcome(env, rec, url)) {                            // 보냈으면 표시(PC 작업이 두 번 보내지 않게)
          rec.wl = new Date().toISOString();
          await nlPut(KV, rec);
        }
      } catch (e) { /* 실패하면 PC 작업이 보낸다 */ }
    } else if (f.tp !== undefined) {                                     // 이미 구독 중인 분이 다시 신청하면 관심 분야만 새로
      if (tp.length) old.tp = tp; else delete old.tp;
      await nlPut(KV, old);
      return done(true, `이미 구독 중이신 주소입니다. 관심 분야를 '${nlTopicNames(tp)}'(으)로 바꿨습니다.`);
    }
    return done(true, NL_OKMSG);
  }

  // 관심 분야 바꾸기: 메일 아래 링크(GET → 체크박스, POST → 저장). 로그인 없이 메일 속 열쇠(t)로 본인 확인.
  if (p === "/api/newsletter/prefs") {
    const email = String(url.searchParams.get("e") || "").trim().toLowerCase();
    const tok = String(url.searchParams.get("t") || "");
    const rec = await nlGet(KV, email);
    if (!rec || rec.t !== tok) {
      return nlPage("찾을 수 없습니다", `이 주소는 구독 명단에 없습니다. 이미 수신 거부가 됐거나 링크 주소가 바뀐 경우입니다. 다시 구독하시려면 <a href="/newsletter/">구독 페이지</a>를 이용해 주세요. 문의: ${NL_CONTACT}`);
    }
    if (request.method === "POST") {
      const f = await nlForm(request);
      const tp = nlTopics(f.tp || []);
      if (tp.length) rec.tp = tp; else delete rec.tp;
      await nlPut(KV, rec);
      return nlPage("저장했습니다", `${nlEsc(email)} 주소의 관심 분야를 <b>${nlEsc(nlTopicNames(tp))}</b>(으)로 저장했습니다. 다음 호부터 이 분야의 글을 메일 맨 앞에 놓아 드립니다.`,
        `<p style="font-size:14px"><a href="/api/newsletter/prefs?e=${encodeURIComponent(email)}&t=${encodeURIComponent(tok)}" style="color:#111">다시 바꾸기 ›</a></p>`);
    }
    return nlPage("관심 분야 바꾸기", `${nlEsc(email)} 주소로 받는 ${NL_SITE} 주간 메일에서 먼저 보고 싶은 분야를 골라 주세요. 지금: <b>${nlEsc(nlTopicNames(rec.tp))}</b>`, nlPrefsForm(email, tok, rec.tp));
  }

  // 수신 거부: 메일 아래 링크(GET → 확인 단추), 단추·메일 프로그램의 '한 번에 수신 거부'(POST)
  if (p === "/api/newsletter/unsubscribe") {
    const email = String(url.searchParams.get("e") || "").trim().toLowerCase();
    const tok = String(url.searchParams.get("t") || "");
    const rec = await nlGet(KV, email);
    if (!rec || rec.t !== tok) {
      return nlPage("이미 처리됐습니다", `이 주소는 구독 명단에 없습니다. 이미 수신 거부가 됐거나 링크 주소가 바뀐 경우입니다. 그래도 메일이 계속 오면 ${NL_CONTACT} 으로 알려 주세요.`);
    }
    if (request.method === "POST") {
      await KV.delete(NL_P + email);
      return nlPage("수신 거부됐습니다", `${nlEsc(email)} 주소로는 다음 호부터 주간 메일을 보내지 않습니다. 이 주소는 구독 명단에서 지웠습니다. 그동안 읽어 주셔서 고맙습니다.`);
    }
    const form = `<form method="post" action="/api/newsletter/unsubscribe?e=${encodeURIComponent(email)}&t=${encodeURIComponent(tok)}">
<button type="submit" style="padding:11px 22px;border:1px solid #111;background:#111;color:#fff;font-size:15px;font-weight:700;border-radius:4px;cursor:pointer">수신 거부하기</button></form>`;
    return nlPage("주간 메일 수신 거부", `${nlEsc(email)} 주소로 오는 ${NL_SITE} 주간 메일을 그만 받으시려면 아래 단추를 눌러 주세요.`, form);
  }

  // 발송 도구 전용: 명단 읽기·지우기·옮겨 넣기 (비밀 열쇠 필요)
  if (p === "/api/newsletter/list" && request.method === "GET") {
    if (!nlAdmin(request, env)) return nlJson({ ok: false }, 403);
    const subs = [];
    let cursor;
    do {
      const r = await KV.list({ prefix: NL_P, cursor });
      for (const k of r.keys) subs.push(k.metadata || { e: k.name.slice(NL_P.length) });
      cursor = r.list_complete ? null : r.cursor;
    } while (cursor);
    return nlJson({ ok: true, subs });
  }
  if (p === "/api/newsletter/remove" && request.method === "POST") {
    if (!nlAdmin(request, env)) return nlJson({ ok: false }, 403);
    const f = await nlForm(request);
    const email = String(f.email || "").trim().toLowerCase();
    if (email) await KV.delete(NL_P + email);
    return nlJson({ ok: true });
  }
  // 다른 곳(메일리·메일 신청)에서 받은 구독자를 이 명단으로 옮긴다 — 이미 있으면 그대로 둔다. 환영 메일은 보내지 않는다.
  if (p === "/api/newsletter/import" && request.method === "POST") {
    if (!nlAdmin(request, env)) return nlJson({ ok: false }, 403);
    const f = await nlForm(request);
    const email = String(f.email || "").trim().toLowerCase();
    if (!NL_EMAIL_RE.test(email)) return nlJson({ ok: false, msg: "bad email" }, 400);
    if (await nlGet(KV, email)) return nlJson({ ok: true, created: false });
    const rec = { e: email, j: String(f.j || new Date().toISOString()), t: crypto.randomUUID().replace(/-/g, ""), src: String(f.src || "import").slice(0, 40), wl: String(f.wl || "") || undefined };
    if (!rec.wl) delete rec.wl;
    await nlPut(KV, rec);
    return nlJson({ ok: true, created: true });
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
