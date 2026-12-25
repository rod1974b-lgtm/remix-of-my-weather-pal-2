# Why nothing has been reaching the app — 2026-12-25

## One-line answer

**The deploy job has never succeeded.** GitHub Actions cannot even load the action the deploy step
asks for, because **`cloudflare/pages-action` does not exist**. So every push since the pipeline was
written has produced a green CI and a dead deploy. Your changes have been committed and pushed
correctly — they just never left GitHub.

---

## The evidence

Checked against the live Actions history at
`github.com/rod1974b-lgtm/remix-of-my-weather-pal-2/actions` (not from the repo, not from memory):

| Run | Date | CI | Deploy | Deploy's error |
|-----|------|----|--------|----------------|
| Deploy#34 | 2026-12-25 | **#32 green** on `e1b0b8e` | **Failed (19s)** | `Unable to resolve action cloudflare/pages-action, not found` |
| Deploy#33 | 2026-12-24 | #31 **red** on `a480565` | Skipped | — (gate worked correctly) |
| Deploy#29 | 2026-12-19 | **#27 green** on `d32e263` | **Failed (25s)** | `Unable to resolve action cloudflare/pages-action, not found` |
| Deploy#27 | 2026-12-17 | **#25 green** on `bff9e43` | **Failed (11s)** | `Unable to resolve action cloudflare/pages-action, not found` |

- `https://github.com/cloudflare/pages-action` → **404**. That URL appears nowhere in Cloudflare's
  own Actions documentation.
- Cloudflare's actual action is **`cloudflare/wrangler-action`** (latest release v4.1.3, 2025-09-24).

**The Dec-24 "fix" was therefore wrong.** Changing `pages-action@v1` → `@v4` could not work: GitHub
resolves the *repository name* before the version tag, and the repository is not there. v1, v2, v3
and v4 all fail identically. That fix is documented in `Fixed/MY_WEATHER_PAL_AUDIT_2026-12-24.md`
and I have now corrected it in place there.

---

## Second defect: the deploy directory is the wrong kind of artifact

Even with a valid action, `deploy.yml:104-111` uploads `.output/public` to a **Cloudflare Pages**
project. This app is not a Pages build. It is a **Cloudflare Workers (ES-module) build**:

- `vite.config.ts:4` — Lovable's config runs nitro "build-only using cloudflare as a default target".
- `package.json` — `nitro 3.0.260603-beta` is a devDependency; `@tanstack/react-start` 1.168.60.
- `.output/nitro.json` — `"preset": "cloudflare-module"`, and it names its own deploy commands:
  `npx wrangler --cwd ./ dev` and `npx wrangler --cwd ./ deploy`.
- `.output/server/wrangler.json` — `"main": "index.mjs"`, `"assets": { "binding": "ASSETS",
  "directory": "../public" }`, `"compatibility_flags": ["nodejs_compat"]`, `"no_bundle": true`.

Uploading only `.output/public` serves the static shell and **drops the server**, which is what
`src/server.ts` (the SSR error wrapper), the server-route loaders and the server functions need.
Also: `.output/` is git-ignored (`.gitignore:13`), so a deploy job must run `bun run build` itself —
it cannot get the artifacts from the checkout. `wrangler` is not currently in `package.json`.

---

## Third finding: `myweatherpal.app` does not resolve

- `https://myweatherpal.app` → `ERR_NAME_NOT_RESOLVED` (the domain is not registered / not pointed).
- `https://my-weather-pal.cdn.cloudflare.net` → also does not resolve.
- `.output/public/robots.txt:16` still advertises `Sitemap: https://myweather-pal.lovable.app/sitemap.xml`.

The most likely truth: **the app is actually served by Lovable's own hosting**, and the GitHub
Actions deploy was never the route anything took. That is not verifiable from here — it needs your
answer.

---

## What IS in good shape (so this isn't all bad news)

- `origin/main` == local HEAD == `e1b0b8e`. `git diff HEAD` = **0 files**. Nothing is stuck uncommitted.
- `src/` and `Fixed/my-weather-pal-2-main/src/` are **identical** (`diff -rq` = no differences).
- The real feature work is committed: guide translations (14 languages present in all 9 blocks),
  hour/day modal wiring, `currentPlace={place}` now passed to `AiGalleryModal` (`WeatherView.tsx:303`),
  settings button (`data-app-settings-menu`), slots ladder, wallpaper full-screen, mascot sizing,
  search states (`searching` / `no_results` / `search_failed` all rendered at `routes/index.tsx:667-677`).
- The 2026-12-14 monetisation defects are closed in the pushed tree: no `?tx=` path survives,
  no dead thank-you listener, no raw `alert()` for tier mismatch. Promo redemption goes through
  `unlockTierDirectly`, and the modal requires an explicit checkout acknowledgement before unlocking.
- Dec 22 / 20 / 24 deploys were **Skipped**, not failed — that is the CI gate working as designed.

---

## The decision that has to be made first

I will not edit `deploy.yml` again until this is settled, because the two correct answers produce
completely different files:

**Option A — Lovable hosts the app.** Delete `.github/workflows/deploy.yml`. CI stays as a quality
gate. Deploying happens through Lovable. Also fix `robots.txt` / `sitemap.xml` and `VITE_APP_URL`
to name the real host.

**Option B — you own the deploy on Cloudflare.** Replace the step with `cloudflare/wrangler-action`
pointed at the nitro build (`--cwd .output/server` semantics), add `wrangler` to `devDependencies`,
and either commit a `wrangler.toml` (Workers name, account) or keep it generated at build time.

**Option C — the domain is the actual problem.** If the app is live on a Lovable URL and
`myweatherpal.app` is simply never connected, then connecting it (or changing `VITE_APP_URL` to the
URL that works) is the whole fix, and CI/deploy is a side issue.

Tell me which one matches how you actually get the app onto a phone, and I will build that.

---

## Smaller open items found while checking (not the cause of the above)

| Item | State |
|------|-------|
| `public/` payload | **38 MB**, of which 13 MB is two `.mp4` thank-you videos and 6 MB is 4 PNG tier art. `public/tier plans/ok` is a stray 1-byte file. |
| Two MP4s in `PRECACHE_URLS`? | The 8 `.webp` files were added to the SW precache on Dec 24 — worth confirming the 13 MB of MP4 is *not* precached on first visit. |
| Modals are not lazy-loaded | No `React.lazy`/`Suspense` in `src/` outside tests. Every modal ships in the initial bundle. |
| `loading="lazy"` | Present on 6 images; several others (notably the large tier-plan art) load eagerly. |
| Storage quota check before writes | Not implemented — `storage.ts` / `wallpaperStorage.ts` write to IndexedDB without `navigator.storage.estimate()`. |
| Geocoding fallback list | `photon` → `open-meteo` for search, `photon` → `bigdatacloud` for reverse. The old checklist item "add Open-Meteo as fallback" is already satisfied for search. |
| "No placeholder values in production" | `.env.example:17-25` still carries `your_google_pay_merchant_id_here`, `example`, `your_gateway_merchant_id_here`. That is normal for an example file, but it means no payment gateway is configured anywhere. |
| Payment verification | By design there is still **no payment provider confirmation** — unlocking rests on the user's own declaration, so every tier remains obtainable for free. This is a product decision, not a bug. |

---

*Written 2026-12-25. Every claim above was checked against the Actions run history, the pushed
commit, or a file in the repo. The superseded claim is recorded in memory as
`deploy-never-worked` so it cannot resurface as "deploy fixed".*
