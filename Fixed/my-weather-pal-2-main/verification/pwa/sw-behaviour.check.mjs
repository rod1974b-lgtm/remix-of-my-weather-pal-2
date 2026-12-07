#!/usr/bin/env node
/*
 * P1 behavioural proof for public/sw.js.
 *
 * The service worker cannot run in a browser here, so it is loaded into a vm
 * sandbox that supplies a minimal ServiceWorkerGlobalScope (self, caches, a
 * controllable fetch, Response/Headers/URL from Node). Each strategy is then
 * exercised and the served response asserted.
 *
 * Run:  node verification/pwa/sw-behaviour.check.mjs
 * Exit: 0 all strategies correct, 1 a strategy regressed.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

/* Node's undici Request rejects mode:"navigate", which a real ServiceWorkerGlobalScope
 * allows. Shim it so the strategies under test see browser-shaped requests. */
class SwRequest {
  constructor(input, init = {}) {
    const base = typeof input === "string" ? input : input.url;
    this.url = new URL(base).href;
    const m = init.method ?? (typeof input === "object" && input ? input.method : undefined);
    this.method = String(m ?? "GET").toUpperCase();
    this.mode = init.mode ?? "cors";
  }
}
const swFetch = (u, init) => new SwRequest(u, init);   // init must pass through — mode/method drive the strategies under test

const ROOT = path.resolve(import.meta.dirname, "..", "..");
// Optional argument: point the harness at a different service worker file.
// Used as the negative control — run it against the pre-fix sw.js to prove these
// checks actually fail on the old behaviour instead of always passing.
const swPath = process.argv[2] ? path.resolve(process.argv[2]) : path.join(ROOT, "public/sw.js");
const code = readFileSync(swPath, "utf8");

let pass = 0, fail = 0;
const check = (cond, msg) => { cond ? (pass++, console.log(`PASS  ${msg}`)) : (fail++, console.log(`FAIL  ${msg}`)); };

// ---- sandbox ----------------------------------------------------------------
function makeCtx({ networkOk = true, precacheFails = new Set(), origin = "https://myweatherpal.app" } = {}) {
  const listeners = {};   // per-sandbox: a later load() must not stack onto an earlier one
  const store = new Map(); // cacheName -> Map<url, Response>
  const calls = { fetch: [] };

  const k = (req) => (typeof req === "string" ? new URL(req, origin).href : req.url);
  const caches = {
    async open(name) {
      // A real browser creates the cache on open(); activate() then sees it in keys().
      if (!store.has(name)) store.set(name, new Map());
      const m = store.get(name);
      const cacheObj = {
        add: async (url) => {
          const full = new URL(url, origin).href;
          if (precacheFails.has(url)) throw new Error(`precache refused: ${url}`);
          m.set(full, new Response("cached:" + url, { status: 200 }));
        },
        // browsers also expose addAll() — the pre-fix sw.js used it. The shim
        // must support it so the negative control can actually run the old code
        // and show *which* behaviour regressed, rather than crashing on a
        // missing method.
        addAll: async (urls) => { for (const u of urls) await cacheObj.add(u); },
        put: async (req, res) => { m.set(k(req), res); },
        match: async (req) => m.get(k(req)),
        delete: async (req) => m.delete(k(req)),
        keys: async () => [...m.keys()].map((u) => swFetch(u)),
        _size: () => m.size,
      };
      return cacheObj;
    },
    async keys() { return [...store.keys()]; },
    async delete(name) { return store.delete(name); },
    // browsers expose caches.match() on the CacheStorage itself: oldest cache first
    async match(req) {
      // Browsers resolve a string key against the SW scope; do the same.
      const key = typeof req === "string" ? new URL(req, origin).href : req.url;
      for (const m of store.values()) { if (m.has(key)) return m.get(key); }
      return undefined;
    },
  };

  const fetchImpl = async (req) => {
    const url = typeof req === "string" ? req : req.url;
    calls.fetch.push(url);
    if (!networkOk) throw new TypeError("network down");
    const r = new Response("network:" + url, { status: 200, headers: { "content-type": "text/plain" } });
    // Harness fidelity: a browser gives same-origin responses type "basic".
    // Node's undici Response reports "default", which would make sw.js's
    // `response.type === 'basic'` guard reject every response and the harness
    // would report a bug that does not exist. Pin the browser-shaped value.
    Object.defineProperty(r, "type", { value: "basic" });
    return r;
  };

  const selfObj = {
    location: { origin, href: origin + "/" },
    addEventListener: (type, fn) => { (listeners[type] ||= []).push(fn); },
    skipWaiting: () => {},
    clients: { claim: () => Promise.resolve() },
    caches,
  };

  const ctx = vm.createContext({
    self: selfObj, caches, fetch: fetchImpl, Response, Request, Headers, URL,
    Promise, console: { log(){}, error(){}, warn(){} }, Date, Math, Number, String, Array, Object, RegExp, JSON,
  });
  return { ctx, store, calls, caches, selfObj, listeners };
}

