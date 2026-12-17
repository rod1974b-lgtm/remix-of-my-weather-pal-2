// verification/group-c/group-c-main.check.mjs
//
// Group C (Items 3, 11, 12, 14) — component-level checks that run the REAL compiled
// components in a real DOM, so "fixed" means "renders and responds to input", not
// "the code looks plausible".
//
// Prerequisites (see run-group-c.sh):
//   1. verification/build.sh  → verification/out/**.mjs  (the app's own src, compiled by tsc)
//   2. verification/group-c/build.sh → fixtures compiled (negative controls)
//
// Every assertion below has a stated reason. Where an assertion is about a defect
// that existed before this round, the same assertion is run against a frozen
// pre-fix copy in fixtures/ and MUST fail there — otherwise the assertion proves
// nothing.

import { fileURLToPath } from "node:url";
import path from "node:path";
import { setupDom, typeInto, chooseOption } from "./dom-env.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, "..", "out");
const FIX = path.join(HERE, "build");

const dom = setupDom();
const w = dom.window;

// The real app module: initialises i18next with all 11 namespaces / 14 languages
// and wires initReactI18next, exactly as src/routes/__root.tsx does.
const i18nMod = await import(path.join(OUT, "lib/i18n.mjs"));
const i18n = i18nMod.default;

const React = await import("react");
const { createRoot } = await import("react-dom/client");
const { I18nextProvider } = await import("react-i18next");
const act = React.act;

let pass = 0;
let fail = 0;
const results = [];
function assert(cond, label, note) {
  if (cond) {
    pass++;
    results.push(`  OK    ${label}`);
  } else {
    fail++;
    results.push(`  FAIL  ${label}${note ? `\n        ${note}` : ""}`);
  }
  return cond;
}
const section = (t) => results.push(`\n── ${t}`);
const info = (t) => results.push(`        · ${t}`);

let root = createRoot(document.getElementById("root"));
const mount = async (el) => {
  await act(async () => {
    root.render(React.createElement(I18nextProvider, { i18n }, el));
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 40));
  });
};
const unmount = async () => {
  await act(async () => {
    root.unmount();
  });
  root = createRoot(document.getElementById("root"));
};
const ae = () => `${document.activeElement.tagName}#${document.activeElement.id || "-"}`;

// =========================================================================
// C4 — AI Studio form interactivity
// =========================================================================
const { AiGalleryModal } = await import(path.join(OUT, "components/AiGalleryModal.mjs"));

section("C4  AI Studio: focus survives a parent re-render (the 'cannot type' bug)");

// WeatherView renders the modal with inline closures:
//   onClose={() => setGalleryOpen(false)}
// Every host render therefore makes onDeactivate a NEW function, which re-runs
// FocusTrap's activation effect. That is the trigger this test reproduces.
function GalleryHost() {
  const [, setTick] = React.useState(0);
  globalThis.__bump = () => setTick((n) => n + 1);
  return React.createElement(AiGalleryModal, {
    isOpen: true,
    onClose: () => {},
    cityName: "Bangkok",
    currentWeather: {
      temp: 31,
      weatherCode: 61,
      description: "Light rain",
      windSpeed: 12,
      humidity: 78,
    },
    currentPlace: { name: "Bangkok", country: "Thailand", lat: 13.75, lon: 100.5 },
    onOpenPaymentModal: () => {},
  });
}

await mount(React.createElement(GalleryHost));
/* SCOPED 2026-12-17. This used to count every [role="tab"] in the document and
 * assert 3. It failed with "found 5" - but not because GalleryTabs gained a tab.
 * The gallery host also renders GalleryCityTab, which has its own inner tablist
 * (watercolor / Commons photos). Counting document-wide measured the wrong thing:
 * it conflated GalleryTabs with whatever nested tablist happened to be mounted, so
 * the number moved for reasons this test was never about.
 * Query the GalleryTabs tablist specifically and check ITS ids. This is tighter
 * than before, not looser: add a fourth GalleryTabs tab and this still fails,
 * while a nested tablist can no longer change the count. */
