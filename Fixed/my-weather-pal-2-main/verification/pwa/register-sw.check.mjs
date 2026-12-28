#!/usr/bin/env node
/*
 * Behavioural proof for src/register-sw.ts — the controllerchange reload guard.
 *
 * Why this file exists: the 2026-12-28 "503 (Offline)" report had each failing chunk
 * printed TWICE. That duplication is the signature of a reload happening while the
 * page was still loading: public/sw.js calls skipWaiting() + clients.claim(), so a new
 * worker takes over mid-load, watchForControllerChange() reloaded immediately, and the
 * reload aborted every chunk still in flight. sw.js's offline fallback then answered
 * the aborted fetches with its canned 503.
 *
 * register-sw.ts cannot run in a browser here, so it is transpiled and executed in a
 * vm sandbox with a minimal window/document/navigator. The reload is observable because
 * location.reload() is a stub we count.
 *
 * Run:  node verification/pwa/register-sw.check.mjs
 * Exit: 0 all guards behave, 1 a guard regressed.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";
import ts from "typescript";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
const srcPath = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.join(ROOT, "src/register-sw.ts");
const source = readFileSync(srcPath, "utf8");

// The real @/lib/constants drags in the whole config graph; the flag is the only thing
// this module reads from it. Substitute it so the sandbox stays a unit test.
const patched = source.replace(
  /^import .*constants.*$/m,
  "const FEATURE_FLAGS = { ENABLE_PWA: true };",
);
const js = ts.transpileModule(patched, {
  compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS },
}).outputText;

let pass = 0,
  fail = 0;
const check = (cond, msg) => {
  cond ? (pass++, console.log(`PASS  ${msg}`)) : (fail++, console.log(`FAIL  ${msg}`));
};

/**
 * One sandboxed page load. `readyState` is the document's state at the moment the
 * worker swap announces itself, which is the variable this guard is about.
 */
function makePage({ readyState = "loading", controlled = true, registration = true } = {}) {
  const swListeners = [];
  const winListeners = [];
  let reloads = 0;

  const win = {
    get readyState() {
      return readyState;
    },
    location: {
      reload() {
        reloads++;
      },
    },
    addEventListener: (type, fn, opts) => {
      if (type === "load") winListeners.push({ fn, once: opts?.once === true });
    },
  };

  /* Faithful to the DOM: a listener added with { once: true } is removed BEFORE it is
   * invoked, and dispatch only reaches listeners still attached at that moment. Without
   * this the harness would re-fire a once-listener on a second "load" event and report a
   * double reload that a browser cannot produce — a false FAIL against correct code. */
  const fireLoadEvent = () => {
    for (const entry of winListeners.slice()) {
      if (entry.once) {
        const i = winListeners.indexOf(entry);
        if (i !== -1) winListeners.splice(i, 1);
      }
      entry.fn();
    }
  };

  const nav = {
    serviceWorker: {
      controller: controlled ? { scriptURL: "https://sky.example/sw.js" } : null,
      addEventListener: (type, fn) => {
        if (type === "controllerchange") swListeners.push(fn);
      },
      getRegistration: () =>
        Promise.resolve(
          registration ? { update: () => Promise.resolve(), installing: null } : null,
        ),
      register: () => Promise.resolve({ installing: null }),
    },
  };

  const ctx = vm.createContext({
    window: win,
    navigator: nav,
    document: { readyState },
    console: { log() {}, warn() {}, error() {} },
    Promise,
    setTimeout,
    module: { exports: {} },
    exports: {},
    require: () => {},
  });
  vm.runInContext(`${js}\n;__register = registerSW;`, ctx, { filename: srcPath });
  return {
    ctx,
    register: () => ctx.__register("/sw.js"),
    fireControllerChange: () => swListeners.forEach((fn) => fn()),
    fireLoad: fireLoadEvent,
    reloads: () => reloads,
    loadListeners: () => winListeners.length,
  };
}

// ---- 1. mid-load worker swap must NOT reload immediately ------------------
{
  const page = makePage({ readyState: "loading" });
  await page.register();
  await new Promise((r) => setTimeout(r, 10));
  page.fireControllerChange();
  check(
    page.reloads() === 0,
    `no reload while the document is still loading (reloads: ${page.reloads()}) — an immediate one aborts in-flight chunks and produces the 503 storm`,
  );

  // …but the reload must still happen once the page finishes, or the guard would
  // silently strand the user on a page built by the previous bundle.
  page.fireLoad();
  check(
    page.reloads() === 1,
    `the deferred reload DOES fire once the document is complete (reloads: ${page.reloads()})`,
  );
}

// ---- 2. a finished page reloads straight away -----------------------------
{
  const page = makePage({ readyState: "complete" });
  await page.register();
  await new Promise((r) => setTimeout(r, 10));
  page.fireControllerChange();
  check(
    page.reloads() === 1,
    `an already-complete page reloads at once (reloads: ${page.reloads()}) — the guard must not defer forever`,
  );
}

// ---- 3. still only ONE reload per page load -------------------------------
{
  const page = makePage({ readyState: "loading" });
  await page.register();
  await new Promise((r) => setTimeout(r, 10));
  page.fireControllerChange();
  page.fireControllerChange();
  page.fireLoad();
  page.fireLoad();
  page.fireControllerChange();
  check(
    page.reloads() === 1,
    `reload loop guard holds with the deferral in place (reloads from 3 swaps + 2 load events: ${page.reloads()})`,
  );
}

// ---- 4. first install in a fresh tab must not reload at all ---------------
{
  const page = makePage({ readyState: "loading", controlled: false });
  await page.register();
  await new Promise((r) => setTimeout(r, 10));
  page.fireControllerChange();
  page.fireLoad();
  check(
    page.reloads() === 0,
    `no reload on a page that was not already controlled (reloads: ${page.reloads()}) — reloading a page the user just opened looks like a crash`,
  );
}

// ---- 5. the deferral must not leak a window "load" listener per swap ------
// readyStateUntilLoaded attaches a listener each time it defers. If the loop guard did
// not short-circuit, a worker that re-activated 5 times would attach 5 listeners against
// one page and queue 5 reloads the moment the page finished.
{
  const page = makePage({ readyState: "loading" });
  await page.register();
  await new Promise((r) => setTimeout(r, 10));
  page.fireControllerChange();
  const afterOne = page.loadListeners();
  page.fireControllerChange();
  page.fireControllerChange();
  const afterThree = page.loadListeners();
  check(afterOne === 1, `one deferred reload attaches exactly one load listener (got ${afterOne})`);
  check(
    afterThree === 1,
    `three swaps while still loading attach ${afterThree} listener(s), not one per swap`,
  );
}

console.log(
  fail ? `\n${fail} FAILURE(S) / ${pass + fail} checks` : `\nALL ${pass} REGISTER-SW CHECKS PASSED`,
);
process.exit(fail ? 1 : 0);