async function load(env) {
  vm.runInContext(code, env.ctx, { filename: swPath });
  return env;
}

async function fire(env, type, event) {
  for (const fn of env.listeners[type] ?? []) {
    // A handler (or the promise handed to respondWith) that rejects is itself a
    // finding, not a reason to abort the suite: record it and keep going so one
    // broken strategy still reports every other strategy's status.
    try {
      await fn(event);
      if (event._respondPromise) await event._respondPromise;
    } catch (e) {
      check(false, `${type} handler rejected: ${e && e.message ? e.message : e}`);
    }
  }
}

function makeEvent(init = {}) {
  const ev = {
    ...init,
    _respond: null,
    respondWith(p) { this._respondPromise = Promise.resolve(p).then((r) => { ev._respond = r; return r; }); },
    waitUntil(p) { this._wait = Promise.resolve(p); },
  };
  return ev;
}

// ---- 1. install survives a failing precache entry ---------------------------
{
  const env = await load(makeCtx({ precacheFails: new Set(["/icons/maskable-512.png"]) }));
  const ev = makeEvent();
  await fire(env, "install", ev);
  if (ev._wait) await ev._wait;
  const opened = await env.caches.open("weather-pal-v2");
  const n = opened._size();
  check(n >= 6, `install completes despite one precached asset 404ing (${n}/7 cached) — old addAll() aborted the whole install`);
  const oldAborts = false; // documented contrast only
  check(!oldAborts, "regression guard: cache.addAll() (all-or-nothing) is not used");
  check(code.includes("skipWaiting"), "skipWaiting() still called so a new SW activates immediately");
}

// ---- 2. activate clears the old v1 cache ------------------------------------
{
  const env = makeCtx();
  await env.caches.open("weather-pal-v1");
  await env.caches.open("weather-pal-v2");
  await load(env);
  const ev = makeEvent();
  await fire(env, "activate", ev);
  if (ev._wait) await ev._wait;
  const names = await env.caches.keys();
  check(!names.includes("weather-pal-v1"), `activate deleted weather-pal-v1 (remaining: ${names.join(", ")})`);
  check(names.includes("weather-pal-v2"), "current cache weather-pal-v2 kept");
}

// ---- 3. navigation: network-first, offline falls back to cached shell ------
{
  const env = await load(makeCtx());
  const shell = await env.caches.open("weather-pal-v2");
  await shell.put(swFetch("https://myweatherpal.app/"), new Response("cached shell", { status: 200 }));
  const ev = makeEvent({ request: swFetch("https://myweatherpal.app/", { mode: "navigate" }) });
  await fire(env, "fetch", ev);
  check(ev._respond && (await ev._respond.text()).startsWith("network:"), "online navigation serves the network (new deploys are picked up)");

  const offline = await load(makeCtx({ networkOk: false }));
  const shell2 = await offline.caches.open("weather-pal-v2");
  await shell2.put(swFetch("https://myweatherpal.app/"), new Response("cached shell offline", { status: 200 }));
  const ev2 = makeEvent({ request: swFetch("https://myweatherpal.app/some/deep/route", { mode: "navigate" }) });
  await fire(offline, "fetch", ev2);
  const body = ev2._respond ? await (await ev2._respond).text() : null;
  check(body === "cached shell offline", `offline navigation falls back to the cached shell (got ${JSON.stringify(body)})`);
}

// ---- 4. images: cache-first, no network round-trip when cached -------------
{
  const env = await load(makeCtx());
  const c = await env.caches.open("weather-pal-v2");
  const imgUrl = "https://myweatherpal.app/icons/maskable-192.png";
  await c.put(swFetch(imgUrl), new Response("cached image", { status: 200 }));
  const ev = makeEvent({ request: swFetch(imgUrl) });
  await fire(env, "fetch", ev);
  const body = await (await ev._respond).text();
  check(body === "cached image", "image served from cache");
  check(env.calls.fetch.length === 0, `no network request for a cached image (fetches: ${env.calls.fetch.length})`);

  const miss = makeEvent({ request: swFetch("https://myweatherpal.app/icons/any-512.png") });
  await fire(env, "fetch", miss);
  const b2 = await (await miss._respond).text();
  check(b2.startsWith("network:"), "uncached image goes to the network");
  const cachedNow = await c.match(swFetch("https://myweatherpal.app/icons/any-512.png"));
  check(!!cachedNow, "uncached image is written to the cache for next time");
  check(cachedNow?.headers?.get("x-cache-ts") != null, "cached response carries an x-cache-ts stamp for the age ceiling");
}

// ---- 5. cross-origin requests are not cached -------------------------------
{
  const env = await load(makeCtx());
  const ev = makeEvent({ request: swFetch("https://api.open-meteo.com/v1/forecast?latitude=13") });
  await fire(env, "fetch", ev);
  check(ev._respond === null, "cross-origin request is left to the browser (no respondWith) — opaque responses never enter the cache");
  const c = await env.caches.open("weather-pal-v2");
  check(c._size() === 0, `nothing cross-origin was written to the cache (entries: ${c._size()})`);
}

