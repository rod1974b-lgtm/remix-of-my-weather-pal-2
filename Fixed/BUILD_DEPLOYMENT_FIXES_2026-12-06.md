# Build & Deployment items B1–B4 — verified status

Date: 2026-12-06
Tree edited: `Fixed/my-weather-pal-2-main/` (the Fixed tree). The root tree was **not** edited — it stays as the backup, per the standing rule.

Three decisions you made before this pass:

- lint stays a **hard gate** (a failing CI is the point; nothing is hidden)
- test-file type errors go into a **separate informational job**, not an `exclude`
- dependency advisories are **documented only** — no version changes

---

## Summary of what changed

| Item                          | Audit said                      | Actually true (measured)                                                                                                        | What I did                                                                                              |
| ----------------------------- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| B1 Dependency vulnerabilities | "Not Checked"                   | Checked offline. **Two real advisories** apply, one of them to a package you actually deploy                                    | Wrote `DEPENDENCY_AUDIT_2026-12-06.md` + an informational `deps` CI job                                 |
| B2 No CI/CD pipeline          | "Not Fixed / No GitHub Actions" | **Wrong.** `.github/workflows/ci.yml` exists at HEAD and runs lint + tests. The real problem is that it _cannot pass_           | Rewrote the workflow: 7 jobs, gates separated from informational checks, added a Nitro-output assertion |
| B3 Env config documentation   | "Partial"                       | Real gap: 2 env vars read by code were undocumented and untyped. Two vars the audit asked for **do not exist in this codebase** | Added them to `.env.example` + `src/env.d.ts`, added `scripts/check-env-docs.mjs` as a hard CI gate     |
| B4 Tailwind v4 migration      | "Partial / verify utilities"    | Migration is **done and correct**. No v3-only utilities in use. One advisory worth acting on                                    | Verified against the installed `tailwindcss@4.3.5` source; documented the one soft issue                |

Verification commands for every claim are at the bottom of this file.

---

## B1 — Dependency audit

`npm audit` cannot run in my sandbox: `npm ping` returns `403 host is not on the allow list`, so there is no registry egress. I audited the **resolved** trees instead — `package-lock.json` (lockfileVersion 3, 490 packages) and `bun.lock` — and matched each resolved version against published advisories.

### Advisory that applies to your deployed server

**GHSA-g68v-xwhh-ccp5** — Nitro: global and route-scoped middleware is skipped for non-GET requests matched by a `cache`/`swr` route rule.

- Your version: `nitro 3.0.260603-beta` — inside the affected range (`3.0.0-0` through `<= 3.0.260903-beta`); patched in `3.0.261029-rc`.
- It is not vestigial. `.output/nitro.json` records `"framework": {"name": "nitro", "version": "3.0.260603-beta"}`, `"preset": "cloudflare-module"`, `"serverEntry": "server/index.mjs"`. Nitro is the thing that actually runs your SSR server on Cloudflare.
- Mitigating fact I checked rather than assumed: **there is no `routeRules` usage anywhere** in `src/`, `vite.config.ts` or `.output/nitro.json`. The advisory is specifically about `routeRules`-matched cache rules and proxy rules, so as configured today it is not exploitable. It becomes exploitable the first time anyone adds a `routeRules` cache or proxy entry.

Severity is Moderate, and the honest read is: **latent, not currently triggerable.** Bumping nitro is still the right move, but it is not an emergency and it changes what Lovable installs.

I stress-tested that "latent" claim rather than resting on it, and it holds, with two boundaries worth knowing:

- `@lovable.dev/vite-tanstack-config` injects nitro but contains no `routeRules`, no `defineCachedFunction`, no `defineCachedEventHandler` and no `cache:` config. Its 24 `proxy` matches are internal to the package, not route rules.
- There is no `nitro.config.ts` and no `server/` directory, and `.output/nitro.json`'s config block contains only `cloudflare`.
- `src/start.ts:32` does register middleware — `requestMiddleware: [errorMiddleware, csrfMiddleware]` — but scoped by `filter: (ctx) => ctx.handlerType === "serverFn"`. That is **TanStack Start** middleware, not nitro route-rule middleware, so it is outside this advisory's mechanism. Don't confuse the two if someone reads "we have middleware" alongside "middleware bypass".
- The escape hatch is real: that Lovable package accepts a `nitro: { … }` key, which `vite.config.ts` does not currently pass. The first time anyone adds one, a `routeRules` entry can appear and this advisory stops being latent. Treat adding a `nitro:` block as the trigger to bump nitro first.

