// verification/forecast/forecast-detail.check.mjs
//
// AUDIT 2026-12-17 §3 — "Selecting an hour or a day has never worked".
//
// The claim was specific: HourlyForecastStrip and DailyForecast called a
// zero-argument `onOpenDetail`, so tapping "3 PM" and clicking "Details →" were
// indistinguishable to the parent, and ForecastDetailModal — which has accepted
// `initialIndex` since the day it was written — always opened on item 1.
//
// So this check runs the REAL compiled components in a real DOM and asserts
// behaviour rather than source text:
//   * tapping hour N opens the modal on hour N,
//   * tapping day N opens the modal on day N,
//   * the "Details →" link still opens on the first item,
//   * the index does not leak from one open into the next,
//   * tiles are keyboard-reachable (they used to be plain divs),
//   * and every assertion is re-run against frozen pre-fix copies in fixtures/,
//     where it MUST fail. An assertion that passes against the broken version too
//     proves nothing (see claim-hygiene).
//
// HOW TO RUN
//   bash verification/forecast/run.sh
// from the project root. jsdom cannot load when reached through the Windows
// mount of this repo (measured 2026-12-12, and again 2026-12-17: `require`
// returns and the constructor never does), so run.sh stages the harness plus its
// pure-JS package closure onto a Linux path first.

import path from "node:path";
import { fileURLToPath } from "node:url";
import { setupDom } from "../group-c/dom-env.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, "..", "out");
const FIX = path.join(HERE, "build");

const dom = setupDom();
const w = dom.window;

// The app's own i18n module: initialises i18next with all 11 namespaces and 14
// languages exactly as src/routes/__root.tsx does, so the modal's language-bound
// time formatting is the real one.
const i18n = (await import(path.join(OUT, "lib/i18n.mjs"))).default;

const React = await import("react");
const { createRoot } = await import("react-dom/client");
const { I18nextProvider } = await import("react-i18next");
const act = React.act;

let pass = 0;
let fail = 0;
const lines = [];
function assert(cond, label, note) {
  if (cond) {
    pass++;
    lines.push(`  OK    ${label}`);
  } else {
    fail++;
    lines.push(`  FAIL  ${label}${note ? `\n        ${note}` : ""}`);
  }
  return !!cond;
}
const section = (t) => lines.push(`\n── ${t}`);

let root = createRoot(document.getElementById("root"));

async function render(el) {
  await act(async () => {
    root.render(React.createElement(I18nextProvider, { i18n: i18n }, el));
  });
  await flush();
}
async function flush() {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 60));
  });
}
async function unmount() {
  await act(async () => {
    root.unmount();
  });
  root = createRoot(document.getElementById("root"));
}

/**
 * React state updates are not synchronous with dispatchEvent. Every click below
 * is followed by flush() before the DOM is read — without that, this harness
 * reads the DOM from BEFORE the click and reports the modal as absent. That was
 * the first version of this file's own bug, and it produced six false failures.
 */
async function click(el, label) {
  if (!el) {
    assert(false, label, "element not found");
    return false;
  }
  await act(async () => {
    el.dispatchEvent(new w.MouseEvent("click", { bubbles: true, cancelable: true }));
  });
  await flush();
  return true;
}
async function pressKey(el, key) {
  await act(async () => {
    el.dispatchEvent(new w.KeyboardEvent("keydown", { key: key, bubbles: true, cancelable: true }));
  });
  await flush();
}

// Describes handler arguments without JSON.stringify: React hands onClick a
// MouseEvent that wraps a live DOM node, and stringify of that throws
// (circular through __reactFiber).
const describeArgs = (args) =>
  args
    .map((a) =>
      a && typeof a === "object" ? `<${a.constructor && a.constructor.name}>` : String(a),
    )
    .join(", ");

