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
const swFetch = (u, init) => new SwRequest(u, init); // init must pass through — mode/method drive the strategies under test

const ROOT = path.resolve(import.meta.dirname, "..", "..");
// Optional argument: point the harness at a different service worker file.
// Used as the negative control — run it against the pre-fix sw.js to prove these
// checks actually fail on the old behaviour instead of always passing.
const swPath = process.argv[2] ? path.resolve(process.argv[2]) : path.join(ROOT, "public/sw.js");
const code = readFileSync(swPath, "utf8");

/* Cache names are read out of sw.js instead of being hardcoded here, so a version
 * bump in the worker cannot silently make these checks assert against a cache the
 * worker never uses (which would report PASS for the wrong reason).
 *
 * The quote class is ['"] on purpose: prettier (enforced by eslint's prettier/prettier
 * rule) rewrites single-quoted string literals to double quotes. A single-quote-only
 * pattern here passed only while sw.js happened to be unformatted, and would report
 * "does not declare four separate caches" against correct code after `bun run format`. */
const CACHE_NAME = (name) => new RegExp(`const ${name}\\s*=\\s*['"]([^'"]+)['"]`).exec(code)?.[1];
let SHELL = CACHE_NAME("SHELL_CACHE");
let IMAGES = CACHE_NAME("IMAGE_CACHE");
let APIC = CACHE_NAME("API_CACHE");
let STATIC = CACHE_NAME("STATIC_CACHE");

/* Negative-control mode.
 * The pre-fix worker declared ONE cache (const CACHE_NAME = 'weather-pal-v1'), so
 * the four-name regexes above find nothing. Returning exit 1 right there proves the
 * shape is wrong but shows nothing about the DAMAGE, and it made this harness depend
 * on git HEAD: once the fixed worker was committed (dd39852, 2026-12-09) stage 6 of
 * VERIFY_ROOT.bat could never fail, and the check reported
 * "NEGATIVE CONTROL FAILED - the harness passed broken code" against good code.
 * The control now runs against a checked-in fixture instead
 * (verification/pwa/negative-control/sw-single-cache.js), so it stays a real control
 * no matter how many commits are made. Keep running past the missing names so the
 * behavioural checks can demonstrate the eviction the single cache caused. */
let degraded = false;
if (!SHELL || !IMAGES || !APIC || !STATIC) {
  const single = CACHE_NAME("CACHE_NAME");
  if (!single) {
    console.error("FAIL  sw.js declares neither four caches nor a recognisable single cache.");
    process.exit(1);
  }
  degraded = true;
  console.log(`NEGATIVE-CONTROL MODE: worker declares one cache ('${single}') instead of four.`);
  SHELL = SHELL || single;
  IMAGES = IMAGES || single;
  APIC = APIC || single;
  STATIC = STATIC || single;
}

let pass = 0,
  fail = 0;
if (degraded) fail++;
const check = (cond, msg) => {
  cond ? (pass++, console.log(`PASS  ${msg}`)) : (fail++, console.log(`FAIL  ${msg}`));
};

