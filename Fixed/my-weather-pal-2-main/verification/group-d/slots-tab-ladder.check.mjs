// verification/group-d/slots-tab-ladder.check.mjs
//
// Check 7 ("GALLERY SLOTS NOT SHOWING", 2026-12-22) - the unlimited tier's grid.
//
// The defect measured from the user's screenshot: the "Saved Slots" tab showed
// exactly TWO tiles for a Party Pack (unlimited) subscriber holding one photo -
// one used tile and one empty "Upload Photo" - because slotLayout.ts rendered
// `savedCount + 1` for the unlimited tier instead of the 10-slot ladder the
// gallery advertises (Small 3 / Medium 6 / Large 10 / Party Pack unlimited).
//
// This harness mounts the REAL compiled GallerySlotsTab (and the real GalleryTabs
// chip) in a real DOM and asserts the ladder renders. Every assertion that pins
// the new behaviour is run against the frozen pre-fix rule in
// fixtures/slot-layout-saved-plus-legacy.ts and MUST produce the old, broken
// number - otherwise the check proves nothing.
//
// Prerequisites (see slots-tab-ladder.run.sh):
//   1. src compiled to verification/out/**.mjs
//   2. the fixtures compiled to verification/group-d/build/**.mjs
//   3. the react/jsdom dependency closure staged on a local filesystem

import { fileURLToPath } from "node:url";
import path from "node:path";
import { setupDom } from "../group-c/dom-env.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const VDIR = path.join(HERE, "..");
const OUT = path.join(VDIR, "out");
const FX = path.join(HERE, "build");

const dom = setupDom();
const w = dom.window;

const i18nMod = await import(path.join(OUT, "lib/i18n.mjs"));
const i18n = i18nMod.default;
if (!i18n.isInitialized) await i18n.init();
// The check asserts on visible English strings ("Upload Photo", "Watch Ad to
// Unlock", "supporter tiers"). i18next returns the active language's value, which
// could be a persisted non-English locale, so pin English before any mount.
await i18n.changeLanguage("en");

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

// ---------------------------------------------------------------------------
// Mount helpers (same shape as group-c-main.check.mjs)
// ---------------------------------------------------------------------------
const rootEl = w.document.getElementById("root");
let root = createRoot(rootEl);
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
  root = createRoot(rootEl);
};

const UNLIMITED = {
  totalAllowed: 999,
  unlockedVia: "supporter",
  isUnlimited: true,
  adUnlockedSlots: [],
};

const artItem = (i) => ({
  id: `slot-${i}-${i}`,
  url: `/backgrounds/vibrant/bangkok_sunny.jpg`,
  title: `Artwork ${i + 1}`,
  timestamp: Date.now() + i,
  slotIndex: i,
});

const baseTabProps = {
  targetSlotIndex: 0,
  setTargetSlotIndex: () => {},
  onApplyWallpaper: async () => {},
  onSaveToSlot: () => {},
  onWatchAdForSlot: () => {},
  onUploadPhoto: () => {},
  fileInputRef: { current: null },
  isWatchingAd: false,
  watchingSlot: null,
  onOpenPaymentModal: () => {},
};

async function mountSlotTab(slotLimits, savedArtworks) {
  const { GallerySlotsTab } = await import(path.join(OUT, "components/GallerySlotsTab.mjs"));
  await mount(
    React.createElement(GallerySlotsTab, { ...baseTabProps, slotLimits, savedArtworks }),
  );
  const outer = w.document.getElementById("root");
  const tiles = [...outer.querySelectorAll('[role="listitem"]')];
  return { outer, tiles, text: outer.textContent };
}

// ---------------------------------------------------------------------------
// UNLIM-1 — the user's exact defect: one saved photo, Party Pack
// ---------------------------------------------------------------------------
section("UNLIM-1  Party Pack (unlimited) with 1 saved photo -> the full 10-tile ladder");
{
  const saved = [artItem(0)];
  const { outer, tiles, text } = await mountSlotTab(UNLIMITED, saved);
  assert(
    tiles.length === 10,
    "the unlimited tier shows all 10 ladder tiles, not just 1 used + 1 empty",
    `rendered ${tiles.length} tile(s); the pre-fix saved+1 rule renders ${saved.length + 1}`,
  );
  assert(!text.includes("🔒"), "no padlock on the unlimited tier (nothing is locked there)");
  assert(
    (text.match(/Upload Photo/g) || []).length === 9,
    "the 9 empty tiles each carry an upload affordance",
    `found ${((text.match(/Upload Photo/g) || []).length)} upload buttons`,
  );
  assert(
    text.includes("1 / ∞") && !text.includes("999"),
    "the count line shows the saved count against ∞ and never the 999 sentinel",
    `count line text: ${text.slice(0, 120)}`,
  );
  assert(
    !text.includes("supporter tiers"),
    "the tier upsell hint is hidden for unlimited (the tiles belong to the user already)",
  );
  await unmount();
}

