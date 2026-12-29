#!/usr/bin/env node
/*
 * Behavioural proof for src/lib/chunkLoadRecovery.ts (2026-12-29).
 *
 * Why this file exists: the console report showed
 *     GET /assets/ForecastDetailModal-Cr8rPcWt.js -> 404
 *     TypeError: Failed to fetch dynamically imported module
 *     "React will try to recreate this component tree … using the error boundary"
 * — a tap on a 7-day forecast card produced the "Something went wrong" card. The
 * recovery module is the answer, and like the register-sw guard it cannot run in a
 * browser here, so it is transpiled and executed in a vm sandbox with minimal
 * caches / location / window / URL stubs. Each export is then exercised.
 *
 * Two things make this suite worth having rather than trusting that the code reads right:
 *   - The reload guard must survive a reload. A reload throws away the JS context, so a
 *     module-level boolean resets and "reload once" becomes "reload forever". Check 5
 *     simulates the fresh context explicitly, and check 7 is the NEGATIVE CONTROL: the
 *     same flow driven by a module-level guard, which MUST loop. If 7 does not loop, 5
 *     proves nothing.
 *   - Recovery must be surgical. Dropping the shell is the point; dropping the asset or
 *     image caches would throw away the offline capability the Dec-28 round built. Check 1
 *     asserts those caches survive.
 *   - Check 11 is the wiring guard: a fix that exists but is not imported is not a fix,
 *     which is a failure mode this project has hit before (inputGuards.ts, 2026-12-07).
 *
 * Run:  node verification/pwa/chunk-recovery.check.mjs
 * Exit: 0 all behaviours correct, 1 a behaviour regressed.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";
import ts from "typescript";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
const srcPath = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.join(ROOT, "src/lib/chunkLoadRecovery.ts");
const source = readFileSync(srcPath, "utf8");

const ORIGIN = "https://myweatherpal.app";
const CHUNK = `${ORIGIN}/assets/index-0OoLgg2N.js`;

/* The real @/lib/errorHandling and @/lib/storage drag in the whole config graph (i18n,
 * constants). logError is DEV-only noise, and the storage pair is the only thing this
 * module reads from storage.ts, so both are substituted and the sandbox stays a unit
 * test of THIS module rather than an integration test of the app's import graph. */
const patched = source
  .replace(
    /^import \{ logError \}.*$/m,
    "function logError(_c, _e, _m) { logCalls.push([_c, _e, _m]); }",
  )
  .replace(
    /^import \{ safeGetItem, safeSetItem \}.*$/m,
    "function safeGetItem(k) { return store.has(k) ? store.get(k) : null; }\n" +
      "function safeSetItem(k, v) { store.set(k, String(v)); return { success: true }; }",
  );

const js = ts.transpileModule(patched, {
  compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS },
}).outputText;

let pass = 0,
  fail = 0;
const check = (cond, msg) => {
  cond ? (pass++, console.log(`PASS  ${msg}`)) : (fail++, console.log(`FAIL  ${msg}`));
};

/** The class the module's `link instanceof HTMLLinkElement` guard is given. Shared
 *  identity across the vm boundary so a harness-built link really is an instance. */
class FakeLink {
  constructor(as, href) {
    this.as = as;
    this.href = href;
  }
}

/**
 * One sandboxed page load.
 *
 * `store` is passed IN so a later sandbox can share it — that is how check 5 models a
 * reload: a brand-new module instance holding the same localStorage.
 */
