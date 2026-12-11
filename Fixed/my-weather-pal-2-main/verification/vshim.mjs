// Minimal vitest-compatible harness for My Weather Pal.
// Lets the project's real *.test.ts files run under plain Node (no vite/rolldown),
// because the sandbox cannot run vitest's own runner.
import { JSDOM } from "jsdom";

// ---------- DOM ----------
const dom = new JSDOM("<!doctype html><html><body></body></html>", {
  url: "https://myweatherpal.app/",
});
const w = dom.window;

function spy(initial) {
  // Mirrors @vitest/spy: mockReset clears the current implementation but calls
  // fall back to the ORIGINAL implementation (state.getOriginal()), not to undefined.
  const original = initial;
  let impl = initial;
  let once = [];
  const calls = [];
  const f = (...a) => {
    calls.push(a);
    f.mock.calls = calls;
    f.mock.lastCall = a;
    const active = once.length ? once.shift() : impl !== undefined ? impl : original;
    return active ? active(...a) : undefined;
  };
  f.mock = { calls, lastCall: undefined };
  f.mockReturnValue = (v) => {
    impl = () => v;
    return f;
  };
  f.mockReturnValueOnce = (v) => {
    once.push(() => v);
    return f;
  };
  f.mockImplementation = (i) => {
    impl = i;
    return f;
  };
  f.mockImplementationOnce = (i) => {
    once.push(i);
    return f;
  };
  f.mockResolvedValue = (v) => {
    impl = async () => v;
    return f;
  };
  f.mockResolvedValueOnce = (v) => {
    once.push(async () => v);
    return f;
  };
  f.mockClear = () => {
    calls.length = 0;
    f.mock.calls = calls;
    f.mock.lastCall = undefined;
    return f;
  };
  f.mockReset = () => {
    calls.length = 0;
    f.mock.calls = calls;
    f.mock.lastCall = undefined;
    impl = undefined;
    once = [];
    return f;
  };
  f.mockRestore = () => {
    f.mockReset();
    impl = original;
    return f;
  };
  f.getMockImplementation = () => impl ?? original;
  return f;
}

function makeLocalStorage() {
  let store = new Map();
  return {
    getItem: spy((k) => (store.has(k) ? store.get(k) : null)),
    setItem: spy((k, v) => {
      store.set(k, String(v));
    }),
    removeItem: spy((k) => {
      store.delete(k);
    }),
    clear: spy(() => {
      store.clear();
    }),
    key: spy((i) => [...store.keys()][i] ?? null),
    get length() {
      return store.size;
    },
  };
}

Object.defineProperty(globalThis, "localStorage", {
  value: makeLocalStorage(),
  writable: true,
  configurable: true,
});
for (const k of [
  "window",
  "document",
  "navigator",
  "location",
  "history",
  "HTMLElement",
  "Element",
  "Node",
  "Event",
  "CustomEvent",
  "MouseEvent",
  "KeyboardEvent",
  "FocusEvent",
  "getComputedStyle",
  "DOMParser",
  "NodeFilter",
  "SVGElement",
  "Image",
  "HTMLInputElement",
  "HTMLButtonElement",
  "HTMLAnchorElement",
  "HTMLDivElement",
  "File",
  "Blob",
  "FormData",
  "CSS",
  "Screen",
]) {
  try {
    if (w[k] !== undefined)
      Object.defineProperty(globalThis, k, { value: w[k], writable: true, configurable: true });
  } catch {}
}
const mm = () => ({
  matches: false,
  media: "",
  onchange: null,
  addListener() {},
  removeListener() {},
  addEventListener() {},
  removeEventListener() {},
  dispatchEvent() {
    return true;
  },
});
Object.defineProperty(globalThis, "matchMedia", {
  value: spy(mm),
  writable: true,
  configurable: true,
});
try {
  Object.defineProperty(w, "matchMedia", {
    value: globalThis.matchMedia,
    writable: true,
    configurable: true,
  });
} catch {}
class RO {
  observe() {}
  unobserve() {}
  disconnect() {}
}
class IO {
  observe() {}
  unobserve() {}
  disconnect() {}
}
Object.defineProperty(globalThis, "ResizeObserver", {
  value: RO,
  writable: true,
  configurable: true,
});
Object.defineProperty(globalThis, "IntersectionObserver", {
  value: IO,
  writable: true,
  configurable: true,
});
try {
  w.ResizeObserver = RO;
  w.IntersectionObserver = IO;
  w.self = w;
} catch {}
globalThis.self = globalThis.window;
if (!globalThis.crypto) {
  const { webcrypto } = await import("node:crypto");
  Object.defineProperty(globalThis, "crypto", {
    value: webcrypto,
    writable: true,
    configurable: true,
  });
}