// ---------------------------------------------------------------------------
// UNLIM-GROW — more than 10 artworks: the ceiling grows to MAX_TILES, art stays visible
// ---------------------------------------------------------------------------
section("UNLIM-GROW  15 saved artworks -> the ceiling grows past the ladder to the render cap");
{
  const saved = Array.from({ length: 15 }, (_, i) => artItem(i));
  const { tiles, text } = await mountSlotTab(UNLIMITED, saved);
  assert(
    tiles.length === 12,
    "the grid grows to MAX_TILES (12) so saved art is never hidden",
    `rendered ${tiles.length} tile(s)`,
  );
  assert(!text.includes("🔒"), "still padlock-free");
  await unmount();
}

// ---------------------------------------------------------------------------
// LADDER-REGRESSION — the limited tiers keep their exact behaviour
// ---------------------------------------------------------------------------
section("LADDER-REGRESSION  limited tiers are unchanged by the unlimited fix");
{
  // Free: the 3-tile teaser, tiles #2 and #3 locked and carrying the two
  // rewarded-ad buttons. This is the free layout the round must not have touched.
  const free = {
    totalAllowed: 1,
    unlockedVia: "free",
    isUnlimited: false,
    adUnlockedSlots: [],
  };
  const f = await mountSlotTab(free, []);
  assert(f.tiles.length === 3, "free user still gets the 3-tile ad teaser");
  assert(
    (f.text.match(/Watch Ad/g) || []).length === 2,
    "the two rewarded-ad buttons are still inside the teaser tiles",
    `found ${((f.text.match(/Watch Ad/g) || []).length)} ad buttons`,
  );
  assert((f.text.match(/🔒/g) || []).length === 2, "tiles #2 and #3 render locked");
  assert(f.text.includes("supporter tiers"), "the tier upsell hint is visible to a free user");
  await unmount();

  // Free with a 24h ad grant on slot #3 (index 1): the grant extends the free
  // entitlement CONTIGUOUSLY above it, so slot #2 (index 0, already reachable) and
  // the granted slot #3 both open for upload, while tile #4 (index 2, not granted)
  // stays locked with its own Watch Ad button.
  const freeGrant = {
    totalAllowed: 1,
    unlockedVia: "free",
    isUnlimited: false,
    adUnlockedSlots: [1],
  };
  const g = await mountSlotTab(freeGrant, []);
  assert(g.tiles.length === 3, "a single ad grant does not widen the free teaser beyond 3");
  assert(
    (g.text.match(/Upload Photo/g) || []).length === 2,
    "the contiguous grant run (slots #2 and #3) opens for upload",
    `found ${((g.text.match(/Upload Photo/g) || []).length)} upload buttons`,
  );
  assert(
    (g.text.match(/Watch Ad/g) || []).length === 1 &&
      (g.text.match(/🔒/g) || []).length === 1,
    "the un-granted tile #4 stays locked with its own Watch Ad button",
  );
  await unmount();

  // Large: exactly 10 tiles, no hint (the ladder is full), no padlocks.
  const large = {
    totalAllowed: 10,
    unlockedVia: "supporter",
    isUnlimited: false,
    adUnlockedSlots: [],
  };
  const l = await mountSlotTab(large, []);
  assert(l.tiles.length === 10, "Large tier still renders all 10 tiles");
  assert(!l.text.includes("supporter tiers"), "no upsell hint when the ladder is full");
  assert(!l.text.includes("🔒"), "no padlock for a tier that owns every tile");
  await unmount();

  // A limited tier below the ceiling: the grid stops at its own entitlement -
  // tiles beyond it are NOT rendered as padlocks (only the free teaser does that,
  // because it carries the ad buttons). The hint stays visible.
  const five = {
    totalAllowed: 5,
    unlockedVia: "supporter",
    isUnlimited: false,
    adUnlockedSlots: [],
  };
  const v = await mountSlotTab(five, []);
  assert(v.tiles.length === 5, "limited entitlement of 5 renders 5 tiles, not 10");
  assert(!v.text.includes("🔒"), "no padlock beyond the limited entitlement");
  assert(v.text.includes("supporter tiers"), "the upsell hint shows while the ladder has room");
  await unmount();
}

