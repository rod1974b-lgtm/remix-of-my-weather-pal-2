# verification/

Reproducible harness behind `Fixed/MEDIUM_PRIORITY_VERIFICATION.md`. Nothing here is imported by
the app — it is tooling only, and it does not modify `node_modules` or any source file.

## Why it exists

`vitest` cannot run inside Claude's Linux sandbox: `node_modules` was installed on Windows, so only
`win32` rollup/rolldown/esbuild native binaries are present, and the sandbox has no npm registry
egress to fetch a Linux set. `tsc` is pure JavaScript, so it _does_ run — and that made a workaround
possible: compile `src` and the test files to ESM with `tsc`, then run them under plain Node with a
shim that supplies `describe` / `it` / `expect` / `vi`.

On your own machine you do not need any of this. `npm run test:run` runs vitest natively. This
harness exists so the claim "227 tests pass" is evidence rather than an assumption.

## Files

| File                      | Purpose                                                                                                                        |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `build.sh`                | `tsc` → ESM for `src/**` and the test files; renames `.js` → `.mjs`; rewrites `@/...` imports; stands in for `import.meta.env` |
| `tsconfig.harness.json`   | Compile settings for the source tree (strictness relaxed — this is a runner, not the real gate)                                |
| `tsconfig.tests.json`     | Compile settings for `*.test.ts` + `test-setup.ts`                                                                             |
| `rewrite.mjs`             | Rewrites `@/...` and extensionless relative imports to real `.mjs` paths                                                       |
| `rewrite2.mjs`            | Same for test files whose sibling imports lost their extension                                                                 |
| `hooks.mjs`               | Node loader hook mapping the bare specifier `vitest` → `vshim.mjs` (non-destructive)                                           |
| `vshim.mjs`               | The shim: jsdom setup, `vi.fn`, the `expect` matcher set, `describe`/`it` nesting with correct hook inheritance and ordering   |
| `run.mjs`                 | Runs one compiled suite                                                                                                        |
| `run-all.sh`              | Runs all seven suites, one process each, prints the tally                                                                      |
| `tsconfig.testcheck.json` | Typechecks the **test** files under the app's own strict flags — see "Finding: the test files do not typecheck" below          |
| `out/`                    | Generated compile output — safe to delete, `build.sh` recreates it                                                             |

## Usage

```bash
cd Fixed/my-weather-pal-2-main/verification
bash build.sh
bash run-all.sh
```

Run a single suite:

```bash
node run.mjs out/lib/monetization.test.mjs
```

## The two semantics that had to be right

Both of these produced false test failures before they were fixed, and both are easy to get wrong
in any hand-rolled harness:

1. **`vi.resetAllMocks()` semantics.** `@vitest/spy`'s `mockReset()` clears the _current_
   implementation but calls fall back to the **original** one (`state.getOriginal()`). A shim that
   sets the implementation to `undefined` instead silently neuters a `localStorage` mock the moment
   any suite calls `afterEach(() => vi.resetAllMocks())` — which `weather.test.ts` does. That was
   the single largest source of phantom failures.
2. **Hook ordering and inheritance.** Vitest runs `afterEach` innermost-suite-first, with setup-file
   hooks last, and `beforeEach` declared on an outer `describe` applies to nested suites. Getting
   the order backwards broke `accessibility.test.ts` (its `beforeEach` appends a container, its
   `afterEach` removes it) and dropped `localStorage.clear()` for every nested block in
   `weather.test.ts`.

If a custom harness reports failures, validate the harness against a suite you already know passes
before treating the failures as real.

## Finding: the test files do not typecheck

`tsconfig.json` excludes `src/**/*.test.ts`, so the app typechecks and the tests never do —
`npm run build` is green while the test sources contain 58 type errors.

```bash
node node_modules/typescript/bin/tsc -p verification/tsconfig.testcheck.json
#  30  src/lib/alertTranslations.test.ts
#  21  src/lib/weather.test.ts
#   4  src/lib/astronomy.test.ts
```

Three mechanical patterns, all from strict flags the app already obeys: `possibly undefined` when
indexing a dictionary in a loop; `TS4111` for `dict.th` instead of `dict["th"]`; and
`keyof AlertDictionary` where a `string` is expected. The risk is not runtime behaviour — the suites
do pass — it is that a typo'd language code or key name still compiles and still passes, because the
index signatures absorb it. Worth wiring as `"test:types": "tsc -p verification/tsconfig.testcheck.json --noEmit"`.
