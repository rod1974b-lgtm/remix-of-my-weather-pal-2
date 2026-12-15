// verification/group-c/dom-env.mjs
//
// Browser-ish environment so react-dom/client can run under plain Node + jsdom.
// Same reason verification/build.sh exists: vitest cannot run in Claude's Linux
// sandbox because node_modules was installed on Windows, so anything needing a
// rollup/lightningcss native binary fails there. react-dom and jsdom are pure JS,
// so a component-level check is possible without vite.
//
// NOTE (measured 2026-12-12): jsdom loads fine on Windows. In the Linux sandbox it
// only loads when node_modules sits on a Linux filesystem — a symlink into the
// Windows mount makes `new JSDOM()` hang forever. See run-group-c.sh, which copies
// the jsdom/react closure into /tmp before running.

import { JSDOM } from "jsdom";

export function setupDom(html = '<!doctype html><html><body><div id="root"></div></body></html>') {
  const dom = new JSDOM(html, { pretendToBeVisual: true, url: "https://myweatherpal.test/" });
  const w = dom.window;
  const define = (k, v) =>
    Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });

  define("window", w);
  define("document", w.document);
  define("navigator", w.navigator);
  define("localStorage", w.localStorage);
  define("location", w.location);
  define("history", w.history);

  for (const k of [
    "HTMLElement",
    "HTMLInputElement",
    "HTMLTextAreaElement",
    "HTMLSelectElement",
    "HTMLButtonElement",
    "Element",
    "Node",
    "Event",
    "CustomEvent",
    "MouseEvent",
    "KeyboardEvent",
    "TouchEvent",
    "getComputedStyle",
    "requestAnimationFrame",
    "cancelAnimationFrame",
    "DOMParser",
    "CSS",
  ]) {
    if (k in w) define(k, k.startsWith("request") || k.startsWith("cancel") ? w[k].bind(w) : w[k]);
  }
  if (!globalThis.matchMedia) {
    define("matchMedia", () => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
    }));
  }

  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  // build.sh rewrites `import.meta.env` to this global.
  globalThis.__mwpEnv = {};
  return dom;
}

/**
 * Types into a controlled <textarea> the way React expects: set the value through
 * the prototype setter (so React's value tracker sees a real change) then fire
 * `input`. Assigning `el.value = x` directly is invisible to React 19 and silently
 * produces a test that never typed anything.
 */
export function typeInto(dom, el, text) {
  const setter = Object.getOwnPropertyDescriptor(
    dom.window.HTMLTextAreaElement.prototype,
    "value",
  ).set;
  setter.call(el, text);
  el.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
}

export function chooseOption(dom, selectEl, value) {
  selectEl.value = value;
  selectEl.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
}