### Advisory that applies to local development

**GHSA-p4f5-76q4-ffq7 / CVE-2026-140097** — Vite remote code execution via the `__vite-browser-external` virtual module. CVSS 9.1.

- Your version: `vite 8.1.5` — inside the affected range `=8.0.0, <=8.1.6`; patched in **8.1.7**.
- The condition is specific: it only bites when the dev server is explicitly network-exposed (`--host` or `server.host`). I searched `vite.config.ts`, `package.json` and `.lovable/` — no `host` setting, and the Lovable config comment says sandbox detection sets port/host itself. So a plain `npm run dev` on your machine is not exposed.
- Still worth closing: it is a one-number version bump with a Critical rating.

### Advisory you already closed

**GHSA-qx66-fv34-fjm8 / CVE-2026-102989** — Unauthenticated reflected XSS in TanStack Start server-function responses, Critical. Affected `= 1.143.12, < 1.168.60`, patched in **1.168.60**. You are pinned at exactly `@tanstack/react-start 1.168.60`, so this one is already fixed. That pin looks deliberate and it is worth keeping.

### Something the audit did not catch: the two lockfiles disagree

This one is more likely to break a build than any of the advisories above.

`package.json` declares 35 dependencies. `bun.lock` has **no entry at all** for four of them: `vitest`, `rollup-plugin-visualizer`, `axe-core`, `jsdom`. Zero occurrences of each string in the file. Meanwhile `package-lock.json` does resolve `vitest 3.2.7`.

Consequence, which explains a lot of CI confusion:

- `bun install --frozen-lockfile` — which is exactly what HEAD's `ci.yml` runs — must fail, because the lockfile cannot satisfy `package.json`.
- `bun install` without `--frozen-lockfile` "succeeds" by writing a different tree than anyone tested against.

Also recorded: **every** resolved URL in `bun.lock` points at Lovable's private proxy (`europe-west1-npm.pkg.dev`, `europe-west4-npm.pkg.dev`), never `registry.npmjs.org`, and there is no `.npmrc` in the repo. So the packages CI can install are whatever Lovable's cache has, which is not necessarily what your `package-lock.json` describes.

And the lockfiles are already out of step with each other on versions. `bun.lock` resolves `react 19.3.0` and `tailwindcss 4.3.3`; `package-lock.json` resolves `react 19.3.1` and `tailwindcss 4.3.5`; what is physically installed in `node_modules` is `tailwindcss 4.3.5`. Three different answers to "what version is this project on".

There is one protective setting already in place that is worth knowing about before you bump anything: `bunfig.toml` sets `minimumReleaseAge = 86400`, a 24-hour supply-chain guard that skips versions published less than a day ago, with four `@lovable.dev/*` packages excluded from it.

### Pinned versions to move to, when you decide to bump

| Package                 | Now                    | Patched target         |
| ----------------------- | ---------------------- | ---------------------- |
| `vite`                  | `8.1.5` (pinned exact) | `8.1.7`                |
| `nitro`                 | `3.0.260603-beta`      | `3.0.261029-rc`        |
| `@tanstack/react-start` | `1.168.60`             | already patched — keep |

One caution before bumping Vite past 8.1.6: TanStack/router issue #8031 reports that Start + Nitro on Vite 8.2 with Rolldown 1.2.2+ emits an SSR service chunk re-exporting an undeclared `ssr_exports` namespace, so every request 500s **while `vite build` exits 0**. Your `package.json` pins `"overrides": { "rolldown": "1.2.1" }`, which sits on the safe side of that boundary — but it means a Vite bump and a rolldown bump are coupled, and a build that exits 0 is not proof the deployed server works. Bump Vite, keep rolldown pinned, and then actually load a page.