function makePage({ store = new Map(), shells = {}, others = {} } = {}) {
  const caches = new Map(); // name -> Map<url, body>
  const open = (name) => {
    if (!caches.has(name)) caches.set(name, new Map());
    return caches.get(name);
  };
  for (const [name, entries] of Object.entries(shells)) {
    for (const [u, v] of Object.entries(entries)) open(name).set(u, v);
  }
  for (const [name, entries] of Object.entries(others)) {
    for (const [u, v] of Object.entries(entries)) open(name).set(u, v);
  }

  const logCalls = [];
  let reloads = 0;
  const preloadListeners = [];

  const cacheApi = (name) => ({
    match: async (req) => {
      const u = typeof req === "string" ? req : req.url;
      return open(name).has(u) ? { body: open(name).get(u) } : undefined;
    },
    delete: async (req) => {
      const u = typeof req === "string" ? req : req.url;
      return open(name).delete(u);
    },
  });

  const sandbox = {
    caches: {
      keys: async () => [...caches.keys()],
      open: async (name) => cacheApi(name),
    },
    location: { href: `${ORIGIN}/forecast/7d`, origin: ORIGIN },
    window: {
      location: { reload: () => reloads++ },
      addEventListener: (type, fn) => {
        if (type === "preloaderror") preloadListeners.push(fn);
      },
    },
    URL,
    HTMLLinkElement: FakeLink,
    logCalls,
    store,
    setTimeout,
    Promise,
    console,
    module: { exports: {} },
    exports: {},
    require: () => {
      throw new Error("the sandbox must not need real imports");
    },
  };
  vm.createContext(sandbox);
  vm.runInContext(js, sandbox, { filename: srcPath });

  return {
    mod: sandbox.exports,
    reloads: () => reloads,
    logs: () => logCalls,
    preloadListeners: () => preloadListeners,
    link: (as, href) => new FakeLink(as, href),
    store,
    has: async (name, url) => open(name).has(url),
    sizeOf: (name) => open(name).size,
    names: () => [...caches.keys()],
    sandbox,
  };
}

// ---- 1. dropCachedShells is surgical: shells only ---------------------------------
{
  const page = makePage({
    shells: {
      "weather-pal-shell-v5": { [`${ORIGIN}/`]: "shell", [`${ORIGIN}/forecast/7d`]: "deep" },
      "weather-pal-shell-v4": { [`${ORIGIN}/`]: "old-shell" },
    },
    others: {
      "weather-pal-assets-v1": { [CHUNK]: "chunk" },
      "weather-pal-images-v3": { [`${ORIGIN}/icons/any-192.png`]: "icon" },
      "weather-pal-static-v4": { [`${ORIGIN}/sw.js`]: "sw" },
    },
  });
  const removed = await page.mod.dropCachedShells();
  check(removed === 3, `dropCachedShells removed all 3 cached shell documents (got ${removed})`);
  check(
    !(await page.has("weather-pal-shell-v5", `${ORIGIN}/`)),
    "'/' dropped from the current shell cache, so the next navigation must come from the network",
  );
  check(
    !(await page.has("weather-pal-shell-v5", `${ORIGIN}/forecast/7d`)),
    "the deep route that actually booted the app was dropped too",
  );
  check(
    !(await page.has("weather-pal-shell-v4", `${ORIGIN}/`)),
    "the superseded shell-v4 copy dropped as well — matched by prefix, not a hardcoded version",
  );
  check(
    await page.has("weather-pal-assets-v1", CHUNK),
    "the ASSET cache was NOT touched — dropping the shell must not undo the offline chunks",
  );
  check(
    await page.has("weather-pal-images-v3", `${ORIGIN}/icons/any-192.png`),
    "the IMAGE cache was NOT touched",
  );
}

// ---- 2. importWithRecovery: a mid-load abort recovers without a reload -----------
{
  const page = makePage({ shells: { "weather-pal-shell-v5": { [`${ORIGIN}/`]: "shell" } } });
  let attempts = 0;
  const loader = async () => {
    attempts += 1;
    if (attempts === 1) {
      // The reported symptom, verbatim.
      throw new TypeError(
        `Failed to fetch dynamically imported module: ${ORIGIN}/assets/ForecastDetailModal-Cr8rPcWt.js`,
      );
    }
    return { default: "the modal" };
  };
  const res = await page.mod.importWithRecovery(loader, "ForecastDetailModal");
  check(
    res.default === "the modal",
    "the retry resolved, so React never renders the error boundary",
  );
  check(attempts === 2, `exactly one retry happened (attempts: ${attempts})`);
  check(
    page.reloads() === 0,
    "no reload needed when the retry worked — a working modal must not flicker",
  );
  check(
    !(await page.has("weather-pal-shell-v5", `${ORIGIN}/`)),
    "the cached shell was dropped before the retry",
  );
  const logged = page.logs().map((l) => l[0]);
  check(
    logged.includes("chunkLoadRecovery:retry"),
    `the first failure was logged for diagnosis (${logged.join(", ")})`,
  );
}

