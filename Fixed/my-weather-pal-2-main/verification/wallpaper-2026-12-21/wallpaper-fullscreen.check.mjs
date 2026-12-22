// verification/wallpaper-2026-12-21/wallpaper-fullscreen.check.mjs
//
// Item 4 — "WALLPAPER NOT FULL-SCREEN".
//
// Runs the REAL compiled components in a real DOM (jsdom), and the REAL styles.css
// through postcss, so "fixed" means "renders and responds to input", not "the code
// looks plausible".
//
// WHAT WAS ACTUALLY WRONG (measured before writing any of this)
//   The full-screen layer was never missing. src/styles.css `.app-wallpaper` is
//   `position: fixed; inset: 0` and src/routes/index.tsx has rendered it behind the
//   page since the P3 round. What made the wallpaper look bounded is that
//   WeatherWallpaper.tsx COVERED it: SIZE_CONFIG gave the artwork row
//   `h-24 sm:h-28` / `h-36 sm:h-40` / `h-48 sm:h-56`, i.e. 96/144/192 px on a phone
//   whose reading column (`main.max-w-md`) spans the full 360 px width — so the only
//   wallpaper visible was a 192 px band, and "Set Wallpaper" appeared to paint a card.
//   Two secondary defects found while measuring:
//     - The size was `useState("medium")`, component-local: it reset on every mount.
//     - Nothing could UNDO an applied wallpaper except AppMenu -> Clear Cache, which
//       also drops the forecast cache and map tiles.
//
// EVERY assertion has a stated reason, and every item-4 assertion is ALSO run
// against fixtures/wallpaper-legacy.tsx (the pre-fix card, frozen from the ROOT tree)
// where it MUST fail. An assertion that passes against the broken copy is decoration.
//
// Run: bash verification/wallpaper-2026-12-21/run.sh

import { fileURLToPath } from "node:url";
import path from "node:path";
import { readFileSync } from "node:fs";
import postcss from "postcss";
import { setupDom, chooseOption } from "../group-c/dom-env.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, "..", "out"); // verification/build.sh output (the app's own src)
const FIX = path.join(HERE, "build"); // compiled fixtures
const PROJ = path.resolve(HERE, "..", "..");

const dom = setupDom();
const w = dom.window;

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
  await act(async () => root.render(null));
};

const PLACE = { name: "Bangkok", country: "Thailand", lat: 13.75, lon: 100.5 };
const WEATHER = { current: { temp: 31, code: 1, wind: 12, humidity: 78 }, unit: "metric" };

// ============================================================================
// 1. styles.css — the preview heights, parsed (not grepped)
// ============================================================================
section("styles.css defines viewport-relative preview heights");

const cssPath = path.join(PROJ, "src", "styles.css");
const root_ = postcss.parse(readFileSync(cssPath, "utf8"), { from: cssPath });

/**
 * All declarations of a selector, from EVERY matching rule, in document order, each
 * tagged with whether it sits inside an @media block.
 *
 * The first draft kept only the last match, so for .wp-preview-compact it reported
 * the `@media (min-width: 640px)` pair (24vh/24dvh) and silently dropped the base
 * pair (28vh/28dvh) — a checker that looks at one of two rules and calls that the
 * rule's content.
 *
 * The media test walks the ancestor chain for an AtRule named "media". It cannot use
 * `rule.parent.atRule`: in postcss 8.5.34 that property does not exist (measured —
 * `typeof rule.parent.atRule === "undefined"`), and the rules here sit under BOTH
 * `@layer components` and `@media`, so parent.type alone is not enough either.
 */
function declsOf(selector) {
  const out = [];
  root_.walkRules((r) => {
    if (r.selector !== selector) return;
    let inMedia = false;
    for (let p = r.parent; p; p = p.parent) {
      if (p.type === "atrule" && p.name === "media") {
        inMedia = true;
        break;
      }
    }
    r.walkDecls((d) => out.push({ prop: d.prop, value: d.value, inMedia }));
  });
  return out;
}

/**
 * Does this length value use the vh unit?
 *
 * NOT `/\bvh\b/`. `\b` is a word boundary, digits are word characters, so `\bvh\b`
 * matches " 52vh" only if something non-word precedes it — it does not match "24vh"
 * or "calc(100vh - 7rem)" at all, and the first version of this check therefore
 * failed correct CSS. Requiring a non-letter immediately before "vh" is what
 * distinguishes the vh unit from the dvh unit (in "24dvh" the preceding character
 * is the letter d).
 */