// ---------- vi ----------
export const vi = {
  fn: spy,
  clearAllMocks() {
    /* reset call logs of spies created via vi.fn below */
  },
  resetAllMocks() {},
  restoreAllMocks() {},
  spyOn(obj, name) {
    const orig = obj[name];
    const s = spy(typeof orig === "function" ? orig.bind(obj) : () => orig);
    obj[name] = s;
    return s;
  },
  useFakeTimers() {},
  useRealTimers() {},
  advanceTimersByTime() {},
  advanceTimers() {},
  runAllTimers() {},
  stubGlobal(name, value) {
    globalThis[name] = value;
  },
  importOriginal: async () => ({}),
};
// clearAllMocks needs to reach spies: track them
const allSpies = [];
const trackedSpy = (impl) => {
  const s = spy(impl);
  allSpies.push(s);
  return s;
};
vi.fn = trackedSpy;
vi.clearAllMocks = () => {
  for (const s of allSpies) s.mockClear();
};
vi.resetAllMocks = () => {
  for (const s of allSpies) s.mockReset();
};

// ---------- expect ----------
function stringify(v) {
  try {
    return typeof v === "string"
      ? JSON.stringify(v)
      : JSON.stringify(v, (_k, x) => (typeof x === "function" ? "[fn]" : x));
  } catch {
    return String(v);
  }
}
function eq(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}
class AssertionError extends Error {}