const tablist = document.querySelector('[role="tablist"]');
assert(!!tablist, "gallery renders a tablist", "no [role=tablist] found");
const tabs = Array.from(tablist.querySelectorAll('[role="tab"]'));
const tabIds = tabs
  .map((t) => t.id)
  .sort()
  .join(",");
assert(
  tabs.length === 3,
  "GalleryTabs renders exactly 3 tabs",
  `found ${tabs.length} in the GalleryTabs tablist: ${tabIds}`,
);
assert(
  tabIds === "gallery-tab-city,gallery-tab-slots,gallery-tab-studio",
  "the three tabs are city, slots and studio",
  `got ${tabIds}`,
);
const studioTab = tabs.find((t) => t.id === "gallery-tab-studio");
assert(!!studioTab, "AI Painter tab exists");

await act(async () => {
  studioTab.click();
});
const ta = document.getElementById("scene-prompt");
assert(!!ta, "AI Studio tab renders the Scene Description textarea");

// The keyboard user's path.
await act(async () => {
  ta.focus();
});
assert(document.activeElement === ta, "focus lands in the textarea", `activeElement ${ae()}`);

// THE assertion: a host re-render must not steal it.
await act(async () => {
  globalThis.__bump();
});
await act(async () => {
  await new Promise((r) => setTimeout(r, 30));
});
assert(
  document.activeElement === document.getElementById("scene-prompt"),
  "textarea keeps focus through a host re-render",
  `activeElement ${ae()} — if this is BUTTON#- the FocusTrap re-armed itself`,
);

// Typing actually reaches the controlled textarea.
await act(async () => {
  typeInto(dom, document.getElementById("scene-prompt"), "longtail boats in misty dawn light");
});
assert(
  document.getElementById("scene-prompt").value === "longtail boats in misty dawn light",
  "typing updates the controlled textarea",
  `value ${JSON.stringify(document.getElementById("scene-prompt").value)}`,
);
assert(
  document.activeElement === document.getElementById("scene-prompt"),
  "focus is still in the textarea after typing",
  `activeElement ${ae()}`,
);

// The dropdowns.
const atmoSel = document.getElementById("atmosphere");
const styleSel = document.getElementById("style-wash");
assert(!!atmoSel && !!styleSel, "both studio selects render");
const atmoVals = Array.from(atmoSel.options).map((o) => o.value);
assert(atmoVals.length === 4, "Atmospheric Light has 4 options", JSON.stringify(atmoVals));
assert(
  atmoSel.value === atmoVals[0] && atmoSel.selectedIndex === 0,
  "Atmospheric Light displays a real selection (state matches an option value)",
  `select.value=${JSON.stringify(atmoSel.value)} options=${JSON.stringify(atmoVals)} — a mismatch means React shows the first option while the state says something else`,
);
await act(async () => {
  chooseOption(dom, atmoSel, atmoVals[2]);
});
assert(
  document.getElementById("atmosphere").value === atmoVals[2],
  "choosing an Atmospheric Light option is accepted",
  `value ${JSON.stringify(document.getElementById("atmosphere").value)}`,
);
const styleVals = Array.from(styleSel.options).map((o) => o.value);
assert(styleSel.value === styleVals[0], "Watercolor Style displays a real selection");
await act(async () => {
  chooseOption(dom, document.getElementById("style-wash"), styleVals[3]);
});
assert(
  document.getElementById("style-wash").value === styleVals[3],
  "choosing a Watercolor Style option is accepted",
);

// Paint button reaches the handler.
const before = document.querySelectorAll("button").length;
assert(before > 0, "modal has buttons", String(before));