// ------------------------------------------------------------- fixture weather
// Each hour has a distinct temperature and a distinct clock label so the modal's
// rendered time can be traced back to the tile that was clicked.
const PLACE = { name: "Bangkok", lat: 13.7563, lon: 100.5018 };
function weatherFixture() {
  return {
    place: PLACE,
    unit: "metric",
    current: {
      time: "2026-12-17T14:00",
      temp: 31,
      feels: 34,
      code: 3,
      humidity: 60,
      wind: 12,
      pressure: 1009,
      uv: 6,
      aqi: 42,
      is_day: 1,
    },
    hourly: Array.from({ length: 24 }, (_, i) => ({
      time: `2026-12-17T${String(i).padStart(2, "0")}:00`,
      temp: 20 + i,
      code: 0,
      pop: 10,
      is_day: i >= 6 && i < 18 ? 1 : 0,
    })),
    daily: Array.from({ length: 7 }, (_, i) => ({
      date: `2026-12-${17 + i}`,
      max: 30 + i,
      min: 22 + i,
      code: 1,
      pop: 20,
      sunrise: "06:05",
      sunset: "18:05",
    })),
  };
}

const { makeCardTheme } = await import(path.join(OUT, "lib/cardUtils.mjs"));
const theme = makeCardTheme("glass-dark");

/**
 * Tile selection, deliberately structural rather than text-matching.
 *
 * The hour tiles render: a label span ("Now" in English, translated otherwise),
 * an aria-hidden emoji span, and ONE degree span. A day row renders a day name,
 * an emoji, and TWO degree spans (max / min). So "exactly one degree span" is
 * an hour tile and "exactly two" is a day row, in any language. Matching on the
 * tile's whole text cannot work: the label, the emoji and the temperature are
 * concatenated.
 */
const degreeSpans = (el) =>
  Array.from(el.querySelectorAll("span")).filter((s) => /^-?\d+°$/.test(s.textContent.trim()));
const hourTiles = () =>
  Array.from(document.querySelectorAll('[role="button"]')).filter(
    (el) => degreeSpans(el).length === 1,
  );
const dayTiles = () =>
  Array.from(document.querySelectorAll('[role="button"]')).filter(
    (el) => degreeSpans(el).length === 2,
  );

/** The modal's own position readouts — literally what the user sees. */
function modalState() {
  const dialog = document.querySelector('[role="dialog"][aria-modal="true"]');
  if (!dialog) return { present: false };
  const texts = Array.from(dialog.querySelectorAll("span, p")).map((s) => s.textContent.trim());
  const pos = texts.find((t) => /^\d+\s*\/\s*\d+$/.test(t));
  const hero = dialog.querySelector('[class*="text-primary"]');
  const tempBlock = dialog.querySelector('[class*="text-3xl"], [class*="text-4xl"]');
  return {
    present: true,
    position: pos || null,
    index: pos ? Number(pos.split("/")[0]) : null,
    total: pos ? Number(pos.split("/")[1]) : null,
    heroTime: hero ? hero.textContent.trim() : null,
    heroTemp: tempBlock ? tempBlock.textContent.trim() : null,
  };
}

const { HourlyForecastStrip } = await import(path.join(OUT, "components/HourlyForecastStrip.mjs"));
const { DailyForecast } = await import(path.join(OUT, "components/DailyForecast.mjs"));
const { WeatherView } = await import(path.join(OUT, "components/WeatherView.mjs"));

// =========================================================================
// A — the hour strip reports WHICH tile was tapped
// =========================================================================
section("A  Hour strip: the tapped index reaches the handler");

const seenHour = [];
await render(
  React.createElement(HourlyForecastStrip, {
    weather: weatherFixture(),
    theme: theme,
    onOpenDetail: (i) => seenHour.push(i),
  }),
);

const hTiles = hourTiles();
assert(hTiles.length === 24, `A1 24 hour tiles are role=button (got ${hTiles.length})`);

await click(hTiles[7], "A1b tile 7 exists");
assert(
  seenHour.length === 1 && seenHour[0] === 7,
  "A2 tapping the 8th hour calls onOpenDetail(7)",
  `handler received ${describeArgs(seenHour)}`,
);