// ---------------------------------------------------------------------------
// CHIP — the tab strip must never print the 999 sentinel either
// ---------------------------------------------------------------------------
section("CHIP  GalleryTabs count chip for the unlimited tier");
{
  const { GalleryTabs } = await import(path.join(OUT, "components/GalleryTabs.mjs"));
  await mount(
    React.createElement(GalleryTabs, {
      activeTab: "slots",
      onTabChange: () => {},
      slotLimits: UNLIMITED,
    }),
  );
  const outer = w.document.getElementById("root");
  assert(
    outer.textContent.includes("(∞)") && !outer.textContent.includes("999"),
    "the chip reads ∞ for unlimited and the 999 sentinel is not rendered anywhere",
    `chip text: ${outer.textContent.slice(0, 120)}`,
  );
  await unmount();

  await mount(
    React.createElement(GalleryTabs, {
      activeTab: "slots",
      onTabChange: () => {},
      slotLimits: {
        totalAllowed: 10,
        unlockedVia: "supporter",
        isUnlimited: false,
        adUnlockedSlots: [],
      },
    }),
  );
  const outer2 = w.document.getElementById("root");
  assert(outer2.textContent.includes("(10)"), "a limited tier shows its own count, not ∞");
  await unmount();
}

// ---------------------------------------------------------------------------
// NEGATIVE CONTROL — the frozen pre-fix rule must reproduce the broken numbers
// ---------------------------------------------------------------------------
section("NEGATIVE CONTROL  the saved+1 rule (pre-2026-12-22) reproduces the defect");
{
  const legacy = await import(path.join(FX, "slot-layout-saved-plus-legacy.mjs"));
  const live = await import(path.join(OUT, "lib/slotLayout.mjs"));
  const mk = (savedCount, indexes) => ({
    totalAllowed: 999,
    isUnlimited: true,
    unlockedVia: "supporter",
    adUnlockedSlots: [],
    savedCount,
    savedSlotIndexes: indexes,
  });

  assert(
    legacy.computeSlotTileCount(mk(1, [0])) === 2,
    "the frozen pre-fix rule returns 2 tiles for 1 saved photo (the reported symptom)",
    `legacy returned ${legacy.computeSlotTileCount(mk(1, [0]))}`,
  );
  assert(
    legacy.computeSlotTileCount(mk(0, [])) === 1,
    "the frozen pre-fix rule returns 1 tile with no saved photo",
    `legacy returned ${legacy.computeSlotTileCount(mk(0, []))}`,
  );
  assert(
    live.computeSlotTileCount(mk(1, [0])) === 10 &&
      live.computeSlotTileCount(mk(0, [])) === 10,
    "the live rule returns the full ladder for the same inputs",
    `live returned ${live.computeSlotTileCount(mk(1, [0]))}`,
  );

  // The even older pre-ladder fixture (the hard-coded-6 era): teaser 2, no
  // MAX_SLOTS cap, so a corrupt list capped at MAX_TILES and a free user saw two
  // tiles. It is the 2026-12-12 version of the module.
  const historic = await import(path.join(FX, "slot-layout-legacy.mjs"));
  const many = Array.from({ length: 40 }, (_, i) => i);
  assert(
    historic.computeSlotTileCount({
      totalAllowed: 999,
      isUnlimited: false,
      unlockedVia: "supporter",
      savedCount: 40,
      savedSlotIndexes: many,
    }) === 12,
    "the pre-2026-12-13 ceiling capped a corrupt list at MAX_TILES (12), not the ladder",
    `historic returned ${historic.computeSlotTileCount({
      totalAllowed: 999,
      isUnlimited: false,
      unlockedVia: "supporter",
      savedCount: 40,
      savedSlotIndexes: many,
    })}`,
  );
  assert(
    live.computeSlotTileCount({
      totalAllowed: 999,
      isUnlimited: false,
      unlockedVia: "supporter",
      savedCount: 40,
      savedSlotIndexes: many,
    }) === 10,
    "a LIMITED tier with 999 is now capped at the 10-slot ladder, not 12",
    `live returned ${live.computeSlotTileCount({
      totalAllowed: 999,
      isUnlimited: false,
      unlockedVia: "supporter",
      savedCount: 40,
      savedSlotIndexes: many,
    })}`,
  );
}

// ---------------------------------------------------------------------------
console.log(results.join("\n"));
console.log(`\n===== slots-tab-ladder:  ${pass} passed,  ${fail} failed =====`);
process.exitCode = fail ? 1 : 0;
