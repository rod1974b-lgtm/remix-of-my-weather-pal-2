# Fixed/tools — helper scripts, deliberately OUTSIDE the app project

Nothing here is part of the app. They live outside `my-weather-pal-2-main` on purpose so that
`eslint .`, `tsc` and the vitest include globs never pick them up.

| file | what it does |
|---|---|
| `sim_bat.mjs` | Executes a Windows `.bat` file's control flow in the Linux sandbox by emulating cmd.exe semantics (`%VAR%` at parse time, `!VAR!` at execute time, `if errorlevel` / `if exist` / `if A==B`, `) else (`, nested blocks, `goto`, `set "K=V"`, `> file` / `>> file` / `2>&1` / `>nul`, `for /f`, `call <command>`). Refuses any file that is not CRLF-clean, because cmd.exe could not parse it either. `node <args>` runs for real. `SIM_STUB_NATIVE=1` substitutes a synthetic exit 0 for vitest/vite/eslint so the PASS branches can be exercised. |
| `sim_bat_selftest.mjs` | Validates `sim_bat.mjs` itself against cmd semantics with known answers, including three negative controls (an LF-only file must be refused; `goto` to an unknown label must error; an inline `( ... ) else ( ... )` must be refused rather than silently skipped). 16 checks. Run it before believing anything `sim_bat.mjs` says. |
| `audit_bats.mjs` | Structural audit of every `.bat` in the project: line endings, BOM, non-ASCII characters, label/goto resolution, paren balance, and known-invalid tool flags. |

Run order that is worth repeating after any `.bat` edit:

```
node Fixed/tools/sim_bat_selftest.mjs /tmp/simtest "$(pwd)/Fixed/tools/sim_bat.mjs"
node Fixed/tools/audit_bats.mjs
node Fixed/tools/sim_bat.mjs Fixed/my-weather-pal-2-main/RUN_ALL_CHECKS.bat
```

`sim_bat.mjs` does not model everything cmd does. It handles only the block-per-line form
(`if cond (` … `) else (` … `)`), which is the form these scripts use. If a future edit puts a
block inline on one line, it refuses loudly instead of guessing.