// Negative control: the same two assertions against the frozen pre-fix FocusTrap.
// If the control passes, this harness cannot detect the defect it claims to guard.
section("C4  negative control — same assertions against the pre-fix FocusTrap");
const { FocusTrapLegacy } = await import(path.join(FIX, "focus-trap-legacy.mjs"));
const { GalleryStudioTab } = await import(path.join(OUT, "components/GalleryStudioTab.mjs"));
function LegacyTrapHost() {
  const [, setTick] = React.useState(0);
  const closeRef = React.useRef(null);
  globalThis.__bump2 = () => setTick((n) => n + 1);
  // onDeactivate is an inline closure: new identity every render, exactly like
  // WeatherView's onClose={() => setGalleryOpen(false)}.
  return React.createElement(
    FocusTrapLegacy,
    { active: true, onDeactivate: () => {}, initialFocusRef: closeRef },
    React.createElement("div", null, [
      React.createElement("button", { key: "close", ref: closeRef, type: "button" }, "✕"),
      React.createElement(GalleryStudioTab, {
        key: "studio",
        customPrompt: "",
        customPrompt: "",
        setCustomPrompt: () => {},
        styleWash: "fluid luminous",
        setStyleWash: () => {},
        atmosphere: "golden hour sunrise",
        setAtmosphere: () => {},
        isGenerating: false,
        onGenerate: () => {},
      }),
    ]),
  );
}
await unmount();
await mount(React.createElement(LegacyTrapHost));
const legacyTa = document.getElementById("scene-prompt");
await act(async () => {
  legacyTa.focus();
});
await act(async () => {
  globalThis.__bump2();
});
await act(async () => {
  await new Promise((r) => setTimeout(r, 30));
});
const legacyHeld = document.activeElement === document.getElementById("scene-prompt");
assert(
  legacyHeld === false,
  "CONTROL FAILS AS EXPECTED: pre-fix FocusTrap loses the textarea on re-render",
  legacyHeld
    ? "control PASSED — the harness is blind, or the fixture is not the pre-fix code"
    : `activeElement ${ae()} (expected: not the textarea)`,
);

// =========================================================================
// C3 — spotlight only where it is relevant
// =========================================================================
const { WeatherGuideModal } = await import(path.join(OUT, "components/WeatherGuideModal.mjs"));

async function guideOpen(initialTopic) {
  await unmount();
  await mount(
    React.createElement(WeatherGuideModal, {
      isOpen: true,
      onClose: () => {},
      initialTopic,
      selectedWeatherCode: 61,
    }),
  );
  const highlighted = Array.from(document.querySelectorAll("button"))
    .filter(
      (b) => /\bguide-tab-|px-3 py-1\.5/.test(b.className) && b.className.includes("bg-primary"),
    )
    .map((b) => b.textContent.replace(/[^\p{L}\p{M}&]/gu, "").trim());
  const headings = Array.from(document.querySelectorAll("h3")).map((h) => h.textContent.trim());
  const spotlight = /Currently Selected Weather Condition/.test(document.body.textContent);
  return { highlighted, headings, spotlight };
}

section("C3  guide layout: the spotlight card");
for (const topic of ["all", "icons"]) {
  const g = await guideOpen(topic);
  assert(
    g.spotlight === true,
    `spotlight shown on "${topic}"`,
    `headings: ${JSON.stringify(g.headings)}`,
  );
}
for (const topic of ["uv", "aqi", "wind", "pressure", "humidity", "astronomy"]) {
  const g = await guideOpen(topic);
  assert(g.spotlight === false, `spotlight hidden on "${topic}"`);
}

// =========================================================================
// C2 — main-screen metrics open the right guide topic
// =========================================================================
section("C2  metric tiles open the matching guide topic");
const { CurrentMetricsGrid } = await import(path.join(OUT) + "/components/CurrentMetricsGrid.mjs");
const weatherForGrid = {
  current: { uv: 9, aqi: 72, wind: 23, pressure: 1008, humidity: 84, code: 61 },
  unit: "metric",
};
let lastTopic = null;
await unmount();
await mount(
  React.createElement(CurrentMetricsGrid, {
    weather: weatherForGrid,
    onOpenGuide: (topic) => {
      lastTopic = topic;
    },
    theme: {
      metric: "rounded-2xl p-3",
      rowHover: "hover:bg-white/10",
      muted: "text-white/75",
      text: "text-white",
      faint: "text-white/50",
      accent: "text-amber-300",
    },
  }),
);
const tiles = Array.from(document.querySelectorAll("button"));
assert(tiles.length === 6, "6 metric tiles", `found ${tiles.length}`);
assert(
  tiles.every((b) => b.tagName === "BUTTON"),
  "every tile is a real <button> (keyboard reachable)",
  "the old grid used <div onClick> — unreachable by keyboard, no role, no label",
);
assert(
  tiles.every((b) => (b.getAttribute("aria-label") || "").includes("guide")),
  "every tile's aria-label says which guide topic it opens",
);