function usesVh(value) {
  return /[^a-z]vh\b/i.test(value) || /^[0-9.]+vh\b/i.test(value);
}
function usesDvh(value) {
  return /dvh\b/i.test(value);
}

const SIZES = ["wp-preview-compact", "wp-preview-tall", "wp-preview-full"];
for (const cls of SIZES) {
  const d = declsOf(`.${cls}`);
  assert(d.length > 0, `.${cls} rule exists in src/styles.css`);
  const heights = d.filter((x) => x.prop === "height").map((x) => x.value);
  // Progressive enhancement, the same pattern .app-wallpaper replaced
  // background-attachment with: declare vh, then override with dvh. A browser that
  // does not understand dvh keeps the vh line instead of losing the height entirely.
  assert(
    heights.length >= 2 &&
      usesVh(heights[0]) &&
      !usesDvh(heights[0]) &&
      usesDvh(heights[heights.length - 1]),
    `.${cls} declares vh first, then a dvh override (got ${JSON.stringify(heights)})`,
  );
  // The guard above must not be decoration: prove it rejects a dvh-only height and a
  // vh-only height, which are the two ways this fix could be written wrong.
  assert(
    !(usesVh("52dvh") && !usesDvh("52dvh")),
    "control: a dvh-only declaration is rejected by the vh-then-dvh matcher",
  );
  assert(
    !usesDvh("52vh"),
    "control: a vh-only declaration is rejected by the vh-then-dvh matcher",
  );
  assert(usesVh("calc(100vh - 7rem)"), "control: the matcher sees vh INSIDE calc()");

  // compact and tall need a base height AND a ≥640px override: the component renders
  // one class, so a phone-only height would fill a 1200px-tall monitor and push the
  // forecast below the fold. `full` is deliberately exempt — its whole meaning is "the
  // viewport minus the header", which is correct at every width, so an override would
  // contradict the setting rather than refine it. That exemption is asserted too, so
  // it is a stated design decision and not an oversight in the loop.
  const inMedia = d.some((x) => x.inMedia);
  const outsideMedia = d.some((x) => !x.inMedia);
  // The two branches below together prove the @media walk is discriminating: it must
  // report media-tagged declarations for compact/tall and NONE for .wp-preview-full.
  // If the walk always returned true (or always false), one of the two assertions
  // fails, which is why the exemption is asserted rather than skipped.
  if (cls === "wp-preview-full") {
    assert(
      outsideMedia && !inMedia,
      ".wp-preview-full is viewport-relative at every width, by design (no media override)",
    );
  } else {
    assert(
      inMedia && outsideMedia,
      `.${cls} has a base height AND a ≥640px override (base=${outsideMedia}, media=${inMedia})`,
    );
  }
}

const fullHeights = declsOf(".wp-preview-full")
  .filter((x) => x.prop === "height")
  .map((x) => x.value);
assert(
  fullHeights.some((v) => /100dvh/.test(v)),
  `.wp-preview-full measures the viewport (got ${JSON.stringify(fullHeights)}) — "full" means the screen, not a taller box`,
);

// The OLD heights must be gone from the component. Grep would also match the long
// header comment that explains the fix, so strip comments first (same trick as
// verification/pwa/ios-background.check.mjs).
const stripComments = (text) =>
  text
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((l) => l.replace(/\/\/.*$/, ""))
    .join("\n");

const cardSrc = stripComments(readFileSync(path.join(PROJ, "src", "components", "WeatherWallpaper.tsx"), "utf8"));
const oldHeights = ["h-24", "h-36", "h-48", "sm:h-28", "sm:h-40", "sm:h-56"].filter((c) =>
  cardSrc.includes(c),
);
assert(
  oldHeights.length === 0,
  `no fixed h-24/h-36/h-48 artwork heights remain in WeatherWallpaper.tsx${oldHeights.length ? "\n      still present: " + oldHeights.join(", ") : ""}`,
);
assert(
  /wp-preview-/.test(cardSrc),
  "WeatherWallpaper.tsx actually CONSUMES the .wp-preview-* classes (a CSS rule nothing imports is not a fix)",
);

// ============================================================================
// 2. The rendered card — DOM shape
// ============================================================================
section("Rendered card: full-bleed, viewport-sized artwork row");