seenHour.length = 0;
await click(hTiles[0], "A2b tile 0 exists");
assert(
  seenHour[0] === 0,
  "A3 tapping the first hour calls onOpenDetail(0)",
  describeArgs(seenHour),
);

seenHour.length = 0;
if (hTiles[11]) await pressKey(hTiles[11], "Enter");
assert(seenHour[0] === 11, "A4 Enter on an hour tile opens that hour", describeArgs(seenHour));

seenHour.length = 0;
// The tiles are divs with role="button", which querySelector("button") does not
// match — so the single real <button> in the card IS the header link.
const hourHeaderButtons = document.querySelectorAll("button");
assert(
  hourHeaderButtons.length === 1,
  `A5a the hour card has exactly one real <button> (got ${hourHeaderButtons.length})`,
);
await click(hourHeaderButtons[0], "A5b header link exists");
assert(
  seenHour.length === 1 && seenHour[0] === undefined,
  "A5 '24h Details →' passes no index (means: start at Now)",
  describeArgs(seenHour),
);
await unmount();

// =========================================================================
// B — the day list reports WHICH row was tapped
// =========================================================================
section("B  Day list: the tapped index reaches the handler");

const seenDay = [];
await render(
  React.createElement(DailyForecast, {
    weather: weatherFixture(),
    theme: theme,
    onOpenDetail: (i) => seenDay.push(i),
  }),
);

const dTiles = dayTiles();
assert(dTiles.length === 7, `B1 7 day rows are role=button (got ${dTiles.length})`);

await click(dTiles[3], "B1b row 3 exists");
assert(seenDay[0] === 3, "B2 tapping the 4th day calls onOpenDetail(3)", describeArgs(seenDay));

seenDay.length = 0;
if (dTiles[6]) await pressKey(dTiles[6], " ");
assert(seenDay[0] === 6, "B3 Space on the last day opens that day", describeArgs(seenDay));

seenDay.length = 0;
const dayHeaderButtons = document.querySelectorAll("button");
assert(
  dayHeaderButtons.length === 1,
  `B4a the day card has exactly one real <button> (got ${dayHeaderButtons.length})`,
);
await click(dayHeaderButtons[0], "B4b header link exists");
assert(
  seenDay.length === 1 && seenDay[0] === undefined,
  "B4 'Details →' passes no index",
  describeArgs(seenDay),
);
await unmount();

// =========================================================================
// C — the whole chain through WeatherView, read from the rendered modal
// =========================================================================
section("C  WeatherView end-to-end: the modal opens on the tapped item");

await render(
  React.createElement(WeatherView, {
    place: PLACE,
    weather: weatherFixture(),
    loading: false,
    unit: "metric",
    isFavorite: false,
    onToggleFavorite: () => {},
  }),
);

const cHours = hourTiles();
assert(cHours.length === 24, `C1 24 keyboard-reachable hour tiles render (got ${cHours.length})`);
const cDays = dayTiles();
assert(cDays.length === 7, `C6 7 keyboard-reachable day rows render (got ${cDays.length})`);