function build(actual, negated) {
  const fail = (msg) => {
    throw new AssertionError(
      `${negated ? "NOT " : ""}${msg}\n         actual: ${stringify(actual).slice(0, 240)}`,
    );
  };
  const ok = () => build(actual, !negated);
  const api = {
    toBe: (e) =>
      Object.is(actual, e) === negated
        ? fail(`expected ${negated ? "not " : ""}toBe ${stringify(e)}`)
        : ok(),
    toEqual: (e) =>
      eq(actual, e) === negated
        ? fail(`expected ${negated ? "not " : ""}toEqual ${stringify(e)}`)
        : ok(),
    toBeTruthy: () =>
      Boolean(actual) === negated ? fail(`expected ${negated ? "not " : ""}truthy`) : ok(),
    toBeFalsy: () => (!actual === negated ? fail(`expected ${negated ? "not " : ""}falsy`) : ok()),
    toBeUndefined: () =>
      (actual === undefined) === negated
        ? fail(`expected ${negated ? "not " : ""}undefined`)
        : ok(),
    toBeDefined: () =>
      (actual !== undefined) === negated ? fail(`expected ${negated ? "not " : ""}defined`) : ok(),
    toBeNull: () =>
      (actual === null) === negated ? fail(`expected ${negated ? "not " : ""}null`) : ok(),
    toBeCloseTo: (e, p = 2) => {
      const d = Math.abs(actual - e);
      const lim = Math.pow(10, -p) / 2;
      return d <= lim === negated
        ? fail(`expected ${negated ? "not " : ""}close to ${e} (diff ${d})`)
        : ok();
    },
    toContain: (e) => {
      let has = false;
      if (typeof actual === "string") has = actual.includes(e);
      else if (Array.isArray(actual)) has = actual.some((x) => eq(x, e));
      else if (actual instanceof Set) has = actual.has(e) || [...actual].some((x) => eq(x, e));
      else if (actual && typeof actual[Symbol.iterator] === "function")
        has = [...actual].some((x) => eq(x, e));
      return has === negated
        ? fail(`expected ${negated ? "not " : ""}to contain ${stringify(e)}`)
        : ok();
    },
    toMatch: (e) => {
      const r = e instanceof RegExp ? e : new RegExp(String(e));
      const has = typeof actual === "string" && r.test(actual);
      return has === negated ? fail(`expected ${negated ? "not " : ""}to match ${e}`) : ok();
    },
    toBeGreaterThan: (e) =>
      actual > e === negated ? fail(`expected ${negated ? "not " : ""}> ${e}`) : ok(),
    toBeGreaterThanOrEqual: (e) =>
      actual >= e === negated ? fail(`expected ${negated ? "not " : ""}>= ${e}`) : ok(),
    toBeLessThan: (e) =>
      actual < e === negated ? fail(`expected ${negated ? "not " : ""}< ${e}`) : ok(),
    toBeLessThanOrEqual: (e) =>
      actual <= e === negated ? fail(`expected ${negated ? "not " : ""}<= ${e}`) : ok(),
    toHaveLength: (n) => {
      const l = actual?.length;
      return (l === n) === negated
        ? fail(`expected ${negated ? "not " : ""}length ${n}, got ${l}`)
        : ok();
    },
    toHaveProperty: (p, v) => {
      const parts = String(p).split(".");
      let cur = actual;
      let has = true;
      for (const s of parts) {
        if (cur == null || !(s in cur)) {
          has = false;
          break;
        }
        cur = cur[s];
      }
      if (v !== undefined && has) has = eq(cur, v);
      return has === negated
        ? fail(
            `expected ${negated ? "not " : ""}property ${p}${v !== undefined ? "=" + stringify(v) : ""}`,
          )
        : ok();
    },
    toBeInstanceOf: (C) => {
      const is = actual instanceof C;
      return is === negated ? fail(`expected ${negated ? "not " : ""}instanceof ${C?.name}`) : ok();
    },
    toThrow: (msg) => {
      let threw = false,
        err;
      try {
        actual();
      } catch (e) {
        threw = true;
        err = e;
      }
      if (msg && threw) threw = String(err?.message ?? err).includes(msg);
      return threw === negated
        ? fail(`expected ${negated ? "not " : ""}to throw${msg ? " " + msg : ""}`)
        : ok();
    },
    toHaveBeenCalled: () => {
      const c = actual?.mock?.calls.length ?? 0;
      return c > 0 === negated ? fail("expected to have been called") : ok();
    },
    toBeCalled: () => {
      const c = actual?.mock?.calls.length ?? 0;
      return c > 0 === negated ? fail("expected to have been called") : ok();
    },
    toHaveBeenCalledTimes: (n) => {
      const c = actual?.mock?.calls.length ?? 0;
      return (c === n) === negated ? fail(`expected ${n} calls, got ${c}`) : ok();
    },
    toHaveBeenCalledWith: (...args) => {
      const c = (actual?.mock?.calls ?? []).some((x) => eq(x, args));
      return c === negated ? fail(`expected call with ${stringify(args).slice(0, 200)}`) : ok();
    },
  };
  return api;
}
export function expect(actual) {
  const m = build(actual, false);
  m.not = build(actual, true);
  return m;
}

// ---------- suite registry ----------
const globalHooks = { beforeEach: [], afterEach: [], beforeAll: [], afterAll: [] };
const rootSuites = [];
const rootTests = [];
const stack = [];