const { WeatherWallpaper } = await import(path.join(OUT, "components/WeatherWallpaper.mjs"));

let galleryOpens = 0;
const openGallery = () => {
  galleryOpens++;
};

await unmount();
await mount(
  React.createElement(WeatherWallpaper, {
    place: PLACE,
    weather: WEATHER,
    conditionLabel: "Mainly clear",
    customBgUrl: "/backgrounds/vibrant/storm.jpg",
    onOpenGallery: openGallery,
    cardStyle: "glass-dark",
    wallpaperOnScreen: true,
  }),
);

const wrapper = document.querySelector('[role="toolbar"]')?.parentElement?.parentElement;
assert(!!wrapper, "card wrapper element found");
assert(
  wrapper && /-mx-4/.test(wrapper.className) && /-mr-5/.test(wrapper.className),
  "wrapper cancels main's px-4 / pr-5 padding (full-bleed on a phone)",
  `wrapper className = ${wrapper ? wrapper.className : "none"}`,
);

const artRow = wrapper?.querySelector('[role="toolbar"]')?.nextElementSibling;
assert(!!artRow, "artwork row exists");
const artClass = artRow ? artRow.className : "";
assert(
  /wp-preview-tall/.test(artClass),
  `default preview is .wp-preview-tall (got "${artClass}") — the persisted default, not a 144px band`,
);
assert(
  !/rounded-2xl/.test(artClass),
  "artwork row is not a rounded inner box any more",
);

// Below `sm` the shell loses its rounding and its 12px padding.
const shell = wrapper?.firstElementChild;
assert(
  shell && /rounded-none/.test(shell.className) && /\bp-0\b/.test(shell.className),
  "shell is unrounded and unpadded at phone widths (that box is what read as 'a card')",
  `shell className = ${shell ? shell.className : "none"}`,
);

// Group C's fix must still hold: a toolbar click must not open the gallery modal.
const toolbar = document.querySelector('[role="toolbar"]');
const sizeSel = toolbar?.querySelector("select");
assert(!!sizeSel, "Size control exists inside the toolbar");
galleryOpens = 0;
await act(async () => {
  sizeSel.dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
});
assert(
  galleryOpens === 0,
  "clicking the Size control does NOT open the gallery modal (Group C's stopPropagation still holds)",
  `onOpenGallery fired ${galleryOpens}×`,
);

// ============================================================================
// 3. The picker means SCREEN coverage, and it persists
// ============================================================================
section("Size control: new vocabulary + persisted across remounts");

const optionVals = Array.from(sizeSel.options).map((o) => o.value);
assert(
  JSON.stringify(optionVals) === JSON.stringify(["compact", "tall", "full"]),
  `options are compact/tall/full (got ${JSON.stringify(optionVals)}) — the control now chooses screen coverage, not box height`,
);

await act(async () => {
  chooseOption(dom, sizeSel, "full");
});
assert(
  document.querySelector('[role="toolbar"]').querySelector("select").value === "full",
  "the control accepts a choice",
);
assert(
  /wp-preview-full/.test(document.querySelector('[role="toolbar"]').nextElementSibling.className),
  "choosing 'full' re-renders the artwork row at the viewport height",
);
assert(
  w.localStorage.getItem("weather:wallpaper-preview-size") === "full",
  "the choice is WRITTEN to storage (it used to be component state, gone on the next mount)",
  `stored = ${JSON.stringify(w.localStorage.getItem("weather:wallpaper-preview-size"))}`,
);

// Remount: the stored choice must drive the first render.
await unmount();
await mount(
  React.createElement(WeatherWallpaper, {
    place: PLACE,
    weather: WEATHER,
    conditionLabel: "Mainly clear",
    customBgUrl: "/backgrounds/vibrant/storm.jpg",
    onOpenGallery: openGallery,
    cardStyle: "glass-dark",
    wallpaperOnScreen: true,
  }),
);
const remountedArt = document.querySelector('[role="toolbar"]').nextElementSibling;
assert(
  /wp-preview-full/.test(remountedArt.className),
  "after a remount the card is still 'full' (persisted) — the defect was that it reset to medium",
  `remounted className = ${remountedArt.className}`,
);

