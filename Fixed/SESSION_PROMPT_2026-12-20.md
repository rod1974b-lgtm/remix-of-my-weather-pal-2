# SESSION PROMPT — My Weather Pal · round 2026-12-20 (9 user-reported defects)

You are continuing long-running work on the **My Weather Pal** app (Lovable project).
Work in the project folder `C:\Users\LENOVO\Downloads\My Projects\My weather pal`.
All code changes go into the `Fixed` tree first, then must be synced into the root tree —
Lovable's preview reads the ROOT tree, so a round is not finished until the root copy is verified.
Never commit in the sandbox (git leaves an index.lock only the user can delete). Do not run git
status/add/commit in the mounted repo.

## User's report (2026-12-20, with 8 screenshots)

1. **Translation still broken in some parts of the app** — English strings leaking in
   non-English locales (screenshots 1 & 2: "Curated", "My Slots (1/999)", "Upgrade Slots",
   "Set Wallpaper", "Watercolor • Atmospheric" on the Art Gallery page; "Size", "Save", "Art
   Gallery", "Postcard", "Compare" on the wallpaper/postcard panel in a Thai session).
2. **Weather words don't appear on the 7-day forecast on the phone** — Desktop screenshot 1
   shows "Partly Cloudy" next to each day's icon; on the phone the words are missing.
3. **Weather buddy (mascot) is way too small on the phone** and the **settings button overlaps
   the buddy** (phone screenshots 5 & 6).
4. **Wallpaper doesn't apply to the full screen** when set — screenshot 4 shows the city photo
   filling only a card, not edge-to-edge.
5. **The "AI Gallery" in Settings is different from the other "AI Gallery" settings entry** —
   screenshot 2 shows two gallery affordances on the wallpaper panel ("AI Gallery →" top-right
   of the card AND the "Art Gallery" tile below) that don't look/behave the same way.
6. **Free-without-paying loophole still exists** — user says the "not paying for the app"
   loophole persists.
7. **All the slots aren't showing in the gallery** — screenshot 7 shows "Saved Slots (999)" tab
   with "Your Slots (1) / Unlimited Slots" and only 2 tiles: one used + one "Empty / + Upload
   Photo". The 999 unlocked slots don't render as tiles.
8. **Re-check ALL phone formatting** (general mobile layout pass, not just the items above).
9. **Day & Night summary paragraph for each day** — user wants the 7-day forecast to show,
   for every day, a two-part paragraph summary: "Day: <day condition, high temp> / Night:
   <night condition, low temp>" (e.g. "Day: Partly cloudy, up to 34° · Night: Clear, down to
   27°").
   **Grounding:** the Open-Meteo request in `src/lib/weather.ts` line ~576 requests
   `daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max`
   — `weather_code` here is the DAY-time code only. Steps:
   (a) change the `daily=` param to
   `weather_code_day,weather_code_night,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max,precipitation_probability`
   (Open-Meteo: `weather_code_day` / `weather_code_night` are the correct WMO day/night codes;
   `precipitation` (daily total) is optional but useful for "mm of rain" in the paragraph);
   (b) verify the response shape against a live API call (sandbox curl, don't guess key
   names) before wiring;
   (c) add `codeNight?: number` and `rainTotal?: number` to the daily entry type in
   `src/lib/weather.ts` + `weatherSafe.ts` normalizer (add `code_night`/`weather_code_night`
   to the alias lists alongside the existing CODE_KEYS handling);
   (d) render in `DailyForecast.tsx`: replace the single `condName` line with two compact
   lines per day at 360px — "☀️ Partly cloudy · 34°" (day) and "🌙 Clear · 27°" (night) —
   test both lines fit next to the day name + temps without overflow;
   (e) render in `ForecastDetailModal.tsx` (daily mode): a paragraph below the hero card,
   e.g. "Day: Partly cloudy, up to 34° · Night: Clear, down to 27° — 12mm rain expected";
   (f) new i18n keys: `day_summary_template`, `night_summary_template`, `rain_expected`
   (with `{{mm}}` interpolation), all 14 locales + .json mirrors;
   (g) negative control: a day entry missing `codeNight` must still render (fall back to
   `code` for both lines, no crash, no "undefined" text).

## Grounding already found (verify, don't re-derive)

- **7-day weather words (item 2):** `Fixed/my-weather-pal-2-main/src/components/DailyForecast.tsx`
  line ~83: the `condName` span has `className="text-xs hidden sm:inline truncate max-w-[100px]"`
  → **hidden on phones by design/accident.** Remove `hidden sm:inline` (or a better mobile layout
  so icon+word+temps still fit at 360px).
- **Mascot size/overlap (item 3):** `src/components/WeatherMascot.tsx` — stationary mode is
  `fixed top-16 right-3 sm:top-18 sm:right-6 z-40`, avatar is `w-13 h-13` (52px) with a 🐾
  change-mascot button at `absolute -bottom-1 -right-1 w-5 h-5`. The settings (AppMenu) control
  sits near the same corner; on the phone the two collide. Make the mascot visibly bigger on
  phones and resolve the overlap with the settings button (reposition or spacing, check both
  orientations + when the mascot speech bubble is open, `min-w-[210px]` can cover content).
- **Slots not showing (item 7):** `src/routes/gallery.tsx` line ~35
  (`const base = typeof tierConfig?.slots === "number" ? tierConfig.slots : 999;`) and
  `src/components/gallery-hooks/useGallerySlots.ts` lines 23-24
  (`effectiveSlots >= 999 → totalAllowed: 999, isUnlimited: true`). For unlimited tiers the
  gallery must not literally render 999 tiles; it should show a reasonable ladder of slot tiles
  (previous rounds built a "10-slot ladder" that was Fixed-only — check whether it's still
  present and wired, or whether it regressed). Also check `slotLayout.ts` / `slotLayout.test.ts`
  which document the earlier 4-padlock-on-unlimited bug.
- **Pay loophole (item 6):** known history: `?tx=` URL bypass was fixed (P1, with negative
  controls in `monetization.test.ts` lines 385-403: `?tx=` alone and `?tx=`+pending-tier must
  both fail with `no_payment`), promo redemption goes through `unlockTierDirectly` (ledger +
  receipt), and the 2026-12-14 audit flagged a **"Party Pack default"** defect: check
  `src/lib/mascots.ts` — mascots have `defaultTier` incl. `party_pack` (Golden Beaver), and
  `isMascotUnlocked()` at ~line 133-138 reads `weather:pro_tier` from localStorage. Audit for
  every path where a free user can end up with pro/perk state without a recorded receipt:
  (a) mascot defaultTier granting anything, (b) localStorage keys settable by devtools
  (tamper-evident ledger check — does anything *verify* the receipt ledger, or does it trust
  raw `weather:pro_tier`?), (c) promo code paths. The user says the loophole still exists, so
  find the exact remaining hole, fix it, and add a negative-control test for it.
- **Wallpaper full-screen (item 4):** `src/components/WeatherWallpaper.tsx` — `SIZE_CONFIG`
  heights are `h-24 sm:h-28` / `h-36 sm:h-40` / `h-48 sm:h-56`. The "wallpaper" is a bounded
  card. "Applies to the full screen" likely means the background should cover the whole page
  (100dvh, edge-to-edge, behind content) — clarify the intended behavior against how
  "Set Wallpaper" stores the selection (the `activeArtworkUrl` + card shell) and how the main
  screen consumes it; check `src/routes/index.tsx` / `__root.tsx` for where the background is
  painted.
- **Two different "AI Gallery" entries (item 5):** compare `src/components/AiGalleryModal.tsx`
  (the "Watercolor Art Gallery — My Weather Pal" modal in screenshots 3-4, with "City
  Landmarks / Saved Slots / AI Studio" tabs) vs `src/routes/gallery.tsx` (the "Art Gallery"
  page with "Curated / My Slots" tabs, screenshots 1 & 7) vs the "AI Gallery →" link inside
  `WeatherWallpaper.tsx`. They are three surfaces of one feature with inconsistent titles,
  tabs, and dark/light styling. Pick ONE canonical gallery (route page) and make the wallpaper
  panel + settings entry navigate to it; remove or rename the duplicates so "AI Gallery"
  always means the same thing.

- **Translation leaks (item 1):** project history: ~1,173 keys, 82 English-valued keys
  identified on 2026-12-17, 10 new keys added 2026-12-18 (both .ts + .json). Re-run the
  audit: every `t("key", "English fallback")` call site whose key is missing or English-valued
  in the active locale file. The screenshots prove leaks are still user-visible:
  "Curated", "Upgrade Slots", "My Slots", "Set Wallpaper", "Watercolor • Atmospheric",
  "Size", "Save", "Postcard", "Compare", "Art Gallery", "Unlimited Slots", "Empty",
  "Upload Photo", "Custom Upload", "Apply". Find each key (or confirm it has none), add it to
  ALL 14 locale .ts files AND the .json mirrors, and verify with the i18n test
  (snapshot count was 1,033 keys/11 ns at one point, later 1,136/1,173 — re-measure, don't
  trust the old number). Keep `nsMode:'fallback'` (see i18n namespace bug memory).
- **Full phone pass (item 8):** at 360px width, walk: main weather screen (hero, mascot,
  settings button, speech bubble), hourly strip, 7-day list (after item 2 fix), gallery
  modal tabs + slot grid, wallpaper/postcard/compare panel, outfit cards, settings modal.
  Flags: overflow, truncation, tap targets <44px, overlapping fixed elements, modals that
  exceed viewport.

## Working rules for this project (from memory — follow them)

- Edit ONE tree (Fixed) at a time; after all fixes pass, copy the changed files into root and
  verify the root copy compiles (tsc). Both trees must end byte-identical on the round's files.
- Verify: `tsc --noEmit` 0 errors, `eslint` 0 in the tree you changed, vitest for touched
  areas, and where a harness exists (VERIFY_ROOT.bat / sim_bat), run it; jsdom hangs through
  the Windows mount — run node tests inside the sandbox on the Linux mount path.
- Baseline + negative controls before claiming a fix (e.g. break the fix, watch the test
  fail, restore).
- Name the snapshot every number comes from. Check a fix is WIRED (reached at runtime), not
  just present in a file.
- Lovable must be able to build every file — no TS errors, no missing imports, keep files
  self-contained.
- Do NOT commit anything this round unless the user asks.
- Save memory entries at the end: what was fixed, what was NOT (and why), harness results,
  uncommitted state.

## Order of work

1. Translation leaks (item 1) — largest scope, but mechanical.
2. 7-day weather words on phone (item 2) — one-line class change + mobile layout check.
3. Slots ladder regression (item 7) — check if the 10-slot ladder from 2026-12-13 is wired.
4. Pay loophole (item 6) — audit + negative-control test.
5. Wallpaper full-screen (item 4).
6. Gallery unification (item 5).
7. Mascot size + settings overlap (item 3).
8. Whole-phone formatting pass (item 8).
9. Day/Night summary paragraphs (item 9) — API param + types + render in DailyForecast
   and ForecastDetailModal + i18n keys; do this before the phone pass so item 8 covers
   the new lines.
10. Sync to root, verify both trees (tsc + eslint + harness), write round report to
    `Fixed/ROUND_2026-12-20.md`, update memory.
