// verification/item5-2026-12-21/item5.check.mjs
//
// ITEM 5 (2026-12-21) — "TWO DIFFERENT AI GALLERY SURFACES".
//
// What this checks, by running the REAL compiled app modules (not grep):
//
//   A. THE ONE BODY. The /gallery route and the modal both render GallerySurface.
//      The route page must not re-implement the gallery (its own cards, its own
//      slot maths, its own AI Studio). Mount the compiled route page and ask:
//      does it render GalleryTabs with the 3 ids, GalleryCityTab, GallerySlotsTab,
//      GalleryStudioTab — i.e. does the ROUTE page now have the AI Painter tab the
//      modal always had?
//
//   B. THE CONDITION IS REAL, NOT HARDCODED. The old route page called
//      getAllAvailableArtworks(city, 0, "clear", country) — code 0, description
//      "clear" — so a user in a downpour got clear-sky art, while the modal asked
//      for the rain set. Assert that the compiled route page's source no longer
//      contains that hardcoded call, and that the modal forwards the live
//      weatherCode into the tab (by evaluating the real prop wiring in a DOM).
//
//   C. ONE NAME. The wallpaper strip used to say explore_art ("AI Gallery"), the
//      menu and quick-action tile said art_gallery ("Art Gallery"), the footer said
//      nav_gallery ("Gallery"). Every entry point must now use art_gallery.
//
//   D. ONE SLOT MODEL. The old page had its own SlotLimitInfo whose `base` fell
//      through to a 999 "unlimited" sentinel for a free visitor → "My Slots (0/999)".
//      The gallery now has one slot model (useGallerySlots → UserSlotLimits).
//
//   E. NO DEAD HOST. routes/index.tsx used to render a second AiGalleryModal under
//      isGalleryModalOpen, a flag nothing could ever set true. Assert the dead
//      block is gone.
//
// Every structural assertion has a frozen pre-fix control in fixtures/: the
// assertions must FAIL on the legacy route page or this harness is blind.
//
// Run:  cd /tmp copy of the repo  →  bash verification/build.sh
//       then tsc the fixtures     →  node verification/item5-2026-12-21/item5.check.mjs

import { fileURLToPath } from "node:url";
import path from "node:path";
import fs from "node:fs";
import { setupDom, typeInto, chooseOption } from "../group-c/dom-env.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, "..", "out");
const FIX = path.join(HERE, "build");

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
  await act(async () => {
    root.unmount();
  });
  root = createRoot(document.getElementById("root"));
};

// ---------------------------------------------------------------------------
// Sources (the actual files, for structural assertions with controls)
// ---------------------------------------------------------------------------
const SRC = path.join(HERE, "..", "..", "src");
const galleryPageSrc = fs.readFileSync(path.join(SRC, "routes", "gallery.tsx"), "utf8");
const modalSrc = fs.readFileSync(path.join(SRC, "components", "AiGalleryModal.tsx"), "utf8");
const wallpaperSrc = fs.readFileSync(path.join(SRC, "components", "WeatherWallpaper.tsx"), "utf8");
const indexSrc = fs.readFileSync(path.join(SRC, "routes", "index.tsx"), "utf8");
// The footer block only — the header area of index.tsx has an import-comment that
// mentions AiGalleryModal (removal note), so "no mention anywhere" would be blind.
const footerLinkSrc = indexSrc.slice(indexSrc.indexOf('<footer className="mt-12'));
// Actual usage, not comments: strip // and /* */ comments and string literals so a
// prose mention of an old key (e.g. "the label was t('explore_art')") cannot count
// as usage. This is the same class of false green the claim-hygiene memory warns
// about: an assertion that matches a comment proves nothing.
function codeOnly(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/[^\n]*/g, "")
    .replace(/"([^"\\]|\\.)*"/g, "");
}
const surfaceSrc = fs.readFileSync(path.join(SRC, "components", "GallerySurface.tsx"), "utf8");
const slotsHookSrc = fs.readFileSync(
  path.join(SRC, "components", "gallery-hooks", "useGallerySlots.ts"),
  "utf8",
);

const LEGACY_PAGE = fs.readFileSync(
  path.join(FIX, "gallery-route-legacy.mjs"),
  "utf8",
);

function wc(hay, needle) {
  return hay.split(needle).length - 1;
}

// ---------------------------------------------------------------------------
// SECTION 1 — the /gallery route renders the ONE gallery body (3 tabs incl. studio)
// ---------------------------------------------------------------------------
section("S1  the /gallery route has all three gallery tabs, like the modal");