// Tampered storage must not produce a nonsense height.
w.localStorage.setItem("weather:wallpaper-preview-size", "DROP TABLE");
await unmount();
await mount(
  React.createElement(WeatherWallpaper, {
    place: PLACE,
    weather: WEATHER,
    conditionLabel: "Mainly clear",
    customBgUrl: "/backgrounds/vibrant/storm.jpg",
    onOpenGallery: openGallery,
    cardStyle: "glass-dark",
    wallpaperOnScreen: true,
  }),
);
const guardedArt = document.querySelector('[role="toolbar"]').nextElementSibling;
assert(
  /wp-preview-tall/.test(guardedArt.className),
  "a tampered stored size falls back to the default rather than rendering nothing",
  `className after tamper = ${guardedArt.className}`,
);

// A legacy stored spelling ("large") must survive the rename.
w.localStorage.setItem("weather:wallpaper-preview-size", "large");
await unmount();
await mount(
  React.createElement(WeatherWallpaper, {
    place: PLACE,
    weather: WEATHER,
    conditionLabel: "Mainly clear",
    customBgUrl: "/backgrounds/vibrant/storm.jpg",
    onOpenGallery: openGallery,
    cardStyle: "glass-dark",
    wallpaperOnScreen: true,
  }),
);
assert(
  /wp-preview-full/.test(document.querySelector('[role="toolbar"]').nextElementSibling.className),
  "an existing user's stored 'large' maps to 'full' instead of silently resetting",
);

// ============================================================================
// 4. Remove — undo an applied wallpaper
// ============================================================================
section("Remove control: present only when applied, and it actually clears storage");

const appliedCard = document.querySelector('[role="toolbar"]');
const removeBtn = Array.from(appliedCard.querySelectorAll("button")).find((b) =>
  (b.getAttribute("title") || "").length > 0 && b.textContent.includes("✕"),
);
assert(!!removeBtn, "Remove (✕) control is rendered when a wallpaper is applied");

const wpStore = await import(path.join(OUT, "lib/wallpaperStorage.mjs"));
const wpState = await import(path.join(OUT, "lib/wallpaperState.mjs"));

// Apply something real first, so "remove" is tested against something removable.
const SAFE = "/backgrounds/vibrant/storm.jpg";
await wpStore.applyCustomWallpaper("Bangkok", "Bangkok", SAFE);
assert(
  w.localStorage.getItem(wpState.APPLIED_WALLPAPER_KEYS.current) === SAFE,
  "applyCustomWallpaper wrote the key that wallpaperState says is the applied-wallpaper key",
);
assert(
  w.localStorage.getItem(wpState.APPLIED_WALLPAPER_KEYS.legacyMirror) === SAFE,
  "…and the legacy mirror key (both written through the SAME exported constant)",
);

// The unsafe-URL guard added this round: apply must REFUSE, not report success.
let refused = false;
try {
  await wpStore.applyCustomWallpaper("Bangkok", "Bangkok", "javascript:alert(1)");
} catch {
  refused = true;
}
assert(refused, "applyCustomWallpaper rejects an unsafe reference instead of storing it");
assert(
  w.localStorage.getItem(wpState.APPLIED_WALLPAPER_KEYS.current) === SAFE,
  "the rejected write did not overwrite the good value",
);

// Removal, with the page's own listener attached exactly as routes/index.tsx does.
let pageUrl = SAFE;
const onPageChange = (e) => {
  const url = e.detail?.url;
  pageUrl = url === null ? null : url;
};
w.addEventListener(wpState.WALLPAPER_CHANGE_EVENT, onPageChange);

await wpStore.removeCustomWallpaper("Bangkok");
assert(
  w.localStorage.getItem(wpState.APPLIED_WALLPAPER_KEYS.current) === null,
  "removeCustomWallpaper cleared the applied-wallpaper key",
);
assert(
  w.localStorage.getItem(wpState.APPLIED_WALLPAPER_KEYS.legacyMirror) === null &&
    w.localStorage.getItem(wpState.APPLIED_WALLPAPER_KEYS.legacyHero) === null,
  "…and both legacy keys, so the next mount cannot read the wallpaper back",
);
assert(
  w.localStorage.getItem("weather:custom-bg:bangkok") === null,
  "…and the per-city key (leaving it would offer the removed photo again in the studio)",
);
assert(
  pageUrl === null,
  "the change event carried url:null, which is what makes routes/index.tsx drop the layer",
  `listener saw ${JSON.stringify(pageUrl)}`,
);
w.removeEventListener(wpState.WALLPAPER_CHANGE_EVENT, onPageChange);