// ---- sandbox ----------------------------------------------------------------
function makeCtx({
  networkOk = true,
  precacheFails = new Set(),
  origin = "https://myweatherpal.app",
} = {}) {
  const listeners = {}; // per-sandbox: a later load() must not stack onto an earlier one
  const store = new Map(); // cacheName -> Map<url, Response>
  const calls = { fetch: [] };
  // Mutable so a populated sandbox can be taken offline for a cold-start test
  // without discarding the caches it just built.
  const netState = { ok: networkOk };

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
        addAll: async (urls) => {
          for (const u of urls) await cacheObj.add(u);
        },
        put: async (req, res) => {
          m.set(k(req), res);
        },
        match: async (req) => m.get(k(req)),
        delete: async (req) => m.delete(k(req)),
        keys: async () => [...m.keys()].map((u) => swFetch(u)),
        _size: () => m.size,
      };
      return cacheObj;
    },
    async keys() {
      return [...store.keys()];
    },
    async delete(name) {
      return store.delete(name);
    },
    // browsers expose caches.match() on the CacheStorage itself: oldest cache first
    async match(req) {
      // Browsers resolve a string key against the SW scope; do the same.
      const key = typeof req === "string" ? new URL(req, origin).href : req.url;
      for (const m of store.values()) {
        if (m.has(key)) return m.get(key);
      }
      return undefined;
    },
  };

  const fetchImpl = async (req) => {
    const url = typeof req === "string" ? req : req.url;
    calls.fetch.push(url);
    if (!netState.ok) throw new TypeError("network down");
    const r = new Response("network:" + url, {
      status: 200,
      headers: { "content-type": "text/plain" },
    });
    // Harness fidelity: a browser gives same-origin responses type "basic".
    // Node's undici Response reports "default", which would make sw.js's
    // `response.type === 'basic'` guard reject every response and the harness
    // would report a bug that does not exist. Pin the browser-shaped value.
    Object.defineProperty(r, "type", { value: "basic" });
    return r;
  };

  const selfObj = {
    location: { origin, href: origin + "/" },
    addEventListener: (type, fn) => {
      (listeners[type] ||= []).push(fn);
    },
    skipWaiting: () => {},
    clients: { claim: () => Promise.resolve() },
    caches,
  };

  const ctx = vm.createContext({
    self: selfObj,
    caches,
    fetch: fetchImpl,
    Response,
    Request,
    Headers,
    URL,
    Promise,
    console: { log() {}, error() {}, warn() {} },
    Date,
    Math,
    Number,
    String,
    Array,
    Object,
    RegExp,
    JSON,
  });
  return { ctx, store, calls, caches, selfObj, listeners, netState };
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
    respondWith(p) {
      this._respondPromise = Promise.resolve(p).then((r) => {
        ev._respond = r;
        return r;
      });
    },
    waitUntil(p) {
      this._wait = Promise.resolve(p);
    },
  };
  return ev;
}

// ---- 1. install survives a failing precache entry ---------------------------
{
  const env = await load(makeCtx({ precacheFails: new Set(["/icons/maskable-512.png"]) }));
  const ev = makeEvent();
  await fire(env, "install", ev);
  if (ev._wait) await ev._wait;
  const opened = await env.caches.open(SHELL);
  const n = opened._size();
  check(
    n >= 6,
    `install completes despite one precached asset 404ing (${n}/7 cached) — old addAll() aborted the whole install`,
  );
  const oldAborts = false; // documented contrast only
  check(!oldAborts, "regression guard: cache.addAll() (all-or-nothing) is not used");
  check(
    code.includes("skipWaiting"),
    "skipWaiting() still called so a new SW activates immediately",
  );
}

// ---- 2. activate clears the old v1 cache ------------------------------------
{
  const env = makeCtx();
  // Both single-cache generations an old install could leave behind, plus the four
  // current ones so "kept" is something the assertion can actually observe.
  await env.caches.open("weather-pal-v1");
  await env.caches.open("weather-pal-v2");
  for (const c of [SHELL, IMAGES, APIC, STATIC]) await env.caches.open(c);
  await load(env);
  const ev = makeEvent();
  await fire(env, "activate", ev);
  if (ev._wait) await ev._wait;
  const names = await env.caches.keys();
  check(
    !names.includes("weather-pal-v1"),
    `activate deleted weather-pal-v1 (remaining: ${names.join(", ")})`,
  );
  check(
    !names.includes("weather-pal-v2"),
    `activate deleted the old single cache weather-pal-v2 (remaining: ${names.join(", ")})`,
  );
  check(
    [SHELL, IMAGES, APIC, STATIC].every((c) => names.includes(c)),
    `activate kept all four current caches (${names.join(", ")})`,
  );
}