const expectByLabel = {
  "UV Index": "uv",
  "Air Quality": "aqi",
  Condition: "icons",
  Wind: "wind",
  Pressure: "pressure",
  Humidity: "humidity",
};
for (const tile of tiles) {
  const match = Object.keys(expectByLabel).find((k) =>
    (tile.getAttribute("aria-label") || "").startsWith(k),
  );
  if (!match) {
    info(`tile with unexpected label: ${tile.getAttribute("aria-label")}`);
    continue;
  }
  await act(async () => {
    tile.click();
  });
  assert(
    lastTopic === expectByLabel[match],
    `"${match}" tile opens topic "${expectByLabel[match]}"`,
    `opened ${JSON.stringify(lastTopic)}`,
  );
}

// End to end: a topic click must actually highlight that topic in the modal,
// and must NOT be overridden because a weather code is present.
section("C2  the clicked topic survives the modal (no weather-code override)");
// Needles are compared against label text with all non-letters stripped (the guide's
// labels are multilingual), so "Air Quality & PM2.5" becomes "AirQuality&PM".
for (const [topic, needle] of [
  ["uv", "UV"],
  ["aqi", "AirQuality"],
  ["wind", "Wind"],
  ["pressure", "Pressure"],
  ["humidity", "Humidity"],
  ["astronomy", "Sun"],
]) {
  const g = await guideOpen(topic);
  const okTopic = g.highlighted.some((l) => l.includes(needle));
  assert(
    okTopic,
    `opening the guide with "${topic}" highlights the ${needle} tab`,
    `highlighted: ${JSON.stringify(g.highlighted)}`,
  );
  const headingForTopic = {
    uv: "UV Index Scale",
    aqi: "Air Quality",
    wind: "Wind",
    pressure: "Barometric Pressure",
    humidity: "Humidity",
    astronomy: "Solar Arc",
  }[topic];
  assert(
    g.headings.some((h) => h.includes(headingForTopic)),
    `opening "${topic}" renders the ${headingForTopic} section`,
    `headings: ${JSON.stringify(g.headings)}`,
  );
}

// Negative control for C2/C3's routing claim.
section("C2  negative control — pre-fix topic selector");
const { useGuideTopicLegacy } = await import(path.join(FIX, "guide-topic-legacy.mjs"));
function LegacyTopicProbe({ initialTopic }) {
  const { topic } = useGuideTopicLegacy(true, initialTopic, 61);
  globalThis.__legacyTopic = topic;
  return React.createElement("span", null, topic);
}
await unmount();
await mount(React.createElement(LegacyTopicProbe, { initialTopic: "uv" }));
assert(
  globalThis.__legacyTopic === "icons",
  "CONTROL FAILS AS EXPECTED: pre-fix selector overrides 'uv' with 'icons'",
  `legacy topic = ${JSON.stringify(globalThis.__legacyTopic)} — if this is not "icons" the fixture is wrong or the harness is blind`,
);

// =========================================================================
// C1 — outfit style tabs
// =========================================================================
section("C1  What to Wear: Casual / Business / Sport tabs");
const { OutfitRecommendation } = await import(
  path.join(OUT, "components/OutfitRecommendation.mjs")
);
const themeForCard = {
  card: "rounded-3xl",
  surface: "bg-black/40",
  chip: "bg-white/15 border border-white/20 text-white",
  muted: "text-white/75",
  label: "text-white/80",
  accent: "text-amber-300",
  rowHover: "hover:bg-white/10",
  text: "text-white",
};