// Favorites and saved slots must survive — Clear Cache used to be the only undo.
w.localStorage.setItem("weather:favorites:v1", "[]");
w.localStorage.setItem("weather:custom-art-saved", "[]");
await wpStore.removeCustomWallpaper("Bangkok");
assert(
  w.localStorage.getItem("weather:favorites:v1") !== null &&
    w.localStorage.getItem("weather:custom-art-saved") !== null,
  "removing the wallpaper left favorites and the saved gallery slots alone",
);

// ============================================================================
// 5. What the card SAYS about the full screen
// ============================================================================
section("Card states: applied+visible, applied+covered by a Sky Theme, nothing applied");

// Element-scoped, not text-scoped. The first draft searched document.body.textContent,
// which failed for a reason that had nothing to do with the code: <select> keeps its
// <option> children in the DOM even when closed, so the Size option literally labelled
// "Full screen" made every body-text search report the badge as present. Both states are
// now asserted, so the guard cannot pass vacuously in either direction.
const cardState = () => {
  const art = document.querySelector('[role="toolbar"]').nextElementSibling;
  const toolbar = document.querySelector('[role="toolbar"]');
  const removeTitle = i18n.getFixedT("en")("btn_remove_wallpaper");
  return {
    art,
    fullScreenBadge: Array.from(art.querySelectorAll("span")).some(
      (s) => (s.textContent || "").trim() === i18n.getFixedT("en")("wallpaper_full_screen"),
    ),
    skyHint: Array.from(art.querySelectorAll("p")).some((p) =>
      (p.textContent || "").includes(i18n.getFixedT("en")("wallpaper_hidden_by_sky").slice(0, 30)),
    ),
    removeButton: Array.from(toolbar.querySelectorAll("button")).some(
      (b) => (b.getAttribute("title") || "") === removeTitle,
    ),
  };
};

await unmount();
await mount(
  React.createElement(WeatherWallpaper, {
    place: PLACE,
    weather: WEATHER,
    conditionLabel: "Mainly clear",
    customBgUrl: SAFE,
    onOpenGallery: openGallery,
    cardStyle: "glass-dark",
    wallpaperOnScreen: true,
  }),
);
const visible = cardState();
assert(visible.fullScreenBadge, "applied + visible: the card says the wallpaper covers the full screen");
assert(!visible.skyHint, "applied + visible: no 'a sky theme is covering it' hint");
assert(visible.removeButton, "applied + visible: Remove is offered");

await unmount();
await mount(
  React.createElement(WeatherWallpaper, {
    place: PLACE,
    weather: WEATHER,
    conditionLabel: "Mainly clear",
    customBgUrl: SAFE,
    onOpenGallery: openGallery,
    cardStyle: "glass-dark",
    wallpaperOnScreen: false,
  }),
);
const covered = cardState();
assert(
  covered.skyHint,
  "applied but covered by an explicit Sky Theme: the card says so, instead of advertising a wallpaper that is not painted",
);
assert(
  !covered.fullScreenBadge,
  "…and it does not claim full screen in that state (the reverse direction of the assertion above — if the badge were unconditional, this would fail)",
);

await unmount();
await mount(
  React.createElement(WeatherWallpaper, {
    place: PLACE,
    weather: WEATHER,
    conditionLabel: "Mainly clear",
    customBgUrl: null,
    onOpenGallery: openGallery,
    cardStyle: "glass-dark",
    wallpaperOnScreen: true,
  }),
);
const none = cardState();
assert(
  !none.removeButton,
  "nothing applied: no Remove button (a ✕ with nothing to undo is the dead-control defect this project has hit three times)",
);
assert(
  !none.fullScreenBadge,
  "nothing applied: no 'full screen' claim about a wallpaper that is not applied",
);
assert(
  (document.querySelector('[role="toolbar"]').textContent || "").includes(
    i18n.getFixedT("en")("wallpaper_preview_label"),
  ),
  "nothing applied: the badge says 'preview', not 'Atmospheric Wallpaper'",
);

// ============================================================================
// 6. The seven new keys are real translations in all 14 languages
// ============================================================================
section("New keys resolve in every shipped language (not raw key names)");

