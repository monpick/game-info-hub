/**
 * 파밍노트 API 중계 서버 — Cloudflare Worker (단일 파일)
 *
 * 역할
 *  - 로스트아크 Open API 호출: GET /api/lostark/market
 *  - Nexon Open API 캐릭터 조회: GET /api/maple/character?name=...
 *  - 메이플랜드 제보 시세 공유: GET /mapl-prices, POST /mapl-price (Cloudflare KV)
 *
 * 원칙
 *  - API 키는 오직 이 서버의 환경변수(secret)에서만 읽습니다. 브라우저·저장소에 넣지 않습니다.
 *  - CORS 허용 origin은 기본 https://monpick.github.io 하나입니다.
 *  - 인증(회원가입)은 없습니다. 대신 길이·숫자 검증, IP당 분당 제한, 동일 IP·아이템 쿨다운으로
 *    최소한의 악용을 막습니다. 제보는 검증되지 않으며 운영자가 수동으로 숨김 처리합니다.
 *
 * 배포
 *   wrangler secret put LOSTARK_API_KEY
 *   wrangler secret put NEXON_API_KEY
 *   wrangler kv namespace create MAPL_KV   → 나온 id를 wrangler.toml에 넣고 주석 해제
 *   wrangler deploy
 *
 * 환경변수
 *   LOSTARK_API_KEY       (필수, 로스트아크 개발자센터 JWT)
 *   NEXON_API_KEY         (선택, Nexon Open API 키 — 캐릭터 조회에 사용)
 *   MAPL_KV               (KV 바인딩, 제보 시세 공유에 사용)
 *   ALLOWED_ORIGIN        (선택, 기본 https://monpick.github.io)
 *   LOSTARK_CATEGORY_CODES(선택, 기본 50000,40000,90000)
 *   LOSTARK_MAX_PAGES     (선택, 카테고리당 최대 페이지, 기본 2)
 */

const DEFAULT_ORIGIN = "https://monpick.github.io";
const LOSTARK_BASE = "https://developer-lostark.game.onstove.com";
const NEXON_BASE = "https://open.api.nexon.com";
const MAX_PRICE = 999999999999;
const MAX_BODY_BYTES = 2048;
const RATE_LIMIT_PER_MINUTE = 5;
const ITEM_COOLDOWN_SECONDS = 20;

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";
    const allowed = env.ALLOWED_ORIGIN || DEFAULT_ORIGIN;

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(origin, allowed) });
    }
    if (origin && origin !== allowed) {
      return json({ ok: false, error: "origin_not_allowed" }, 403, origin, allowed);
    }

    const path = url.pathname.replace(/\/+$/, "") || "/";
    try {
      if (request.method === "GET" && path === "/health") {
        return json({
          ok: true,
          service: "farmnote-proxy",
          lostarkKey: Boolean(env.LOSTARK_API_KEY),
          nexonKey: Boolean(env.NEXON_API_KEY),
          maplKv: Boolean(env.MAPL_KV)
        }, 200, origin, allowed);
      }
      if (request.method === "GET" && path === "/api/lostark/market") {
        return await handleLostarkMarket(url, env, ctx, origin, allowed);
      }
      if (request.method === "GET" && path === "/api/maple/character") {
        return await handleMapleCharacter(url, env, origin, allowed);
      }
      if (request.method === "GET" && path === "/mapl-prices") {
        return await handleMaplPrices(env, origin, allowed);
      }
      if (request.method === "POST" && path === "/mapl-price") {
        return await handleMaplReport(request, env, origin, allowed);
      }
      return json({ ok: false, error: "not_found" }, 404, origin, allowed);
    } catch (err) {
      return json({ ok: false, error: "server_error", message: String((err && err.message) || err) }, 500, origin, allowed);
    }
  }
};

/* ---------------- 공통 ---------------- */
function corsHeaders(origin, allowed) {
  const h = {
    "access-control-allow-methods": "GET,POST,OPTIONS",
    "access-control-allow-headers": "content-type,accept",
    "access-control-max-age": "86400",
    "vary": "Origin"
  };
  if (origin && origin === allowed) h["access-control-allow-origin"] = origin;
  return h;
}

function json(body, status, origin, allowed, extra) {
  const headers = Object.assign({
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store"
  }, corsHeaders(origin, allowed), extra || {});
  return new Response(JSON.stringify(body), { status: status || 200, headers });
}