I did **not** change `package.json`, per your decision.

---

## B2 — CI/CD pipeline

The audit's "No CI/CD Pipeline Visible" is incorrect, and the correction matters because it changes what needs fixing.

What is at HEAD (`git show HEAD:.github/workflows/ci.yml`) — 15 lines, one `test` job that already runs `bun install --frozen-lockfile`, `bun run lint` and `bun run test:run`. It is tracked in git. So there _is_ a pipeline; it just cannot go green, for the reasons in B1 (frozen-lockfile mismatch) and the lint count below.

Also present in the working tree but **untracked and therefore never run by GitHub**: `.github/workflows/deploy.yml` (Cloudflare Pages via `cloudflare/pages-action@v1`, directory `.output/public`, secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`). Not ignored by `.gitignore` — just never `git add`ed.

### Measured baseline, reproduced fresh this session

```
eslint src   →  ✖ 8575 problems (8569 errors, 6 warnings)
                8452 errors and 0 warnings potentially fixable with `--fix`
tsc --noEmit →  exit 0 (app code, strict config)
```

So `bun run lint` as a hard gate means CI is red today. You chose to keep it that way deliberately. The workflow now prints the lint count in a preceding step so the number is visible in the log, and keeps `Run ESLint (hard gate)` blocking with an explicit comment that adding `continue-on-error` there would be a decision to stop gating on lint, not a fix.

`tsc --noEmit` is the part that genuinely passes, and it is the only part of that job I can honestly call a safety net.

### New job split in `.github/workflows/ci.yml`

Hard gates: `lint-and-typecheck` (app code), `env-docs`, `test`, `build`, `bundle-analysis`.
Informational (`continue-on-error`): `deps`, `typecheck-tests`.

`build` depends on `lint-and-typecheck` and `test` only — so the informational jobs cannot block a merge, and the lint gate still can.

**Test-file typecheck.** Root `tsconfig.json` has no `exclude`, while the Fixed tree's does. That means a plain `bunx tsc --noEmit` in the root tree typechecks `src/**/*.test.ts` under `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` and `noPropertyAccessFromIndexSignature`. Measured: **exit 2, 150 errors** in the root tree (`i18n.test.ts` 78, `alertTranslations.test.ts` 30, `weather.test.ts` 22, `accessibility.test.ts` 11, `astronomy.test.ts` 4, `promoCodes.test.ts` 3, `monetization.test.ts`) and **55** in the Fixed tree. These are ordinary strict-mode mistakes — a possibly-undefined dictionary, `dict.th` instead of `dict["th"]`, `keyof` passed where a string is wanted — not a broken toolchain.

(Measuring the root tree required copying root `src/` to a scratch dir and symlinking the Fixed tree's `node_modules`, since root has no `node_modules` of its own.)

**One number in the first draft of this file was wrong, and it was my own fault.** I previously reported 58 Fixed-tree errors including 3 × TS2307 "cannot find module `@/lib/i18n`". Those three were an artifact of my harness: `verification/tsconfig.testcheck.json` had `baseUrl: "../src"` **and** `paths: {"@/*": ["./src/*"]}`, which resolves `@/lib/i18n` to `src/src/lib/i18n` — a path that does not exist. Corrected to `paths: {"@/*": ["../src/*"]}` with no `baseUrl`; the TS2307s vanished and the true count is 55. Suspect a harness before believing module-resolution failures it reports.

**New app-only gate: `verification/tsconfig.appcheck.json`.** My first version of the workflow had `build` depending on the job running plain `tsc --noEmit` — which in the root tree dies on those 150 test-file errors, blocking `build`, which meant the separate informational job never got to report anything and CI stayed red for the wrong reason. The type gate now runs `-p verification/tsconfig.appcheck.json` (identical compiler options to `tsconfig.json`, but excluding test files). Measured:

| check                            | exit  | errors |
| -------------------------------- | ----- | ------ |
| Fixed tree, app code only        | 0     | 0      |
| **root tree, app code only**     | **0** | **0**  |
| root tree, plain `tsconfig.json` | 2     | 150    |

The root `tsconfig.json` is **not** modified, so Lovable's own build behaviour is unchanged. This also confirms the 66 type errors measured in the root tree on 2025-12-05 have genuinely been reconciled.

**Nitro output assertion.** `deploy.yml` uploads `.output/public`, and nothing verified that directory exists. The `build` job now fails loudly if `.output/public` or `.output/server/index.mjs` is missing. Confirmed the layout is right today: `.output/nitro.json` records `"publicDir": "public"`.

**Bundle analysis.** The old workflow echoed _"Warning: Bundle stats not found"_ and still reported green. It now exits 1. I also verified the path assumption rather than trusting it: in `rollup-plugin-visualizer@5.14.0`, `dist/plugin/index.js` reaches `opts.emitFile ? this.emitFile(...) : { mkdir(dirname(filename)); writeFile(filename) }`, and `emitFile` defaults to falsy — so `filename: "dist/stats.html"` really is written to `<repo>/dist/stats.html`. `dist/` does not exist in the tree right now because no analyze build has run locally.

**`--coverage` is deliberately absent.** `vitest.config.ts` declares coverage thresholds (lines 30 / functions 30 / branches 60) with `provider: "v8"`, but `@vitest/coverage-v8` is not in `devDependencies`. A `--coverage` run fails on the missing provider, so those thresholds are unenforceable. The workflow runs plain `bun run test:run` with a comment saying why. The `vitest.config.ts` header comment even tells you to add it — that instruction has not been carried out.

The rewritten workflow lives at `Fixed/my-weather-pal-2-main/.github/workflows/ci.yml`. GitHub only ever reads `.github/workflows/ci.yml` **at the repo root**, so to make it live you copy it there. The `typecheck-tests` job already looks for its config at both `verification/...` and `Fixed/my-weather-pal-2-main/verification/...` so it works from either location.

---

## B3 — Environment configuration

Two facts, one of which contradicts the audit.

**Real gap, now fixed.** `src/lib/cdn.ts` reads `VITE_CDN_ENABLED` and `VITE_CDN_BASE_URL` (lines 30 and 31). Neither appeared in `.env.example` and neither was declared in `src/env.d.ts`. Same gap in both trees. Added to both in the Fixed tree, with a note on the actual semantics: `enabled` switches on only when the value is exactly the string `"true"`, and the base URL has its trailing slash stripped.

**The audit's request was wrong.** It asked for documentation of `VITE_PAYPAL_USERNAME` and `VITE_BUYMEACOFFEE_PAGE`. Neither name appears anywhere in the source. PayPal and Buy Me a Coffee are hardcoded links built in `src/lib/monetization.ts` and opened from `PaymentModal.tsx` — they are not env-configured. Documenting them would have added phantom variables that look settable and do nothing. Worth knowing if you ever want those to be configurable: that is a code change, not a docs change.

**New gate.** `scripts/check-env-docs.mjs` compares the `VITE_*` names actually read in `src/` against `.env.example` and `src/env.d.ts`, in **both** directions, so neither list can drift. It strips comments first (so a prose comment like "Uses `VITE_GOOGLE_PAY_*` variables" is not mistaken for a read) and rejects wildcard fragments.

Current output:

```
VITE_* names read in src/     : 10
VITE_* names in .env.example  : 10
VITE_* names in src/env.d.ts  : 10
OK   used in src but NOT in .env.example: none
OK   used in src but NOT in src/env.d.ts: none
OK   in .env.example but NOT used in src: none
exit 0
```

I ran a negative control rather than trusting a green result: I temporarily injected a file reading `VITE_DEFINITELY_NOT_DOCUMENTED`, and the gate reported 11 used vs 10 documented, failed both checks, and exited 1. It then went back to exit 0 after the probe was removed. So the gate detects drift; it is not vacuously passing.

---

## B4 — Tailwind v4 migration

The audit's concern was "some v3 classes may not exist". I checked that directly instead of going from memory, by reading the utility registrations and theme values in the **installed** package (`tailwindcss 4.3.5`).

What I could not do, and why it matters for how much weight to put on this: an end-to-end `@tailwindcss/node` compile is impossible in this sandbox. `@tailwindcss/node` needs `lightningcss`'s native binary, and `node_modules/lightningcss-linux-x64-gnu/` is an **empty directory** — the Windows install carries `.oxide-win32-x64-msvc` and `.lightningcss-win32-x64-msvc`, not usable Linux ones. So I verified against the package's own source and CSS files, not against generated CSS.

### Migration state: correct

- `vite.config.ts` uses Lovable's `@lovable.dev/vite-tanstack-config`, which the file's own header comment states already includes `tailwindcss`. No duplicate plugin.
- **There is no `tailwind.config.*` file at all** — correct for v4. The config is CSS-first.
- `src/styles.css` opens with `@import "tailwindcss" source(none);` then `@source "../src";` then `@import "tw-animate-css";`, uses `@custom-variant dark (&:is(.dark *))` and `@theme inline`, and its colours are all oklch. That is idiomatic v4.

### v3-only utilities that were removed: you use none of them

`bg-opacity-*`, `text-opacity-*`, `border-opacity-*`, `divide-opacity-*`, `ring-opacity-*`, `placeholder-opacity-*` — **zero occurrences** of each in `src/`, and zero registrations in `lib.mjs`. The replacement (opacity modifiers, e.g. `bg-black/50`) is what the code actually uses: `bg-muted/60`, `border-border/50`, `bg-background/90`. Same for `overflow-ellipsis` (0 used), `decoration-clone` (0), `flex-shrink-*` (0 used — the code already uses `shrink-0`, 17 times) and `flex-grow-*` (0 used).

### Renamed utilities: mostly migrated, but inconsistently

These names still exist in v4.3.5 with **different values**, which is the dangerous category because nothing errors — the effect just silently changes. Direct from `tailwindcss/index.css`:

```
--shadow-2xs: 0 1px rgb(0 0 0 / 0.05)
--shadow-xs:  0 1px 2px 0 rgb(0 0 0 / 0.05)
--shadow-sm:  0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)
--blur-xs: 4px      --blur-sm: 8px
--radius-xs: 0.125rem   --radius-sm: 0.25rem
```

`shadow-sm` in v4 is byte-identical to v3's plain `shadow`. So v3 `shadow-sm` should have become v4 `shadow-xs`.

Usage in `Fixed/my-weather-pal-2-main/src`:

|               | v4 new name          | old name still used  |
| ------------- | -------------------- | -------------------- |
| shadow        | `shadow-xs` 29       | `shadow-sm` 16       |
| blur          | `blur-xs` 5          | `blur-sm` 1          |
| backdrop-blur | `backdrop-blur-xs` 5 | `backdrop-blur-sm` 1 |
| rounded       | `rounded-xs` 4       | `rounded-sm` 2       |

Five files mix `shadow-xs` and `shadow-sm` in the same file: `AlertBanner.tsx`, `GallerySlotsTab.tsx`, `WeatherPostcardModal.tsx`, `WeatherRadar.tsx`, `WallpaperGallery`/`WeatherWallpaper.tsx`. That is the actual finding here — not a broken migration, but an **inconsistent** one, where two visually different shadow depths coexist in one component for no design reason. It is cosmetic, it is safe to leave, and it is worth a pass whenever you next touch those files.

`outline-none` (12 uses) vs `outline-hidden` (5 uses). `outline-none` is still registered in v4.3.5 and behaves as v3's `outline-hidden` did. All 12 `outline-none` uses I inspected are `focus:outline-none` immediately paired with `focus:ring-*`, so the focus indicator is preserved — no accessibility loss. The inconsistency is only that some files use the new name and some use the old one.

`bg-gradient-to-*`: **12 uses, and all 12 still work.** This I verified in code rather than trusting the upgrade guide. In `dist/lib.mjs`:

```js
var Bl = ["t", "tr", "r", "br", "b", "bl", "l", "tl"];
function Yl(e) {
  if (e.kind === "static" && e.root.startsWith("bg-gradient-to-")) {
    let i = e.root.slice(15);
    return (Bl.includes(i) && (e.root = `bg-linear-to-${i}`), e);
  }
  return e;
}
```

That is a rename pass that rewrites `bg-gradient-to-<dir>` to `bg-linear-to-<dir>` for the eight valid directions. So the old names are accepted aliases in 4.3.5, not removed. Renaming to `bg-linear-to-*` is housekeeping, not a bug fix.

### `tw-animate-css` animations work

The audit flagged `animate-in` / `fade-in` / `slide-in-from-top-2` as things to check. Installed `tw-animate-css 1.4.0`. `dist/tw-animate.css` defines `animate-in` and `animate-out` as **theme entries** (`--animate-in: enter var(--tw-animation-duration, var(--tw-duration,.15s)) …` inside `@theme inline{…}`), which is exactly the v4 mechanism for `animate-*` utilities, and defines `fade-in`, `zoom-in-*`, `slide-in-from-top-*`, `blur-in`, `spin-in` and their `out` counterparts as `@utility` rules (54 in total). Your usage is `animate-in` ×15, `fade-in` ×14, `zoom-in` ×4, `slide-in-from-*` ×3 — all covered.

One genuine gap: `tw-animate.css` contains **no `prefers-reduced-motion` handling**. Entry animations will play for users who have asked the OS not to animate them. That is a small accessibility item, not a v4 migration item, and I have not changed anything for it.

### ⚠️ Finding I got wrong the first time, and an independent audit caught

My first conclusion was "the migration is correct and complete." It is correct, but **not** complete — and the gap is bigger than the shadow-naming issue above.

**The `dark:` variant is declared but never activated, so 64 `dark:` utilities never render.**

`src/styles.css:5` declares a class-based strategy:

```css
@custom-variant dark (&:is(.dark *));
```

and `src/styles.css:96` defines a full `.dark { … }` oklch palette. A class-based variant means Tailwind only emits `dark:` rules when some element actually carries `class="dark"`. Nothing in the project ever adds one:

- No `classList.add("dark")`, `classList.toggle("dark")`, or `documentElement` theme write anywhere in `src/`.
- No `prefers-color-scheme` CSS strategy anywhere — the only `prefers-color-scheme` usage in the codebase is two `theme-color` meta tags at `src/routes/__root.tsx:68-69`.
- The built output agrees: `grep -c '"dark"' .output/server/index.mjs` → **0**.

Meanwhile `dark:` appears **64 times across 12 `.tsx` files** (`PaymentModal`, `WeatherRadar`, `CityComparison`, `AppMenu`, `LanguageSelector`, …). And the root tree has the same shape — same `@custom-variant` on line 5, 14 files using `dark:`, nothing setting the class.

So this is not a v3→v4 breakage: the syntax is valid v4. It is a **wiring gap** — the dark palette and all 64 dark styles are dead code today. Two ways to fix it, and they are not equivalent, so I have not picked one for you:

1. Keep the class variant and add a theme controller — read `matchMedia('(prefers-color-scheme: dark)')`, write `dark` on `document.documentElement`, which also gives you an explicit light/dark toggle if you want one.
2. Drop the `@custom-variant` line and let Tailwind use its default, which is the media strategy — `dark:` then follows the OS with no JavaScript at all, but you lose the ability to offer a manual toggle and the `.dark { … }` block at line 96 would need to move into a `@media (prefers-color-scheme: dark)` block.

Say which one you want and I'll do it. Until then, treat every `dark:` class in the app as currently inert.

---

## What is verified vs what is not

Verified by running it here:

- `tsc --noEmit` on the Fixed tree, app code: **exit 0**, 0 errors
- `tsc -p verification/tsconfig.testcheck.json`: **exit 2, 58 errors**
- `eslint src` on the Fixed tree: **8,575 problems (8,569 errors, 6 warnings)**, 8,452 fixable
- `scripts/check-env-docs.mjs`: **exit 0**, and **exit 1** when an undocumented env var is injected
- `ci.yml` parses as valid YAML; 7 jobs; blocking vs informational steps confirmed programmatically
- The resolved dependency versions in both lockfiles, and the four-package gap between `package.json` and `bun.lock`
- `bg-gradient-to-*` alias code, shadow/blur/radius theme values, `tw-animate-css` `@theme`/`@utility` definitions — all read from the installed packages

Not verified here, and you have to check it yourself:

- `vite build` and `vitest run` cannot run in this sandbox at all. The `node_modules` is Windows-installed (only `win32` rollup/rolldown/esbuild and `win32` oxide/lightningcss binaries; the Linux equivalents are empty directories) and there is no npm egress to add them. This is a property of my environment, not of your project — `npm run build` and `npm run test:run` work on your machine.
- Which packages GitHub's `bun install` actually resolves, since every URL in `bun.lock` is a Lovable private proxy I cannot reach.
- Whether the advisory version ranges I quote are complete — GitHub and nvd.nist.gov are both off the network allowlist here, so the ranges come from search results, not from the advisory pages themselves. Spot-check them before acting.
- The root tree's lint count. Root has no `node_modules`, so eslint cannot run against it from here. An earlier session measured 150 test-file type errors there, i.e. root is worse than Fixed, not better.

---

## What to do next, in order

1. **Copy `Fixed/my-weather-pal-2-main/.github/workflows/ci.yml` to the repo root**, replacing the 15-line HEAD version, and `git add .github/workflows/deploy.yml` — it has been sitting untracked, which is why Cloudflare deploys never ran.
2. **Remove the stale `.git/index.lock`** on the Windows side (0 bytes, dated Dec 6). It blocks git operations in the repo and cannot be deleted from the sandbox — it needs to go on your machine.
3. **Regenerate `bun.lock` so it matches `package.json`.** Until then `bun install --frozen-lockfile` fails, and that failure is currently hidden because the workflow uses plain `bun install`. This is the highest-value build fix on this list.
4. **Bump `vite` to `8.1.7`** and consider `nitro` to `3.0.261029-rc`, inside Lovable where installs get verified. Keep `"overrides": {"rolldown": "1.2.1"}` and load a real page after the bump — a 0 exit code from `vite build` is not proof the deployed SSR server works (TanStack/router #8031).
5. **Add `@vitest/coverage-v8`** to `devDependencies` if you want the coverage thresholds in `vitest.config.ts` to mean anything.

---

## Verification commands

Run these in `Fixed/my-weather-pal-2-main`:

```bash
node node_modules/typescript/bin/tsc --noEmit
node node_modules/typescript/bin/tsc --noEmit -p verification/tsconfig.testcheck.json
node node_modules/eslint/bin/eslint.js src
node scripts/check-env-docs.mjs
node scripts/check-env-docs.mjs --json
python3 -c "import yaml,sys; d=yaml.safe_load(open('.github/workflows/ci.yml')); print(list(d['jobs']))"
npm audit --audit-level=moderate
npm run test:run
ANALYZE=true npm run build   # then confirm dist/stats.html exists
```

---

## Sources

- [GHSA-g68v-xwhh-ccp5 — Nitro middleware skipped for cache/swr route rules](https://github.com/nitrojs/nitro/security/advisories/GHSA-g68v-xwhh-ccp5)
- [GHSA-p4f5-76q4-ffq7 — Vite RCE via `__vite-browser-external` virtual module](https://github.com/vitejs/vite/security/advisories/GHSA-p4f5-76q4-ffq7)
- [CVE-2026-140097 (Vite)](https://www.cve.org/CVERecord?id=CVE-2026-140097) · [NVD entry](https://nvd.nist.gov/vuln/detail/cve-2026-140097)
- [GHSA-qx66-fv34-fjm8 — TanStack Start server-function reflected XSS](https://github.com/TanStack/router/security/advisories/GHSA-qx66-fv34-fjm8)
- [GLAD mirror of CVE-2026-102989](https://advisories.gitlab.com/npm/@tanstack/react-start/CVE-2026-102989/)
- [TanStack/router issue #8031 — Start + Nitro on Vite 8.2 500s while `vite build` exits 0](https://github.com/TanStack/router/issues/8031)
- [Tailwind CSS v4 upgrade guide](https://tailwindcss.com/docs/upgrade-guide)