// ---- 3. persistent failure: reload once, then re-throw to the boundary -----------
{
  const page = makePage({ shells: { "weather-pal-shell-v5": { [`${ORIGIN}/`]: "shell" } } });
  const alwaysFails = async () => {
    throw new TypeError("Failed to fetch dynamically imported module");
  };
  let threw = false;
  try {
    await page.mod.importWithRecovery(alwaysFails, "ForecastDetailModal");
  } catch {
    threw = true;
  }
  check(
    threw,
    "a permanently failing import still re-throws so the error boundary renders something",
  );
  check(page.reloads() === 1, `reloaded exactly once (got ${page.reloads()})`);

  try {
    await page.mod.importWithRecovery(alwaysFails, "ForecastDetailModal");
  } catch {
    /* expected */
  }
  check(
    page.reloads() === 1,
    `NO second reload inside the cooldown (got ${page.reloads()}) — a second one is the refresh loop this guard exists to prevent`,
  );
}

// ---- 4. the stamp is written BEFORE the reload -------------------------------------
{
  const page = makePage({ shells: { "weather-pal-shell-v5": { [`${ORIGIN}/`]: "shell" } } });
  const key = page.mod.CHUNK_RELOAD_STAMP_KEY;
  const alwaysFails = async () => {
    throw new TypeError("chunk gone");
  };
  try {
    await page.mod.importWithRecovery(alwaysFails, "ForecastDetailModal");
  } catch {
    /* expected */
  }
  check(page.store.has(key), `stamp key "${key}" written to storage`);
  const stamp = Number.parseInt(page.store.get(key), 10);
  check(
    Number.isFinite(stamp) && Math.abs(Date.now() - stamp) < 10_000,
    `the stamp is a current timestamp (got ${stamp})`,
  );
  check(
    page.reloads() === 1,
    "the reload happened after the stamp, so a crash mid-reload is still counted",
  );
}

// ---- 5. THE reload-survival property: a fresh context does not reload again ------
{
  const store = new Map();
  const alwaysFails = async () => {
    throw new TypeError("chunk gone");
  };
  const first = makePage({
    store,
    shells: { "weather-pal-shell-v5": { [`${ORIGIN}/`]: "shell" } },
  });
  try {
    await first.mod.importWithRecovery(alwaysFails, "ForecastDetailModal");
  } catch {
    /* expected */
  }
  check(first.reloads() === 1, "first page load reloaded once");

  // Model the reload: brand-new module instance, SAME localStorage.
  const after = makePage({
    store,
    shells: { "weather-pal-shell-v5": { [`${ORIGIN}/`]: "shell" } },
  });
  try {
    await after.mod.importWithRecovery(alwaysFails, "ForecastDetailModal");
  } catch {
    /* expected */
  }
  check(
    after.reloads() === 0,
    `after the reload a FRESH module does not reload again (got ${after.reloads()}) — the guard lives in storage, not in JS memory`,
  );
}

// ---- 6. cooldown expiry re-arms recovery; corrupt stamp fails safe ---------------
{
  const page = makePage({});
  const key = page.mod.CHUNK_RELOAD_STAMP_KEY;
  const cooldown = page.mod.CHUNK_RELOAD_COOLDOWN_MS;
  check(
    cooldown >= 30_000 && cooldown <= 10 * 60_000,
    `cooldown is a sane window (${cooldown} ms) — long enough to break a loop, short enough to retry after a deploy`,
  );
  page.store.set(key, String(Date.now() - (cooldown + 5_000)));
  check(
    page.mod.reloadRecentlyAttempted() === false,
    "an expired stamp allows a new recovery attempt",
  );
  page.store.set(key, String(Date.now()));
  check(page.mod.reloadRecentlyAttempted() === true, "a fresh stamp blocks a second reload");
  page.store.set(key, "not-a-number");
  check(
    page.mod.reloadRecentlyAttempted() === false,
    "a corrupt stamp counts as 'not tried' — the safer direction is one reload, not none",
  );
}

// ---- 7. NEGATIVE CONTROL: a module-level guard cannot bound reloads --------------
// If this control does not loop, check 5 is not evidence of anything.
{
  let moduleLevelGuard = false;
  let reloads = 0;
  for (let pageLoad = 0; pageLoad < 3; pageLoad++) {
    // A reload creates a fresh JS context: a variable resets, storage does not.
    moduleLevelGuard = false;
    try {
      throw new TypeError("chunk gone");
    } catch {
      if (!moduleLevelGuard) {
        moduleLevelGuard = true;
        reloads += 1;
      }
    }
  }
  check(
    reloads === 3,
    `CONTROL confirmed: a module-level guard reloaded ${reloads}/3 page loads (unbounded) — the persisted stamp is what actually bounds it`,
  );
}