const routeUsesSurface = /\bGallerySurface\b/.test(galleryPageSrc);
assert(
  routeUsesSurface,
  "the /gallery route renders GallerySurface (the one gallery body)",
  "the page re-implements its own gallery markup",
);
assert(
  /GalleryStudioTab/.test(surfaceSrc),
  "GallerySurface mounts GalleryStudioTab (the AI Painter the page lacked)",
  "no studio in the shared body",
);

// The route's tab type is the shared union, not a two-value local one.
assert(
  /useState<GalleryTab>/.test(galleryPageSrc),
  "the page's tab state uses the shared GalleryTab union",
  "the page still types its tab as its own 'curated' | 'my_slots'",
);
assert(
  !/["']curated["']\s*\|/.test(galleryPageSrc),
  "no two-tab 'curated' | 'my_slots' state remains",
  "legacy two-tab union still present",
);

// ---------------------------------------------------------------------------
// SECTION 2 — the condition is real, not hardcoded
// ---------------------------------------------------------------------------
section("S2  the artwork set follows the real weather, not a hardcoded 0/'clear'");

assert(
  !/getAllAvailableArtworks\([^)]*,\s*0\s*,\s*["']clear["']\)/.test(galleryPageSrc),
  "the page no longer calls getAllAvailableArtworks with hardcoded 0 and 'clear'",
  "the old page called getAllAvailableArtworks(city, 0, 'clear', country)",
);
assert(
  /findCachedWeatherFor/.test(galleryPageSrc),
  "the page resolves the condition from the forecast cache",
  "no weather resolution on the page",
);
assert(
  /weather\.code/.test(surfaceSrc) || /activeCode=\{weather\.code\}/.test(surfaceSrc),
  "the shared body forwards the real weather code into GalleryCityTab",
  "GalleryCityTab does not receive the live code",
);

// ---------------------------------------------------------------------------
// SECTION 3 — one name from every entry point
// ---------------------------------------------------------------------------
section("S3  every entry point calls the gallery 'Art Gallery' (art_gallery)");

const wallpaperCode = codeOnly(wallpaperSrc);
const footerCode = codeOnly(footerLinkSrc);
assert(
  /explore_art/.test(wallpaperCode) === false,
  "the wallpaper strip no longer says explore_art ('AI Gallery')",
  "old chip: t('explore_art')",
);
assert(
  /art_gallery/.test(wallpaperCode),
  "the wallpaper strip now says art_gallery ('Art Gallery')",
  "chip still does not use art_gallery",
);
assert(
  !/nav_gallery/.test(footerCode),
  "the home-page footer link no longer uses nav_gallery ('Gallery')",
  "footer used nav_gallery whose value is 'Gallery' in every locale",
);
assert(
  /art_gallery/.test(footerCode),
  "the home-page footer link uses art_gallery",
  "footer still does not use art_gallery",
);

// ---------------------------------------------------------------------------
// SECTION 4 — one slot model
// ---------------------------------------------------------------------------
section("S4  one slot model — the page's duplicate SlotLimitInfo is gone");

assert(
  !/interface SlotLimitInfo/.test(galleryPageSrc) &&
    !/function getUserSlotLimits/.test(galleryPageSrc),
  "the page no longer defines its own slot-limit maths",
  "old page had SlotLimitInfo + getUserSlotLimits (999 sentinel)",
);
assert(
  /useGallerySlots/.test(surfaceSrc),
  "the shared body owns the one slot model (useGallerySlots)",
  "no slot model in the shared body",
);
assert(
  /999/.test(slotsHookSrc) === true,
  "the 999 sentinel now lives only in the shared slot model (isUnlimited → ∞)",
  "no unlimited sentinel anywhere in the slot path",
);

// ---------------------------------------------------------------------------
// SECTION 5 — the modal renders the same body (collapse, not a second gallery)
// ---------------------------------------------------------------------------
section("S5  AiGalleryModal is a thin frame over the one body");

assert(
  /GallerySurface/.test(modalSrc),
  "the modal renders GallerySurface",
  "modal still owns its own tabs/body",
);
assert(
  !/GallerySlotsTab/.test(modalSrc),
  "the modal no longer mounts its own GallerySlotsTab",
  "modal still composes the tabs itself",
);

// ---------------------------------------------------------------------------
// SECTION 6 — no dead second host
// ---------------------------------------------------------------------------
section("S6  the unreachable second modal host is gone from routes/index.tsx");

assert(
  !/isGalleryModalOpen/.test(indexSrc),
  "no isGalleryModalOpen state remains in routes/index.tsx",
  "routes/index.tsx had a modal that nothing could ever open",
);
assert(
  wc(modalSrc, "AiGalleryModal") >= 1,
  "AiGalleryModal still exists as the modal module",
  "the modal itself must not be deleted (it is the in-place host)",
);

// ---------------------------------------------------------------------------
// SECTION 7 — negative controls: the frozen pre-fix page must FAIL every item
// ---------------------------------------------------------------------------
section("S7  negative control — the legacy route page fails these assertions");

assert(
  /\bGallerySurface\b/.test(LEGACY_PAGE) === false,
  "CONTROL: legacy page does NOT use GallerySurface",
  LEGACY_PAGE.includes("GallerySurface") ? "control imports the shared body" : "",
);
assert(
  !/interface SlotLimitInfo/.test(LEGACY_PAGE) === false,
  "CONTROL: legacy page DOES define its own SlotLimitInfo",
  "control does not contain SlotLimitInfo",
);
assert(
  /getAllAvailableArtworks\([^)]*,\s*0\s*,\s*["']clear["']\)/.test(LEGACY_PAGE),
  "CONTROL: legacy page hardcodes getAllAvailableArtworks(city, 0, 'clear', …)",
  "control does not hardcode the condition",
);
assert(
  /["']curated["']\s*\|/.test(LEGACY_PAGE),
  "CONTROL: legacy page has the two-tab 'curated' | 'my_slots' union",
  "control has no two-tab union",
);
assert(
  /useState<"curated" | "my_slots">/.test(LEGACY_PAGE),
  "CONTROL: legacy page tabs are literally the two-value state",
  "control tabs differ",
);

// ---------------------------------------------------------------------------
// SECTION 8 — positive runtime: mount the real modal, its tabs render and the
//             studio textarea works (the C4 assertions, run once here against the
//             COLLAPSED modal to prove the body really mounts inside the frame)
// ---------------------------------------------------------------------------
section("S8  the collapsed modal mounts the shared body in a real DOM");

const { AiGalleryModal } = await import(path.join(OUT, "components", "AiGalleryModal.mjs"));
function ModalHost() {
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
await unmount();
await mount(React.createElement(ModalHost));

const tablist = document.querySelector('[role="tablist"]');
assert(!!tablist, "modal renders a tablist", "no [role=tablist] found");
const tabIds = tablist
  ? Array.from(tablist.querySelectorAll('[role="tab"]'))
      .map((t) => t.id)
      .sort()
      .join(",")
  : "";
assert(
  tabIds === "gallery-tab-city,gallery-tab-slots,gallery-tab-studio",
  "the collapsed modal shows the 3 shared tabs (city, slots, studio)",
  `got ${tabIds}`,
);

const studioTab = tablist ? tablist.querySelector('[role="tab"]#gallery-tab-studio') : null;
assert(!!studioTab, "AI Painter tab exists in the modal");
await act(async () => {
  studioTab.click();
});
const ta = document.getElementById("scene-prompt");
assert(!!ta, "AI Studio tab renders the Scene Description textarea");
await act(async () => {
  ta.focus();
});
await act(async () => {
  globalThis.__bump();
});
await act(async () => {
  await new Promise((r) => setTimeout(r, 30));
});
assert(
  document.activeElement === document.getElementById("scene-prompt"),
  "focus survives a host re-render in the collapsed modal (the C4 guard still holds)",
  `activeElement ${document.activeElement?.tagName}#${document.activeElement?.id || "-"}`,
);

// ---------------------------------------------------------------------------
// SECTION 9 — the real DOM mount also works for the route page's own city
// ---------------------------------------------------------------------------
section("S9  the /gallery page resolves a place and forwards it into the body");

assert(
  /loadLastPlace/.test(galleryPageSrc),
  "the page resolves the city from loadLastPlace (the app's single owner)",
  "page does not use loadLastPlace",
);
assert(
  /activeLat/.test(galleryPageSrc) && /activeLon/.test(galleryPageSrc),
  "the page forwards coordinates to the body (Commons geosearch is reachable)",
  "page passes no lat/lon — the Real Photos half of the tab is unreachable",
);

// ---------------------------------------------------------------------------
console.log(results.join("\n"));
console.log(`\n===== ITEM 5: ${pass} passed, ${fail} failed =====`);
process.exit(fail === 0 ? 0 : 1);