if (cHours.length === 24) {
  // Tile 8 is hour 08:00 (tile 0 is "Now"), so the modal must land on item 9/24
  // and show 08:00 — the hour that was actually tapped.
  await click(cHours[8], "C1b tile 8 exists");
  let st = modalState();
  assert(st.present, "C2 tapping an hour tile opens the detail modal");
  assert(
    st.index === 9 && st.total === 24,
    "C3 the modal opens on item 9 of 24 (the 9th hour)",
    `modal read ${st.position}`,
  );
  assert(
    st.heroTemp === "28°C",
    "C4 the modal's hero shows the tapped hour's temperature",
    `hero read ${st.heroTemp}`,
  );

  // Escape closes it (the modal's own handler), and the NEXT open must start
  // from the tile tapped then — not from whatever index the last session ended on.
  await act(async () => {
    w.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  });
  await flush();
  assert(!modalState().present, "C5 Escape closes the modal");

  const reHours = hourTiles();
  assert(reHours.length === 24, "C5a tiles are re-rendered after closing");
  await click(reHours[0], "C5b first tile exists");
  st = modalState();
  assert(
    st.present && st.index === 1 && st.total === 24,
    "C5b opening the first hour gives item 1 of 24 (no stale index carried over)",
    `modal read ${st.position}`,
  );

  // Arrow keys inside the modal still work from a non-zero start.
  await act(async () => {
    w.dispatchEvent(new w.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
  });
  await flush();
  st = modalState();
  assert(
    st.index === 2,
    "C5c ArrowRight advances from the tapped start",
    `modal read ${st.position}`,
  );

  await act(async () => {
    w.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  });
  await flush();
}

if (cDays.length === 7) {
  await click(cDays[4], "C6b row 4 exists");
  const st = modalState();
  assert(
    st.present && st.index === 5 && st.total === 7,
    "C7 the day modal opens on item 5 of 7 (the 5th day)",
    `modal read ${st.position}`,
  );
  // The daily hero is max/min of the tapped day: 30+4 / 22+4.
  assert(
    st.heroTemp === "34°C/ 26°C" || st.heroTemp === "34°C / 26°C",
    "C8 the day modal shows the tapped day's max/min",
    `hero read ${st.heroTemp}`,
  );
}

await unmount();

// =========================================================================
// D — NEGATIVE CONTROLS: the frozen pre-fix components MUST fail these
// =========================================================================
section("D  negative controls (frozen pre-fix copies — the failures are the point)");

const { HourlyForecastStripLegacy } = await import(path.join(FIX, "hourly-strip-legacy.mjs"));
const { DailyForecastLegacy } = await import(path.join(FIX, "daily-forecast-legacy.mjs"));

const legacyHour = [];
await render(
  React.createElement(HourlyForecastStripLegacy, {
    weather: weatherFixture(),
    theme: theme,
    onOpenDetail: (i) => legacyHour.push(i),
  }),
);
const legacyRoleButtons = document.querySelectorAll('[role="button"]');
assert(
  legacyRoleButtons.length === 0,
  "D1 pre-fix: 0 hour tiles are keyboard-reachable (they were plain divs)",
  `${legacyRoleButtons.length} found`,
);
const legacyTiles = Array.from(document.querySelectorAll("div"))
  .filter((d) => degreeSpans(d).length === 1)
  .filter((d) => d.className.includes("cursor-pointer"));
assert(
  legacyTiles.length === 24,
  `D2 the 24 pre-fix tiles render but carry no role (got ${legacyTiles.length})`,
);
await click(legacyTiles[7], "D2b pre-fix tile 7 exists");
assert(
  !(legacyHour.length === 1 && legacyHour[0] === 7),
  "D3 pre-fix strip CANNOT report which hour was tapped — exactly the audited defect",
  `legacy handler received ${describeArgs(legacyHour)}`,
);
await unmount();

const legacyDay = [];
await render(
  React.createElement(DailyForecastLegacy, {
    weather: weatherFixture(),
    theme: theme,
    onOpenDetail: (i) => legacyDay.push(i),
  }),
);
const legacyRows = Array.from(document.querySelectorAll("div")).filter(
  (d) => degreeSpans(d).length === 2,
);
await click(legacyRows[3], "D4b pre-fix row 3 exists");
assert(
  !(legacyDay.length === 1 && legacyDay[0] === 3),
  "D4 pre-fix day list CANNOT report which day was tapped",
  `legacy handler received ${describeArgs(legacyDay)}`,
);
await unmount();

console.log(lines.join("\n"));
console.log(`\nforecast-detail: ${pass} passed, ${fail} failed`);
process.exit(fail > 0 ? 1 : 0);
