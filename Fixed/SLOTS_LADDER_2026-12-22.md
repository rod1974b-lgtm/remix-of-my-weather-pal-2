# Item 7 — Gallery slots not showing (2026-12-22)

## The defect (measured, not guessed)

Screenshot symptom: the "Saved Slots" tab showed only **2 tiles** for a
Party Pack (unlimited) user holding **1** photo — 1 used + 1 empty
"Upload Photo" — and the tab chip read "Saved Slots (999)".

Measured cause, in `src/lib/slotLayout.ts` (identical in root and Fixed on
2026-12-22, and also at committed HEAD `0fd4fed`):

* The **2026-12-13** 10-slot ladder (Small 3 / Medium 6 / Large 10 / Party
  Pack unlimited) is fully wired for the *limited* tiers, but the unlimited
  branch deliberately bypasses it: `entitlement = isUnlimited ? saved + 1 :
  totalAllowed`. So 1 saved artwork → `1 + 1 = 2` tiles. Unlimited users saw a
  **smaller** grid than the Large tier (10 tiles), and the grid shrank when an
  artwork was deleted.
* The tab chip guarded `999` with `∞` — but only in the working tree since the
  item-5 round. **At pushed origin/main (`4bdb431`) the chip renders
  `slotLimits.totalAllowed` raw, so unlimited users see "Saved Slots (999)".**
  Root working tree already has the `∞` chip; the 3 unpushed commits
  (`9fc28af`, `df7c145`, `0fd4fed`) carry that fix.
* `useGallerySlots.ts` is correct: `effectiveSlots >= 999 →
  { totalAllowed: 999, isUnlimited: true }` — the sentinel is a data value, and
  the defect was purely that two UI sites rendered it.
* `slotLayout.ts` + `slotLayout.test.ts` (the 4-padlock rule and the 10-slot
  cap) **kept passing throughout** — only the unlimited branch moved.

## The fix (3 files, no new i18n keys, no new strings)

1. **`src/lib/slotLayout.ts`** — unlimited now renders the full `MAX_SLOTS`
   ladder (10 tiles: used tiles, then empty upload tiles, no padlocks), with a
   ceiling that **grows past 10 up to `MAX_TILES` (12)** when more artwork is
   already saved than the ladder has tiles, so nothing is ever hidden. Limited
   tiers keep the exact 2026-12-13 behaviour (cap stays at 10, including the
   corrupt-storage case). `canSaveAnotherSlot` is unchanged and stays correct
   against the new rule.
2. **`src/components/GallerySlotsTab.tsx`** — the header count line for
   unlimited now reads `N / ∞ Slots Used — Unlimited Slots` instead of
   `Unlimited Party Pack Slots` (old) or a sentinel leak; the 999 sentinel is
   no longer renderable anywhere in the Slots UI. Limited branch untouched.
3. **`src/lib/slotLayout.test.ts`** — unlimited assertions updated to the
   ladder; new "grows past the ladder" case (sparse save at slot 11 → 11 tiles;
   slot 15 → capped at 12); new `canSaveAnotherSlot` refusal at `MAX_TILES`;
   new **negative control** proving the live rule differs from the frozen
   2026-12-13 `saved+1` rule (fixtures/slot-layout-saved-plus-legacy.ts:
   returns 1/2/4 where the live rule returns 10/10/10).

## Verification (named snapshots)

All on 2026-12-22, Fixed edit tree + Linux mirror of its `src/` (same
bytes), deps staged under `/tmp` (jsdom-through-the-mount trap, per recipe):

* **Pre-edit baseline** (mirror of untouched Fixed `src/`): slotLayout 12/0;
  `run-all.sh` TOTAL **380 passed, 15 failed** — the 15 pre-existing
  failures are: aiWatercolor.guard 8, promoCodes 4, weather 3 (none in a
  file this round touched).
* **Post-edit**: slotLayout **15/0**; `run-all.sh` TOTAL **383 passed, 15
  failed** — delta is exactly +3 slotLayout tests, zero new failures.
* **DOM harness** `verification/group-d/slots-tab-ladder.check.mjs`
  (mounts the real compiled `GallerySlotsTab` + `GalleryTabs` in jsdom, pinned
  to `en`): **27/27** — unlimited + 1 photo → 10 tiles / 9 upload buttons / no
  padlocks / "1 / ∞" / no "999" / no tier hint; 15 photos → 12 tiles; free
  teaser still 3 tiles with 2 ad buttons + 2 locks; ad grant `[1]` → 2 uploads
  (contiguous reach) + 1 locked #4; Large → 10 clean tiles; 5-slot tier → 5
  tiles, no padlocks, hint visible; chip shows `(∞)` and never `999`.
* **Negative controls (proven non-vacuous)**: frozen
  `slot-layout-saved-plus-legacy.ts` returns 2 for 1 saved photo (the
  reported symptom) and 10 for 40 photos — the live rule returns 10 and 12
  respectively. Frozen `slot-layout-legacy.ts` (pre-2026-12-13, cap 12,
  teaser 2) returns 12 for the corrupt case where live returns 10.
* **tsc strict** (`strict:true`, `noUncheckedIndexedAccess`,
  `exactOptionalPropertyTypes`, src-only, both trees): **exit 0**.
* **eslint** (3 changed files + the new harness .mjs, both trees): **0**.
* **prettier --check** (3 changed files, both trees): **clean**.
* Root test suites run against **root's own compiled bytes**: slotLayout 15/0,
  monetization 69/0, i18n 38/0.

## What Lovable builds — SYNCED (user rule 2026-12-07)

Root (the tree Lovable builds) now has all 3 files **byte-identical to
Fixed** (CR-normalised diff 0, LF endings preserved):

* `src/lib/slotLayout.ts`
* `src/lib/slotLayout.test.ts`
* `src/components/GallerySlotsTab.tsx`

Pre-sync backup: `Fixed/backups-2026-12-22-slots-ladder/
root-src.PRE-SYNC.2026-12-22.tar.gz`.

Deliberately **NOT** synced (out of scope / tree-specific):
`WeatherRadar.tsx`, `lib/radarOutlook.ts`, `lib/radarOutlook.test.ts` — the
3 pre-existing root/Fixed radar drifts from earlier rounds.

The DOM harness (`verification/group-d/slots-tab-ladder.check.mjs` +
`run.sh` + `tsconfig.groupd.json` + 2 fixtures) lives in the **Fixed** tree;
root has no `verification/group-d` and no group-c runner infra, so it does not
run there. The vitest-level slotLayout tests run in both trees.

## Known open items flagged (not fixed this round)

* The old gallery route's `999` sentinel (`baseSlots`/`totalSlots`) was
  deleted in the item-5 round; the live `/gallery` page uses `GallerySurface`
  with one slot model — no 999 left in any renderable spot. Verified by grep:
  the only `999` in `src/**/*.tsx` is inside comments.
* Commit/push stays with the user. 3 commits are currently **unpushed**
  (`0fd4fed`, `df7c145`, `9fc28af` — origin/main is `4bdb431`); this round's
  changes are also **UNCOMMITTED**. Until the user pushes, Lovable users on a
  fresh origin/main build would still see the old tab chip "Saved Slots (999)"
  — the working tree (what the preview builds) is correct.
* `origin/main` (4bdb431) predates item-5: its gallery route still carries the
  old `SlotLimitInfo` 999-base maths. It is replaced by the working tree's
  `GallerySurface` consolidation, which lands when the user pushes.
