// Run axe-core (the same validator the project's own accessibility.test.ts uses)
// against the rendered WeatherRadar markup. jsdom from a mounted Windows folder
// is slow to load (~60s) - that is expected, not a hang.
import { JSDOM } from "jsdom";
import axe from "axe-core";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

const store = new Map();
const ls = {
  getItem: (k) => store.get(k) ?? null,
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};
globalThis.localStorage = ls;
globalThis.window = { addEventListener() {}, removeEventListener() {} };
globalThis.window.localStorage = ls;
Object.defineProperty(globalThis, "navigator", {
  value: { language: "en", userAgent: "node" },
  configurable: true,
  writable: true,
});
globalThis.window.navigator = globalThis.navigator;
globalThis.document = {
  documentElement: { lang: "en", dir: "ltr" },
  addEventListener() {},
  removeEventListener() {},
};
globalThis.window.document = globalThis.document;
globalThis.fetch = async (u) => {
  throw new Error("offline " + u);
};

await import("./out/lib/i18n.mjs");
const i18nMod = await import("i18next");
const i18n = i18nMod.default ?? i18nMod;
const { WeatherRadar } = await import("./out/components/WeatherRadar.mjs");

function w(probAt, pv) {
  return {
    place: { name: "Bangkok", lat: 13.7563, lon: 100.5018 },
    current: { temp: 29 },
    hourly: Array.from({ length: 6 }, (_, i) => ({
      time: new Date(Date.now() + i * 3600000).toISOString(),
      temp: 28 - i,
      precipProb: i === probAt ? pv : 5,
      precipMm: 0,
      code: i === probAt ? 61 : 0,
    })),
    daily: [],
    fetchedAt: Date.now(),
  };
}

const LANGS = ["en", "th", "ja", "ar", "de"];
let totalViolations = 0;
for (const lang of LANGS) {
  await i18n.changeLanguage(lang);
  const html = renderToStaticMarkup(
    React.createElement(WeatherRadar, {
      weather: w(0, 80),
      lat: 13.7563,
      lon: 100.5018,
      cityName: "Bangkok",
    }),
  );
  const dom = new JSDOM(
    `<!DOCTYPE html><html lang="${lang}"><body><main>${html}</main></body></html>`,
    { pretendToBeVisual: true },
  );
  const results = await axe.run(dom.window.document.body, {
    runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "best-practice"] },
  });
  totalViolations += results.violations.length;
  console.log(
    `--- ${lang}: ${results.violations.length} violations, ${results.passes.length} rule groups passed`,
  );
  for (const v of results.violations) {
    console.log(`    [${v.impact}] ${v.id}: ${v.help}`);
    for (const n of v.nodes.slice(0, 3)) console.log(`        target: ${n.target.join(" ")}`);
  }
}
console.log(`\naxe-core total violations across ${LANGS.length} languages: ${totalViolations}`);
process.exit(totalViolations === 0 ? 0 : 1);