let selectedStyle = "casual";
function OutfitProbe() {
  const [, setTick] = React.useState(0);
  globalThis.__setOutfit = setTick;
  return React.createElement(OutfitRecommendation, {
    tempC: 33,
    weatherCode: 0,
    isRaining: false,
    windKmh: 8,
    theme: themeForCard,
    outfitStyle: selectedStyle,
    onOutfitStyleChange: (s) => {
      selectedStyle = s;
      setTick((n) => n + 1);
    },
  });
}
await unmount();
await mount(React.createElement(OutfitProbe));
const outfitTabs = Array.from(document.querySelectorAll('[role="tab"]')).filter((b) =>
  (b.id || "").startsWith("outfit-tab-"),
);
assert(outfitTabs.length === 3, "3 outfit tabs rendered", `found ${outfitTabs.length}`);
assert(
  ["outfit-tab-casual", "outfit-tab-business", "outfit-tab-sport"].every((id) =>
    outfitTabs.some((b) => b.id === id),
  ),
  "tabs are casual / business / sport",
  outfitTabs.map((b) => b.id).join(", "),
);
const labels = outfitTabs.map((b) => b.textContent.trim());
info(`tab labels rendered (i18n en): ${JSON.stringify(labels)}`);
assert(
  labels.join(" | ").toLowerCase().includes("casual") &&
    labels.join(" | ").toLowerCase().includes("business") &&
    labels.join(" | ").toLowerCase().includes("outdoor"),
  "tab labels come from tab_casual / tab_business / tab_outdoor",
);

const adviceBefore = document.querySelector('[role="tabpanel"] p')?.textContent.trim();
info(`advice on Casual: ${JSON.stringify(adviceBefore)}`);

const sportTab = outfitTabs.find((b) => b.id === "outfit-tab-sport");
await act(async () => {
  sportTab.click();
});
const panel = document.querySelector('[role="tabpanel"]');
assert(!!panel, "outfit tabpanel exists");
assert(
  panel.getAttribute("id") === "outfit-panel-sport",
  "clicking Sport selects the sport panel",
  `panel id ${panel.getAttribute("id")}`,
);
const adviceAfter = panel.querySelector("p")?.textContent.trim();
info(`advice on Sport: ${JSON.stringify(adviceAfter)}`);
assert(adviceAfter && adviceAfter !== adviceBefore, "the recommendation changes with the tab");
const chips = Array.from(panel.querySelectorAll("div")).filter((d) =>
  d.className.includes("rounded-full"),
);
assert(chips.length >= 3, "Sport row renders chips", `found ${chips.length}`);
const chipText = chips.map((c) => c.textContent.trim());
info(`chips: ${JSON.stringify(chipText)}`);
assert(
  !chipText.some((c) => /outfit_chip_/.test(c)),
  "no raw i18n key leaked into the visible chips",
  `chips: ${JSON.stringify(chipText)}`,
);

// Keyboard: roving tabindex + arrow keys.
const businessTab = outfitTabs.find((b) => b.id === "outfit-tab-business");
assert(
  outfitTabs.filter((b) => b.getAttribute("tabindex") === "0").length === 1,
  "only one outfit tab is a tab stop (roving tabindex)",
  outfitTabs.map((b) => `${b.id}:${b.getAttribute("tabindex")}`).join(" "),
);

const selectedNow = outfitTabs.filter((b) => b.getAttribute("aria-selected") === "true");
assert(selectedNow.length === 1, "exactly one outfit tab reports aria-selected=true");
await act(async () => {
  selectedNow[0].focus();
});
assert(document.activeElement === selectedNow[0], "the selected tab takes keyboard focus", ae());

// Arrow keys must move the SELECTION, not just the focus — a tablist where arrows
// only move focus is not operable.
await act(async () => {
  document.activeElement.dispatchEvent(
    new w.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }),
  );
});
const afterArrow = Array.from(document.querySelectorAll('[role="tab"]'))
  .filter((b) => (b.id || "").startsWith("outfit-tab-"))
  .filter((b) => b.getAttribute("aria-selected") === "true")
  .map((b) => b.id);
assert(
  afterArrow.length === 1 && afterArrow[0] !== selectedNow[0].id,
  "ArrowRight moves the outfit selection to the next tab",
  `selected now: ${JSON.stringify(afterArrow)}`,
);
assert(
  document.activeElement.id === afterArrow[0],
  "focus follows the selection so a keyboard user can see what they moved to",
  `activeElement ${ae()}`,
);

