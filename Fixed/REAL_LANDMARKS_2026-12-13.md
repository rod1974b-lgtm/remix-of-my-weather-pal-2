# Real Landmarks — round report, 2026-12-13

**Feature:** the gallery's Landmarks tab now shows the current city two ways. The
existing watercolor grid is untouched and stays the default; a "Real Photos" control
next to it fetches actual photographs of the landmarks from Wikimedia Commons, with
artist credit, license, and a link to the file page. Style choice persists across
reloads. Per your mid-round request, this was built as ONE combined tab, not a
separate fourth tab.

**Everything below is synced into BOTH trees. Root (the tree Lovable builds) is
verified: tsc exit 0, eslint src 0 errors / 1 pre-existing warning, i18n suite 37/37.**
Fixed tree: same results plus the full DOM harness 27/27. **Uncommitted, as with every
round — commit/push stays yours.** No new packages; no API key (Commons needs none).

## What was added / changed

New files (both trees, byte-identical):

- `src/lib/realLandmarks.ts` — Commons data layer: cache → coordinate search →
  progressively weaker quoted text searches; strict record validation on the way out
  of storage; credit HTML stripped to plain text; never throws.
- `src/lib/landmarkStyleState.ts` — persisted style choice ("watercolor" | "real"),
  allow-list validated, watercolor default.
- `src/components/gallery-hooks/useRealLandmarks.ts` — fetch state (loading/ready/failed
  - retry), gated on the real style being active.
- `src/lib/i18nExtraPart5.ts` — the 13 new keys in all 14 languages (verified complete:
  13 × 14, no duplicates against any other source).

Modified (both trees):

- `GalleryCityTab.tsx` — rewritten as two views; the watercolor markup itself is
  unchanged, only re-homed into its own component so the two card shapes can't drift.
- `AiGalleryModal.tsx` / `useAiGalleryModal.ts` — forward `activeLat`/`activeLon` from
  the located Place so Commons' geosearch can run. Coordinates are never defaulted to
  0,0 (that's the Gulf of Guinea).
- `securityHeaders.ts` + `contentSecurityPolicy.ts` — `https://commons.wikimedia.org`
  added to connect-src (the search API). **No img-src change needed**: photos come from
  upload.wikimedia.org, already listed. `contentSecurityPolicy.test.ts` (root) still
  passes — its assertions are `toContain`, never exact-string.
- `i18n.ts` / `i18nNamespaces.ts` — the new bundle merged in priority order; keys filed
  under the gallery namespace.
- `i18n.test.ts` — snapshot bumped: gallery 127→140, total 1,033→1,046.
- `storageSchema.ts` — new `readJsonObjectArray` reader (arrays of validated objects),
  same contract as the existing readers: never throws, logs rejections, bounded.

## Pre-existing issues fixed en route

Three stale test assertions from the earlier 10-slot ladder round (Group D3) were
updated **in the Fixed tree only** — root still runs the old 2/4/6 ladder, so copying
them there would make root's suite red against root's code:

- `slotLayout.test.ts`: free-user teaser 2→3 (two ad-unlockable slots now), corrupt-
  storage cap MAX_TILES→MAX_SLOTS (10 now binds before 12).
- `monetization.test.ts`: Small tier PRO_SLOTS "2"→"3", plus a new guard that every
  tier's slot count covers both ad-unlockable slots.
  **Decision you may want to revisit:** the 10-slot ladder itself (monetization.ts,
  proStatus.ts, slotLayout.ts) is still Fixed-only. This round deliberately did NOT port
  a paid-tier entitlement change (Small 2→3, Medium 4→6, Large 6→10) as a side effect of
  a gallery feature. Say the word and I'll port the whole ladder as its own round.

## Verification (what I actually ran)

- Fixed: `tsc --noEmit` exit 0; `eslint src --max-warnings=1` 0 errors; DOM harness
  **27/27** (renders both styles under jsdom, stubs the Commons API with a recorded
  response shape, asserts SVG maps and non-Commons hosts are filtered out, full-res URL
  on Apply, Thai locale renders live labels, plus 2 negative controls: a forged cache
  record is rejected, and removing the CSP host is detectable).
- Root (scratch copy + borrowed node_modules): tsc exit 0; eslint 0 errors / same
  pre-existing react-refresh warning; i18n suite 37/37 against root's own files.
- Negative controls: reverting the i18n snapshot to 1,033 fails exactly 2 tests (the
  count tests) in both trees — the updated counts are load-bearing, not decorative.
- Independent audit (fresh agent, no trust in my summary): found 1 real P0 — I had
  added activeLat/activeLon to the hook but never passed them at the AiGalleryModal
  call site, so geosearch could never fire (tsc can't catch that; noUnusedLocals is
  off). **Fixed and re-verified.** It also caught a false comment about pre-existing
  CSP hosts (fixed), an exactOptionalPropertyTypes pitfall for root's copy (fixed by
  spelling the props `number | undefined`), and the root CSP test preservation risk
  (root's copy was kept, not overwritten).

## Known limits — stated plainly

- **No live network test of the Commons API was possible** (this sandbox's egress is
  allowlist-blocked). The harness proves the code against a recorded response shape,
  not against the live service. First real check happens in your browser; if the tab
  shows "no real photographs" for a city that clearly has Commons coverage, that's the
  thing to tell me.
- The audit's P2s, not acted on: the new storage keys aren't in the "Clear cache" list
  or the quota registry (photo cache grows one entry per city viewed, 7-day TTL), and
  i18n's per-language→English fallback helper is dead code (pre-existing). Worth a
  small cleanup round, not a blocker.
- `getExtra()` (i18n.ts) remains dead code — pre-existing, untouched.
- What I could NOT verify: actual photo rendering in a browser, mobile layout of the
  style control, and the service worker's behavior toward the cached API responses.