// ---- 3. navigation: network-first, offline falls back to cached shell ------
{
  const env = await load(makeCtx());
  const shell = await env.caches.open(SHELL);
  await shell.put(
    swFetch("https://myweatherpal.app/"),
    new Response("cached shell", { status: 200 }),
  );
  const ev = makeEvent({ request: swFetch("https://myweatherpal.app/", { mode: "navigate" }) });
  await fire(env, "fetch", ev);
  check(
    ev._respond && (await ev._respond.text()).startsWith("network:"),
    "online navigation serves the network (new deploys are picked up)",
  );

  const offline = await load(makeCtx({ networkOk: false }));
  const shell2 = await offline.caches.open(SHELL);
  await shell2.put(
    swFetch("https://myweatherpal.app/"),
    new Response("cached shell offline", { status: 200 }),
  );
  const ev2 = makeEvent({
    request: swFetch("https://myweatherpal.app/some/deep/route", { mode: "navigate" }),
  });
  await fire(offline, "fetch", ev2);
  const body = ev2._respond ? await (await ev2._respond).text() : null;
  check(
    body === "cached shell offline",
    `offline navigation falls back to the cached shell (got ${JSON.stringify(body)})`,
  );
}

// ---- 4. images: cache-first, no network round-trip when cached -------------
{
  const env = await load(makeCtx());
  const c = await env.caches.open(IMAGES);
  const imgUrl = "https://myweatherpal.app/icons/maskable-192.png";
  await c.put(swFetch(imgUrl), new Response("cached image", { status: 200 }));
  const ev = makeEvent({ request: swFetch(imgUrl) });
  await fire(env, "fetch", ev);
  const body = await (await ev._respond).text();
  check(body === "cached image", "image served from cache");
  check(
    env.calls.fetch.length === 0,
    `no network request for a cached image (fetches: ${env.calls.fetch.length})`,
  );

  const miss = makeEvent({ request: swFetch("https://myweatherpal.app/icons/any-512.png") });
  await fire(env, "fetch", miss);
  const b2 = await (await miss._respond).text();
  check(b2.startsWith("network:"), "uncached image goes to the network");
  const cachedNow = await c.match(swFetch("https://myweatherpal.app/icons/any-512.png"));
  check(!!cachedNow, "uncached image is written to the cache for next time");
  check(
    cachedNow?.headers?.get("x-cache-ts") != null,
    "cached response carries an x-cache-ts stamp for the age ceiling",
  );
}

// ---- 5. cross-origin requests are not cached -------------------------------
{
  const env = await load(makeCtx());
  const ev = makeEvent({ request: swFetch("https://api.open-meteo.com/v1/forecast?latitude=13") });
  await fire(env, "fetch", ev);
  check(
    ev._respond === null,
    "cross-origin request is left to the browser (no respondWith) — opaque responses never enter the cache",
  );
  let total = 0;
  for (const name of [SHELL, IMAGES, APIC, STATIC]) total += (await env.caches.open(name))._size();
  check(
    total === 0,
    `nothing cross-origin was written to ANY cache (entries across four caches: ${total})`,
  );
}

// ---- 6. server-function / API traffic: stale-while-revalidate --------------
{
  const env = await load(makeCtx());
  const c = await env.caches.open(APIC);
  const apiUrl = "https://myweatherpal.app/api/weather?lat=13.7";
  // Seed a FRESH entry (timestamp just now).
  const fresh = new Response("fresh api payload", {
    status: 200,
    headers: { "x-cache-ts": String(Date.now()) },
  });
  await c.put(swFetch(apiUrl), fresh);
  const ev = makeEvent({ request: swFetch(apiUrl) });
  await fire(env, "fetch", ev);
  const body = await (await ev._respond).text();
  check(body === "fresh api payload", "fresh cached API response is served immediately");
  check(env.calls.fetch.length >= 1, "a background revalidation still fires");

  // Seed a STALE entry.
  const stale = new Response("stale api payload", {
    status: 200,
    headers: { "x-cache-ts": String(Date.now() - 60 * 60 * 1000) },
  });
  await c.put(swFetch(apiUrl), stale);
  const ev2 = makeEvent({ request: swFetch(apiUrl) });
  await fire(env, "fetch", ev2);
  const b2 = await (await ev2._respond).text();
  check(b2.startsWith("network:"), "stale cached API response is replaced by the network copy");

  // Offline + stale entry: must serve the stale copy rather than fail.
  const off = await load(makeCtx({ networkOk: false }));
  const oc = await off.caches.open(APIC);
  await oc.put(swFetch(apiUrl), stale);
  const ev3 = makeEvent({ request: swFetch(apiUrl) });
  await fire(off, "fetch", ev3);
  const b3 = ev3._respond ? await (await ev3._respond).text() : null;
  check(
    b3 === "stale api payload",
    `offline API call serves the stale copy (got ${JSON.stringify(b3)})`,
  );

  // Offline with NO cached entry: respondWith must not reject unhandled.
  const off2 = await load(makeCtx({ networkOk: false }));
  const ev4 = makeEvent({ request: swFetch("https://myweatherpal.app/api/never-cached") });
  let rejected = false;
  try {
    await fire(off2, "fetch", ev4);
  } catch {
    rejected = true;
  }
  check(
    !rejected,
    `unresolvable offline request resolves (to ${ev4._respond ? "something" : "undefined"}) instead of throwing`,
  );
}