function stripTags(value) {
  return String(value == null ? "" : value).replace(/<[^>]*>/g, "").trim();
}

function toInt(value) {
  const n = Number(String(value == null ? "" : value).replace(/[,\s]/g, ""));
  return Number.isFinite(n) ? Math.trunc(n) : null;
}

function kstTime(date) {
  const d = new Date(date.getTime() + 9 * 60 * 60 * 1000);
  const pad = (n) => String(n).padStart(2, "0");
  return pad(d.getUTCHours()) + ":" + pad(d.getUTCMinutes());
}

const LOSTARK_CATEGORIES = {
  20000: "전투 소비",
  30000: "장비",
  40000: "각인서",
  50000: "재련 재료",
  90000: "생활"
};

/* ---------------- 로스트아크 거래소 ---------------- */
async function handleLostarkMarket(url, env, ctx, origin, allowed) {
  if (!env.LOSTARK_API_KEY) {
    return json({ ok: false, error: "missing_key", message: "LOSTARK_API_KEY가 설정되지 않았습니다." }, 503, origin, allowed);
  }
  const cache = typeof caches !== "undefined" ? caches.default : null;
  const cacheKey = new Request("https://farmnote-cache.internal/lostark-market-v1?origin=" + encodeURIComponent(origin));
  if (cache) {
    try {
      const hit = await cache.match(cacheKey);
      if (hit) return hit;
    } catch (e) { /* 캐시 실패는 무시 */ }
  }

  const rawCodes = String(env.LOSTARK_CATEGORY_CODES || "50000,40000,90000").split(",");
  const codes = rawCodes.map((c) => c.trim()).filter((c) => /^\d{4,6}$/.test(c)).slice(0, 6);
  const maxPages = Math.max(1, Math.min(5, toInt(env.LOSTARK_MAX_PAGES) || 2));
  const byId = new Map();

  for (const code of codes) {
    for (let page = 1; page <= maxPages; page += 1) {
      const res = await fetch(LOSTARK_BASE + "/markets/items", {
        method: "POST",
        headers: {
          "accept": "application/json",
          "content-type": "application/json",
          "authorization": "bearer " + env.LOSTARK_API_KEY
        },
        body: JSON.stringify({
          Sort: "GRADE",
          CategoryCode: Number(code),
          PageNo: page,
          SortCondition: "DESC"
        })
      });
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          return json({ ok: false, error: "lostark_auth", message: "로스트아크 API 키가 거부되었습니다." }, 502, origin, allowed);
        }
        if (res.status === 429) break;
        return json({ ok: false, error: "lostark_http", message: "로스트아크 HTTP " + res.status }, 502, origin, allowed);
      }
      const data = await res.json();
      const list = Array.isArray(data.Items) ? data.Items : [];
      for (const it of list) {
        if (!it || !it.Id || !it.Name) continue;
        const price = toInt(it.CurrentMinPrice);
        if (price === null || price <= 0) continue;
        const prev = toInt(it.YDayAvgPrice);
        const id = "la-" + it.Id;
        byId.set(id, {
          id,
          name: stripTags(it.Name),
          grade: stripTags(it.Grade) || "일반",
          tier: it.ItemTier ? String(it.ItemTier) + "티어" : "4티어",
          category: LOSTARK_CATEGORIES[code] || "기타",
          price,
          prevPrice: prev && prev > 0 ? prev : price,
          volume: null, // 거래소 API는 거래량을 제공하지 않는다.
          bundle: toInt(it.BundleCount) || 1,
          updated: kstTime(new Date()),
          drops: []
        });
      }
      const total = toInt(data.TotalCount) || 0;
      const size = toInt(data.PageSize) || list.length || 10;
      if (list.length === 0 || page * size >= total) break;
    }
  }

  const items = Array.from(byId.values());
  if (!items.length) {
    return json({ ok: false, error: "lostark_empty", message: "거래소 응답에 유효한 아이템이 없습니다." }, 502, origin, allowed);
  }
  const payload = {
    ok: true,
    game: "lostark",
    source: "lostark-openapi",
    updated: new Date().toISOString(),
    unit: "gold",
    items
  };
  const response = json(payload, 200, origin, allowed, { "cache-control": "public, max-age=60" });
  if (cache && ctx && ctx.waitUntil) {
    try { ctx.waitUntil(cache.put(cacheKey, response.clone())); } catch (e) { /* ignore */ }
  }
  return response;
}