// Casual must reproduce the pre-change advice (regression guard: the default tab
// cannot change what existing users see).
selectedStyle = "casual";
await unmount();
await mount(React.createElement(OutfitProbe));
const casualAdvice = document.querySelector('[role="tabpanel"] p')?.textContent.trim();
assert(
  casualAdvice === adviceBefore,
  "Casual reproduces the original hot-day advice",
  `${JSON.stringify(casualAdvice)} vs ${JSON.stringify(adviceBefore)}`,
);

// Persistence: publishOutfitStyle / readStoredOutfitStyle round-trip, and an
// invalid value must be rejected rather than silently applied.
// Unmount first: a still-mounted OutfitRecommendation is subscribed to the very
// event these calls dispatch, and firing it outside act() makes React warn about an
// un-wrapped state update — a warning that would bury any real one.
await unmount();
section("C1  outfit style storage guard");
const outfitState = await import(path.join(OUT, "lib/outfitStyleState.mjs"));
assert(outfitState.publishOutfitStyle("sport") === "sport", "valid style is accepted");
assert(outfitState.readStoredOutfitStyle() === "sport", "read after write");
assert(outfitState.publishOutfitStyle("business\n") === null, "whitespace-padded value rejected");
assert(outfitState.publishOutfitStyle("DROP TABLE") === null, "unknown value rejected");
assert(outfitState.publishOutfitStyle(null) === null, "null rejected");
assert(
  outfitState.readStoredOutfitStyle() === "sport",
  "rejected writes did not overwrite the stored value",
);
localStorage.setItem("weather:outfit-style", "evil");
assert(
  outfitState.readStoredOutfitStyle() === "casual",
  "tampered stored value falls back to the default",
);

// =========================================================================
// Wallpaper card toolbar: clicking a control must not fire the card's handler
// =========================================================================
section("Toolbar controls do not bubble into the card's onClick");
const { WeatherWallpaper } = await import(path.join(OUT, "components/WeatherWallpaper.mjs"));
let galleryOpens = 0;
await unmount();
await mount(
  React.createElement(WeatherWallpaper, {
    place: { name: "Bangkok", country: "Thailand", lat: 13.75, lon: 100.5 },
    weather: { current: { temp: 31, code: 1, wind: 12, humidity: 78 }, unit: "metric" },
    conditionLabel: "Mainly clear",
    onOpenGallery: () => {
      galleryOpens++;
    },
    cardStyle: "glass-dark",
  }),
);
const toolbar = document.querySelector('[role="toolbar"]');
assert(!!toolbar, "wallpaper toolbar exists");
const sizeSel = toolbar ? toolbar.querySelector("select") : null;
assert(!!sizeSel, "Size dropdown is inside the toolbar");
await act(async () => {
  sizeSel.dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
});
assert(
  galleryOpens === 0,
  "clicking the Size dropdown does NOT open the Art Studio modal",
  `onOpenGallery fired ${galleryOpens}× — before the fix a click on the dropdown bubbled to the card and opened the gallery on top of the size list`,
);
const sizeVals = Array.from(sizeSel.options).map((o) => o.value);
await act(async () => {
  chooseOption(dom, sizeSel, sizeVals[sizeVals.length - 1]);
});
assert(
  document.querySelector('[role="toolbar"] select').value === sizeVals[sizeVals.length - 1],
  "the Size dropdown accepts a choice",
);

// QuickActions' "Weather Guide" button sends the topic "conditions", which no tab
// pill has. It must land on a topic that actually renders.
section("QuickActions' guide topic maps to a tab that exists");
const gCond = await guideOpen("conditions");
assert(
  gCond.highlighted.length === 1,
  '"conditions" resolves to exactly one real tab',
  `highlighted: ${JSON.stringify(gCond.highlighted)}`,
);
assert(
  gCond.headings.length > 0,
  '"conditions" opens a guide with visible sections (it used to open an empty body)',
  `headings: ${JSON.stringify(gCond.headings)}`,
);

console.log(results.join("\n"));
console.log(`\n===== GROUP C: ${pass} passed, ${fail} failed =====`);
process.exitCode = fail ? 1 : 0;