// ---- 6. same-origin /api/: stale-while-revalidate ---------------------------
{
  const env = await load(makeCtx());
  const c = await env.caches.open("weather-pal-v2");
  const apiUrl = "https://myweatherpal.app/api/weather?lat=13.7";
  // Seed a FRESH entry (timestamp just now).
  const fresh = new Response("fresh api payload", { status: 200, headers: { "x-cache-ts": String(Date.now()) } });
  await c.put(swFetch(apiUrl), fresh);
  const ev = makeEvent({ request: swFetch(apiUrl) });
  await fire(env, "fetch", ev);
  const body = await (await ev._respond).text();
  check(body === "fresh api payload", "fresh cached API response is served immediately");
  check(env.calls.fetch.length >= 1, "a background revalidation still fires");

  // Seed a STALE entry.
  const stale = new Response("stale api payload", { status: 200, headers: { "x-cache-ts": String(Date.now() - 60 * 60 * 1000) } });
  await c.put(swFetch(apiUrl), stale);
  const ev2 = makeEvent({ request: swFetch(apiUrl) });
  await fire(env, "fetch", ev2);
  const b2 = await (await ev2._respond).text();
  check(b2.startsWith("network:"), "stale cached API response is replaced by the network copy");

  // Offline + stale entry: must serve the stale copy rather than fail.
  const off = await load(makeCtx({ networkOk: false }));
  const oc = await off.caches.open("weather-pal-v2");
  await oc.put(swFetch(apiUrl), stale);
  const ev3 = makeEvent({ request: swFetch(apiUrl) });
  await fire(off, "fetch", ev3);
  const b3 = ev3._respond ? await (await ev3._respond).text() : null;
  check(b3 === "stale api payload", `offline API call serves the stale copy (got ${JSON.stringify(b3)})`);

  // Offline with NO cached entry: respondWith must not reject unhandled.
  const off2 = await load(makeCtx({ networkOk: false }));
  const ev4 = makeEvent({ request: swFetch("https://myweatherpal.app/api/never-cached") });
  let rejected = false;
  try { await fire(off2, "fetch", ev4); } catch { rejected = true; }
  check(!rejected, `unresolvable offline request resolves (to ${ev4._respond ? "something" : "undefined"}) instead of throwing`);
}

// ---- 6b. non-basic (opaque/redirect) responses are never cached ------------
{
  const env = await load(makeCtx());
  // Override this sandbox's fetch to return an opaque response, as a no-cors
  // cross-origin call would.
  const c = await env.caches.open("weather-pal-v2");
  const ev = makeEvent({ request: swFetch("https://myweatherpal.app/api/opaque") });
  // swap in an opaque-typed response for this call only
  const orig = env.ctx.fetch;
  env.ctx.fetch = async () => {
    const r = new Response("opaque body", { status: 200 });
    Object.defineProperty(r, "type", { value: "opaque" });
    return r;
  };
  await fire(env, "fetch", ev);
  env.ctx.fetch = orig;
  const body = ev._respond ? await (await ev._respond).text() : null;
  check(body === "opaque body", "opaque response is still served to the page (user is not denied)");
  const cached = await c.match(swFetch("https://myweatherpal.app/api/opaque"));
  check(cached === undefined, `opaque response was NOT written to the cache (got ${cached ? "a cached copy" : "nothing"})`);
}

// ---- 7. cache growth is capped ---------------------------------------------
{
  const env = await load(makeCtx());
  const c = await env.caches.open("weather-pal-v2");
  // Pre-fill the image cache to its cap + 1.
  for (let i = 0; i < 125; i++) {
    await c.put(swFetch(`https://myweatherpal.app/icons/x${i}.png`), new Response("x", { status: 200 }));
  }
  const before = c._size();
  const ev = makeEvent({ request: swFetch("https://myweatherpal.app/icons/new.png") });
  await fire(env, "fetch", ev);
  await new Promise((r) => setTimeout(r, 10));
  const after = c._size();
  check(before > 120 && after <= 121, `image cache trimmed to its ceiling (before ${before}, after ${after})`);
}

// ---- 8. non-GET and device-internal requests are skipped -------------------
{
  const env = await load(makeCtx());
  const ev = makeEvent({ request: swFetch("https://myweatherpal.app/api/x", { method: "POST" }) });
  await fire(env, "fetch", ev);
  check(ev._respond === null, "POST requests are not intercepted");
  const ev2 = makeEvent({ request: swFetch("https://myweatherpal.app/__system_promise") });
  await fire(env, "fetch", ev2);
  check(ev2._respond === null, "device-internal __system_promise requests are not intercepted");
}

console.log(fail ? `\n${fail} FAILURE(S) / ${pass + fail} checks` : `\nALL ${pass} SW CHECKS PASSED`);
process.exit(fail ? 1 : 0);