export function describe(name, fn) {
  const parent = stack[stack.length - 1] ?? null;
  const ctx = { name, tests: [], children: [], localBefore: [], localAfter: [], parent };
  if (parent) parent.children.push(ctx);
  else rootSuites.push(ctx);
  stack.push(ctx);
  const saved = {
    be: globalThis.beforeEach,
    ae: globalThis.afterEach,
    ba: globalThis.beforeAll,
    aa: globalThis.afterAll,
  };
  globalThis.beforeEach = (f) => ctx.localBefore.push(f);
  globalThis.afterEach = (f) => ctx.localAfter.push(f);
  globalThis.beforeAll = () => {};
  globalThis.afterAll = () => {};
  try {
    fn();
  } finally {
    stack.pop();
    globalThis.beforeEach = saved.be;
    globalThis.afterEach = saved.ae;
    globalThis.beforeAll = saved.ba;
    globalThis.afterAll = saved.aa;
  }
}
export function it(name, fn) {
  const suite = stack[stack.length - 1] ?? null;
  const t = { name, fn: typeof fn === "function" ? fn : null };
  if (suite) suite.tests.push(t);
  else rootTests.push(t);
}
it.skip = (name) => {
  const s = stack[stack.length - 1] ?? null;
  const t = { name, fn: null };
  if (s) s.tests.push(t);
  else rootTests.push(t);
};
it.only = it;
it.each = () => it;
export const test = it;
test.skip = it.skip;
export function beforeEach(f) {
  globalHooks.beforeEach.push(f);
}
export function afterEach(f) {
  globalHooks.afterEach.push(f);
}
export function beforeAll(f) {
  globalHooks.beforeAll.push(f);
}
export function afterAll(f) {
  globalHooks.afterAll.push(f);
}

// ---------- runner ----------
export const results = { pass: 0, fail: 0, failures: [] };

function ancestors(ctx) {
  const out = [];
  let c = ctx;
  while (c) {
    out.unshift(c);
    c = c.parent;
  }
  return out;
}

async function runSuite(ctx, depth) {
  console.log(`${"  ".repeat(1 + depth)}${ctx.name}`);
  for (const t of ctx.tests) {
    const indent = "  ".repeat(2 + depth);
    if (t.fn === null) {
      console.log(`${indent}- ${t.name} (skipped)`);
      continue;
    }
    const suitePath = ancestors(ctx)
      .map((a) => a.name)
      .join(" > ");
    try {
      for (const f of globalHooks.beforeEach) await f();
      for (const a of ancestors(ctx)) for (const f of a.localBefore) await f();
      await t.fn();
      // vitest order: afterEach runs innermost-suite first, then outward, root/setup-file hooks last
      for (const a of [...ancestors(ctx)].reverse()) for (const f of a.localAfter) await f();
      for (const f of [...globalHooks.afterEach].reverse()) await f();
      results.pass++;
      console.log(`${indent}PASS  ${t.name}`);
    } catch (e) {
      results.fail++;
      const msg = (e && e.message) || String(e);
      results.failures.push({ suite: suitePath, test: t.name, msg });
      console.log(
        `${indent}FAIL  ${t.name}\n${" ".repeat(7 + depth * 2)}${msg.split("\n").join("\n" + " ".repeat(7 + depth * 2))}`,
      );
    }
  }
  for (const c of ctx.children) await runSuite(c, depth + 1);
}

export async function runAll() {
  for (const f of globalHooks.beforeAll) await f();
  for (const s of rootSuites) await runSuite(s, 0);
  for (const t of rootTests) {
    try {
      for (const f of globalHooks.beforeEach) await f();
      await t.fn();
      for (const f of globalHooks.afterEach) await f();
      results.pass++;
      console.log(`    PASS  ${t.name}`);
    } catch (e) {
      results.fail++;
      const msg = (e && e.message) || String(e);
      results.failures.push({ suite: "(root)", test: t.name, msg });
      console.log(`    FAIL  ${t.name}\n         ${msg.split("\n").join("\n         ")}`);
    }
  }
  for (const f of globalHooks.afterAll) await f();
  return results;
}

globalThis.beforeEach = beforeEach;
globalThis.afterEach = afterEach;
globalThis.beforeAll = beforeAll;
globalThis.afterAll = afterAll;
globalThis.describe = describe;
globalThis.it = it;