/* ---------------- Nexon Open API (캐릭터) ---------------- */
async function handleMapleCharacter(url, env, origin, allowed) {
  if (!env.NEXON_API_KEY) {
    return json({ ok: false, error: "missing_key", message: "NEXON_API_KEY가 설정되지 않았습니다." }, 503, origin, allowed);
  }
  const name = String(url.searchParams.get("name") || "").trim();
  if (!name || name.length > 20) {
    return json({ ok: false, error: "bad_name", message: "캐릭터 이름을 1~20자로 입력하세요." }, 400, origin, allowed);
  }
  const headers = { "x-nxopen-api-key": env.NEXON_API_KEY, "accept": "application/json" };
  const idRes = await fetch(NEXON_BASE + "/maplestory/v1/id?character_name=" + encodeURIComponent(name), { headers });
  if (!idRes.ok) {
    return json({ ok: false, error: "nexon_http", message: "Nexon HTTP " + idRes.status }, 502, origin, allowed);
  }
  const idJson = await idRes.json();
  if (!idJson.ocid) {
    return json({ ok: false, error: "not_found", message: "캐릭터를 찾지 못했습니다." }, 404, origin, allowed);
  }
  const basicRes = await fetch(NEXON_BASE + "/maplestory/v1/character/basic?ocid=" + encodeURIComponent(idJson.ocid), { headers });
  if (!basicRes.ok) {
    return json({ ok: false, error: "nexon_http", message: "Nexon HTTP " + basicRes.status }, 502, origin, allowed);
  }
  const basic = await basicRes.json();
  return json({
    ok: true,
    source: "nexon-openapi",
    character: {
      name: basic.character_name || name,
      world: basic.world_name || null,
      job: basic.character_class || null,
      level: basic.character_level || null,
      guild: basic.character_guild_name || null,
      image: basic.character_image || null
    }
  }, 200, origin, allowed);
}

/* ---------------- 메이플랜드 제보 시세 (KV) ---------------- */
async function handleMaplPrices(env, origin, allowed) {
  if (!env.MAPL_KV) {
    return json({
      ok: false,
      error: "missing_kv",
      message: "MAPL_KV 바인딩이 없습니다. 사이트는 localStorage 제보로 동작합니다."
    }, 503, origin, allowed);
  }
  const listed = await env.MAPL_KV.list({ prefix: "mapl:item:", limit: 500 });
  const entries = await Promise.all(listed.keys.map(async (k) => {
    const raw = await env.MAPL_KV.get(k.name, "json");
    return raw && raw.itemId ? [raw.itemId, raw] : null;
  }));
  const items = {};
  let updated = null;
  for (const pair of entries) {
    if (!pair) continue;
    const [id, v] = pair;
    const at = new Date(v.at || "");
    if (Number.isNaN(at.getTime())) continue;
    items[id] = {
      price: v.price,
      at: at.toISOString(),
      count: v.count || (v.reports ? v.reports.length : 1),
      reports: (Array.isArray(v.reports) ? v.reports : []).slice(0, 5).map((r) => ({
        price: r.price,
        at: r.at,
        server: r.server || "자료 없음",
        channel: r.channel || "",
        memo: r.memo || ""
      }))
    };
    if (!updated || at > new Date(updated)) updated = at.toISOString();
  }
  return json({ ok: true, updated, items }, 200, origin, allowed);
}

