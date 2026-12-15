# SUPERSEDED — do not use this file

This first draft had two errors. Use **`Fixed\CI_INFRA_P3_2026-12-15.md`** instead.

What was wrong here:

- The `del "verification\pwa\.dbg.mjs"` lines were wrong. Root's `verification\pwa\` has no `.dbg`
  files — all four root ones live _inside_ `verification\pwa\pwa\` and are removed by the `rmdir`
  itself. Four more are tracked under `Fixed\my-weather-pal-2-main\verification\pwa\` and need `del`
  there, not here. Running these lines would just error.
- Item 3 said `bun.lock` was missing 38 declared deps. Measured at HEAD `75f4f15`, all **36** declared
  deps resolve (504 packages locked). The real problem is that 391 packages point at Lovable's private
  proxy and 109 entries have an empty resolved URL.

It also omitted the finding that actually matters: at HEAD, `bun run lint` (= `eslint .`) exits 1 with
**85 errors**, because `eslint.config.js` loads the prettier plugin. CI was already red, so gating
deploy on CI would have blocked every deploy.

Full, verified commands and results: `Fixed\CI_INFRA_P3_2026-12-15.md`.