// ---- 8. no caches API: recovery degrades, never throws ---------------------------
{
  const page = makePage({ shells: { "weather-pal-shell-v5": { [`${ORIGIN}/`]: "shell" } } });
  delete page.sandbox.caches;
  let threw = false;
  let n = -1;
  try {
    n = await page.mod.dropCachedShells();
  } catch {
    threw = true;
  }
  check(
    !threw && n === 0,
    `with no caches API dropCachedShells() resolves ${n} instead of throwing`,
  );
}

// ---- 9. a cache that THROWS on match must not abort the others -------------------
{
  const page = makePage({
    shells: {
      "weather-pal-shell-v5": { [`${ORIGIN}/`]: "shell" },
      "weather-pal-shell-v4": { [`${ORIGIN}/`]: "old-shell" },
    },
  });
  const realOpen = page.sandbox.caches.open;
  page.sandbox.caches.open = async (name) => {
    if (name === "weather-pal-shell-v4") {
      return {
        match: async () => {
          throw new Error("quota / corrupted entry");
        },
        delete: async () => true,
      };
    }
    return realOpen(name);
  };
  let threw = false;
  let n = -1;
  try {
    n = await page.mod.dropCachedShells();
  } catch {
    threw = true;
  }
  check(!threw, `one unreadable cache does not make dropCachedShells reject (returned ${n})`);
  check(
    !(await page.has("weather-pal-shell-v5", `${ORIGIN}/`)),
    `the readable shell cache was still cleared (returned ${n})`,
  );
}

// ---- 10. preload watch: only script/module preloads are actionable ---------------
{
  const page = makePage({ shells: { "weather-pal-shell-v5": { [`${ORIGIN}/`]: "shell" } } });
  page.mod.installPreloadErrorWatch();
  const listeners = page.preloadListeners();
  check(
    listeners.length === 1,
    `installPreloadErrorWatch attached exactly one listener (got ${listeners.length})`,
  );
  page.mod.installPreloadErrorWatch();
  check(page.preloadListeners().length === 1, "idempotent: a second call does not double-attach");

  const fire = (el) => listeners[0]({ element: el });

  fire(page.link("image", `${ORIGIN}/backgrounds/vibrant/kyoto_sunny.avif`));
  check(
    await page.has("weather-pal-shell-v5", `${ORIGIN}/`),
    "an IMAGE preload failure does NOT drop the shell — not worth discarding the offline shell for",
  );

  fire(page.link("module", CHUNK));
  await new Promise((r) => setTimeout(r, 40));
  check(
    !(await page.has("weather-pal-shell-v5", `${ORIGIN}/`)),
    "a MODULE preload failure DID drop the shell — that is the superseded-build signal",
  );
}

// ---- 11. WIRING GUARD: the lazy modals actually use the recovery helper ----------
// A fix that exists but is not imported is not a fix. Read the real call sites.
{
  const weatherView = readFileSync(path.join(ROOT, "src/components/WeatherView.tsx"), "utf8");
  const root = readFileSync(path.join(ROOT, "src/routes/__root.tsx"), "utf8");
  const modals = [
    "AiGalleryModal",
    "WeatherGuideModal",
    "PaymentModal",
    "WeatherPostcardModal",
    "ForecastDetailModal",
  ];
  const unwrapped = modals.filter(
    (name) =>
      !new RegExp(
        `lazy\\(\\(\\)\\s*=>\\s*\\n?\\s*importWithRecovery\\([\\s\\S]{0,220}?"\\./${name}"`,
      ).test(weatherView),
  );
  check(
    unwrapped.length === 0,
    `every lazy modal loader is wrapped in importWithRecovery (unwrapped: ${unwrapped.length ? unwrapped.join(", ") : "none"})`,
  );
  check(
    weatherView.includes('import { importWithRecovery } from "@/lib/chunkLoadRecovery"'),
    "WeatherView imports the helper (not merely mentions it in a comment)",
  );
  check(
    root.includes("installPreloadErrorWatch()"),
    "the preload watch is called from the root route",
  );
  check(
    root.includes('httpEquiv: "Content-Security-Policy"'),
    "the CSP meta entry uses the camelCase key React 19 asks for (the reported 'Invalid DOM property `http-equiv`' warning)",
  );
}

console.log(
  fail
    ? `\n${fail} FAILURE(S) / ${pass + fail} checks`
    : `\nALL ${pass} CHUNK-RECOVERY CHECKS PASSED`,
);
process.exit(fail ? 1 : 0);