async function handleMaplReport(request, env, origin, allowed) {
  if (!env.MAPL_KV) {
    return json({
      ok: false,
      error: "missing_kv",
      message: "MAPL_KV 바인딩이 없어 공유 제보를 받을 수 없습니다."
    }, 503, origin, allowed);
  }
  const declared = toInt(request.headers.get("content-length"));
  if (declared !== null && declared > MAX_BODY_BYTES) {
    return json({ ok: false, error: "too_large", message: "요청 본문이 너무 큽니다." }, 413, origin, allowed);
  }
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) {
    return json({ ok: false, error: "too_large", message: "요청 본문이 너무 큽니다." }, 413, origin, allowed);
  }
  let body;
  try { body = JSON.parse(text || "{}"); }
  catch (e) { return json({ ok: false, error: "bad_json", message: "JSON 형식이 아닙니다." }, 400, origin, allowed); }

  const v = validateReport(body);
  if (!v.ok) {
    return json({ ok: false, error: "invalid", fields: v.errors, message: Object.values(v.errors)[0] }, 400, origin, allowed);
  }

  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const ipHash = await hashIp(ip);
  const minute = Math.floor(Date.now() / 60000);
  const rlKey = "rl:" + ipHash + ":" + minute;
  const used = toInt(await env.MAPL_KV.get(rlKey)) || 0;
  if (used >= RATE_LIMIT_PER_MINUTE) {
    return json({ ok: false, error: "rate_limited", message: "제보가 너무 많습니다. 잠시 후 다시 시도하세요." }, 429, origin, allowed, { "retry-after": "60" });
  }
  const cdKey = "cd:" + ipHash + ":" + v.value.itemId;
  if (await env.MAPL_KV.get(cdKey)) {
    return json({ ok: false, error: "cooldown", message: "같은 아이템은 잠시 후 다시 제보할 수 있습니다." }, 429, origin, allowed, { "retry-after": String(ITEM_COOLDOWN_SECONDS) });
  }

  const key = "mapl:item:" + v.value.itemId;
  const existing = (await env.MAPL_KV.get(key, "json")) || { itemId: v.value.itemId, count: 0, reports: [] };
  const at = new Date().toISOString();
  const report = {
    price: v.value.price,
    at,
    server: v.value.server,
    channel: v.value.channel,
    memo: v.value.memo
  };
  const previous = Array.isArray(existing.reports) ? existing.reports : [];
  const next = {
    itemId: v.value.itemId,
    price: report.price,
    at,
    count: (toInt(existing.count) || 0) + 1,
    reports: [report].concat(previous).slice(0, 5)
  };

  await Promise.all([
    env.MAPL_KV.put(key, JSON.stringify(next), { expirationTtl: 60 * 60 * 24 * 60 }),
    env.MAPL_KV.put(rlKey, String(used + 1), { expirationTtl: 120 }),
    env.MAPL_KV.put(cdKey, "1", { expirationTtl: ITEM_COOLDOWN_SECONDS })
  ]);

  return json({
    ok: true,
    item: {
      price: next.price,
      at: next.at,
      count: next.count,
      reports: next.reports
    }
  }, 200, origin, allowed);
}

function validateReport(input) {
  const errors = {};
  const itemId = String((input && input.itemId) || "").trim();
  if (!/^[a-z0-9-]{1,64}$/.test(itemId)) errors.itemId = "아이템 ID가 올바르지 않습니다.";

  const rawPrice = String(input && input.price != null ? input.price : "").replace(/[,\s]/g, "");
  let price = null;
  if (!/^\d+$/.test(rawPrice)) errors.price = "가격은 숫자만 입력해야 합니다.";
  else {
    price = Number(rawPrice);
    if (!Number.isSafeInteger(price) || price <= 0) errors.price = "가격은 0보다 큰 정수여야 합니다.";
    else if (price > MAX_PRICE) errors.price = "가격이 너무 큽니다.";
  }

  const server = String((input && input.server) || "").trim();
  if (!server) errors.server = "서버를 선택하세요.";
  else if (server.length > 20) errors.server = "서버 이름은 20자 이내여야 합니다.";

  const channel = String((input && input.channel) || "").trim();
  if (channel.length > 10) errors.channel = "채널은 10자 이내여야 합니다.";

  const memo = String((input && input.memo) || "").trim();
  if (memo.length > 80) errors.memo = "메모는 80자 이내여야 합니다.";

  if (/[\u0000-\u001f\u007f]/.test(server + channel + memo)) errors.memo = "제어 문자는 사용할 수 없습니다.";

  const ok = Object.keys(errors).length === 0;
  return { ok, errors, value: ok ? { itemId, price, server, channel, memo } : null };
}

async function hashIp(ip) {
  try {
    const data = new TextEncoder().encode("farmnote:" + ip);
    const digest = await crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(digest)).slice(0, 8).map((b) => b.toString(16).padStart(2, "0")).join("");
  } catch (e) {
    return "anon";
  }
}