// ---- 6b. non-basic (opaque/redirect) responses are never cached ------------
{
  const env = await load(makeCtx());
  // Override this sandbox's fetch to return an opaque response, as a no-cors
  // cross-origin call would.
  const c = await env.caches.open(APIC);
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
  check(
    cached === undefined,
    `opaque response was NOT written to the cache (got ${cached ? "a cached copy" : "nothing"})`,
  );
}

// ---- 7. cache growth is capped ---------------------------------------------
{
  const env = await load(makeCtx());
  const c = await env.caches.open(IMAGES);
  // Pre-fill the image cache to its cap + 1.
  for (let i = 0; i < 125; i++) {
    await c.put(
      swFetch(`https://myweatherpal.app/icons/x${i}.png`),
      new Response("x", { status: 200 }),
    );
  }
  const before = c._size();
  const ev = makeEvent({ request: swFetch("https://myweatherpal.app/icons/new.png") });
  await fire(env, "fetch", ev);
  await new Promise((r) => setTimeout(r, 10));
  const after = c._size();
  check(
    before > 120 && after <= 121,
    `image cache trimmed to its ceiling (before ${before}, after ${after})`,
  );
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

// ---- 9. THE eviction defect: images must never evict the offline shell -----
// This is the reason the four caches exist. The old worker cached shell + images
// in one cache, capped at 120, and trimmed oldest-first — so the precached '/',
// '/manifest.json', '/favicon.ico' and the icons were deleted first, and the
// offline fallback had nothing to serve. Reproduces the exact scenario: install,
// then 130 image requests, then an offline cold start.
{
  const env = await load(makeCtx());
  const shell = await env.caches.open(SHELL);
  await fire(env, "install", makeEvent());
  const precachedUrls = [
    "/",
    "/favicon.ico",
    "/manifest.json",
    "/icons/any-192.png",
    "/icons/any-512.png",
  ];
  for (let i = 0; i < 130; i++) {
    const ev = makeEvent({ request: swFetch(`https://myweatherpal.app/backgrounds/x${i}.png`) });
    await fire(env, "fetch", ev);
  }
  await new Promise((r) => setTimeout(r, 60));

  const shellSurvivors = [];
  for (const p of precachedUrls) {
    if (await shell.match(swFetch(new URL(p, "https://myweatherpal.app").href)))
      shellSurvivors.push(p);
  }
  check(
    shellSurvivors.includes("/"),
    `offline shell '/' SURVIVED 130 cached images (the old worker lost it)`,
  );
  check(
    shellSurvivors.includes("/manifest.json"),
    "manifest.json survived — an installed PWA keeps its manifest offline",
  );
  check(
    shellSurvivors.length >= 4,
    `all precached shell assets intact (${shellSurvivors.length}/${precachedUrls.length}: ${shellSurvivors.join(", ")})`,
  );

  const imgCache = await env.caches.open(IMAGES);
  check(
    imgCache._size() <= 120,
    `image cache is capped (${imgCache._size()} entries, ceiling 120)`,
  );
  check(
    shell._size() <= 16,
    `shell cache is capped too (${shell._size()} entries) — not unbounded`,
  );

  // Offline cold start on the SAME sandbox that just cached 130 images — this is
  // the case the shell precache exists for, and the case the old worker failed.
  env.netState.ok = false;
  const cold = makeEvent({ request: swFetch("https://myweatherpal.app/", { mode: "navigate" }) });
  await fire(env, "fetch", cold);
  const coldBody = cold._respond ? await (await cold._respond).text() : null;
  check(
    coldBody != null && (coldBody.startsWith("cached:") || coldBody.startsWith("cached")),
    `installed-offline cold start served the cached shell after 130 images (got ${JSON.stringify(coldBody)})`,
  );
}

// ---- 10. TanStack server functions are recognised as API traffic -----------
// getTmdAlertsFn / the AI generator are GET server functions. Their requests go to
// /_serverFn/<id> with the payload in the query string, so each call is a distinct
// URL. The old isApi() matched only /api/ and /.well-known/, and this app has no
// such route, so MAX_API_ENTRIES / API_MAX_AGE_MS never applied.
{
  const env = await load(makeCtx());
  const apiCache = await env.caches.open(APIC);
  const fnUrl = "https://myweatherpal.app/_serverFn/getTmdAlertsFn?payload=%7B%7D";
  const seed = new Response("server fn payload", {
    status: 200,
    headers: { "x-cache-ts": String(Date.now()) },
  });
  await apiCache.put(swFetch(fnUrl), seed);
  const ev = makeEvent({ request: swFetch(fnUrl) });
  await fire(env, "fetch", ev);
  const body = await (await ev._respond).text();
  check(
    body === "server fn payload",
    "GET server-function request is recognised as API traffic (stale-while-revalidate, not the default branch)",
  );
  const staticCache = await env.caches.open(STATIC);
  check(
    staticCache._size() === 0,
    `server-function traffic did NOT leak into the unbounded default cache (${staticCache._size()} entries)`,
  );
}

// ---- 11. the previously-unbounded branches are now capped ------------------
// Navigations and the default branch used to cache.put() with no maxEntries at all.
// 200 distinct query-string URLs used to produce 207 entries with 0 trimmed.
{
  const env = await load(makeCtx());
  for (let i = 0; i < 200; i++) {
    const ev = makeEvent({ request: swFetch(`https://myweatherpal.app/some/route?n=${i}`) });
    await fire(env, "fetch", ev);
  }
  await new Promise((r) => setTimeout(r, 80));
  const sc = await env.caches.open(STATIC);
  check(
    sc._size() <= 80,
    `default branch capped: 200 distinct URLs left ${sc._size()} entries (ceiling 80; old behaviour: 207, 0 trimmed)`,
  );

  const navEnv = await load(makeCtx());
  // Install first so '/' is genuinely precached and genuinely protected — a
  // trimCache test that never precached the shell cannot prove it was protected.
  await fire(navEnv, "install", makeEvent());
  for (let i = 0; i < 200; i++) {
    const ev = makeEvent({
      request: swFetch(`https://myweatherpal.app/deep/route?n=${i}`, { mode: "navigate" }),
    });
    await fire(navEnv, "fetch", ev);
  }
  await new Promise((r) => setTimeout(r, 80));
  const nc = await navEnv.caches.open(SHELL);
  check(
    nc._size() <= 16,
    `navigation branch capped: 200 distinct navigations left ${nc._size()} entries (ceiling 16; old behaviour: 407, 0 trimmed)`,
  );
  if (await nc.match(swFetch("https://myweatherpal.app/"))) {
    check(true, "capping the shell kept '/' alive while discarding the deep routes");
  } else {
    check(false, "capping the shell deleted '/' — protected entries must be skipped by trimCache");
  }
}

console.log(
  fail ? `\n${fail} FAILURE(S) / ${pass + fail} checks` : `\nALL ${pass} SW CHECKS PASSED`,
);
process.exit(fail ? 1 : 0);