const NEW_KEYS = [
  "wallpaper_preview_label",
  "btn_remove_wallpaper",
  "wallpaper_full_screen",
  "wallpaper_preview_compact",
  "wallpaper_preview_tall",
  "wallpaper_preview_full",
  "wallpaper_hidden_by_sky",
];
const LANGS = ["en", "th", "es", "ja", "zh", "hi", "fr", "de", "pt", "ru", "ar", "ko", "id", "vi"];
for (const lang of LANGS) {
  const t = i18n.getFixedT(lang);
  const unresolved = NEW_KEYS.filter((k) => t(k) === k);
  assert(unresolved.length === 0, `${lang}: all 7 new keys resolve`, unresolved.join(", "));
}
const enT = i18n.getFixedT("en");
const thT = i18n.getFixedT("th");
const same = NEW_KEYS.filter((k) => thT(k) === enT(k));
assert(
  same.length === 0,
  "Thai values differ from English for all 7 (a key added with English pasted in would pass the resolve check and still be a leak)",
  same.join(", "),
);

// ============================================================================
// 7. NEGATIVE CONTROL — the same item-4 assertions against the pre-fix card
// ============================================================================
section("NEGATIVE CONTROL — pre-fix card must fail the item-4 assertions");

const { WeatherWallpaperLegacy } = await import(path.join(FIX, "wallpaper-legacy.mjs"));
if (!WeatherWallpaperLegacy && !WeatherWallpaperLegacy?.default) {
  assert(false, "fixture compiled — wallpaper-legacy.mjs importable");
}

w.localStorage.removeItem("weather:wallpaper-preview-size");
await unmount();
await mount(
  React.createElement(WeatherWallpaperLegacy, {
    place: PLACE,
    weather: WEATHER,
    conditionLabel: "Mainly clear",
    customBgUrl: SAFE,
    onOpenGallery: () => {},
  }),
);

const legacyToolbar = document.querySelector('[role="toolbar"]');
const legacyArt = legacyToolbar?.nextElementSibling;
const legacyClass = legacyArt ? legacyArt.className : "";

assert(
  !/wp-preview-/.test(legacyClass),
  "CONTROL passes: the pre-fix card has no viewport-relative preview class",
  `legacy className = ${legacyClass}`,
);
assert(
  /h-36/.test(legacyClass),
  "CONTROL passes: the pre-fix card's artwork row IS the bounded h-36 band",
  `legacy className = ${legacyClass}`,
);
const legacyOpts = Array.from(legacyToolbar.querySelectorAll("select")[0].options).map((o) => o.value);
assert(
  JSON.stringify(legacyOpts) === JSON.stringify(["small", "medium", "large"]),
  `CONTROL passes: the pre-fix picker is small/medium/large (${JSON.stringify(legacyOpts)})`,
);
await act(async () => {
  chooseOption(dom, legacyToolbar.querySelectorAll("select")[0], "large");
});
assert(
  w.localStorage.getItem("weather:wallpaper-preview-size") === null,
  "CONTROL passes: the pre-fix card stores NOTHING — that is the reset-on-remount defect",
);
const legacyButtons = Array.from(legacyToolbar.querySelectorAll("button"));
assert(
  legacyButtons.length < 2,
  "CONTROL passes: the pre-fix card has no Remove control",
  `buttons found: ${legacyButtons.length}`,
);
// Scoped exactly like the fixed-card assertions above, so the control is testing the
// same measurement and not a looser one.
const legacyState = cardState();
assert(
  !legacyState.fullScreenBadge && !legacyState.skyHint,
  "CONTROL passes: the pre-fix card tells the user nothing about the screen",
);
assert(
  !legacyState.removeButton,
  "CONTROL passes: the same Remove-button check that PASSED on the fixed card finds nothing here",
);

w.localStorage.setItem("weather:wallpaper-preview-size", "full");
await unmount();
await mount(
  React.createElement(WeatherWallpaperLegacy, {
    place: PLACE,
    weather: WEATHER,
    conditionLabel: "Mainly clear",
    customBgUrl: SAFE,
    onOpenGallery: () => {},
  }),
);
assert(
  /h-36/.test(document.querySelector('[role="toolbar"]').nextElementSibling.className),
  "CONTROL passes: seeding storage changes nothing for the pre-fix card (proves the persistence assertion is measuring the wiring, not a leftover)",
);

await unmount();

// ============================================================================
console.log(results.join("\n"));
console.log(`\n===== WALLPAPER FULL-SCREEN: ${pass} passed, ${fail} failed =====`);
process.exitCode = fail ? 1 : 0;
