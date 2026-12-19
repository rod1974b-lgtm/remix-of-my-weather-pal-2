/**
 * sim_bat_selftest.mjs — validates sim_bat.mjs against cmd.exe semantics with known answers.
 * Test batch bodies use the block-per-line form (the same form RUN_ALL_CHECKS.bat uses);
 * one case deliberately uses the inline form to prove the harness REFUSES what it cannot
 * model, rather than silently doing nothing. A harness that cannot fail cannot pass.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// Default fixture folder moved off "/tmp/simtest" for the same reason sim_bat.mjs
// stopped hardcoding TEMP: a fixture folder left behind by an earlier sandbox session
// is owned by uid 65534 at mode 0644, and this session (uid 1040) cannot overwrite the
// fixtures inside it. os.tmpdir() is per-session, so a run cannot be poisoned by the
// last one. An explicit argv[2] still wins - RUN_ALL.bat passes %TEMP%\mwp-simtest.
const dir = resolve(process.argv[2] || join(tmpdir(), "simtest"));
// SIM used to default to the bare name "sim_bat.mjs", which resolve() took relative to
// the CURRENT WORKING DIRECTORY. Run this as `node Fixed\tools\sim_bat_selftest.mjs` -
// the command its own header suggests, and the one PULL_PUSH.bat documents - and every
// fixture spawned a path that does not exist, so all cases failed with MODULE_NOT_FOUND
// while sim_bat.mjs sat next to this file. Measured 2026-12-19: 1 passed / 21 failed from
// the repo root, 22 passed / 0 failed from Fixed\tools. A suite whose verdict depends on
// where you were standing when you typed it is not a suite. Default to this file's folder.
const SIM = resolve(process.argv[3] || join(dirname(fileURLToPath(import.meta.url)), "sim_bat.mjs"));

// makeBat wrote straight into `dir`, so pointing this at a directory that did not
// exist yet crashed with ENOENT on the very first fixture instead of running the
// self-test. Create it (and any parents) first.
mkdirSync(dir, { recursive: true });

// Two fixtures assert the POSITIVE branch of `if exist %~dp0known.txt`, but the file
// was never created, so on real cmd.exe as well as in the simulator that branch is
// never taken and those two cases failed forever. Create the file the fixtures
// reference; `absent.txt` / `nope.txt` are deliberately left missing so the
// `if not exist` assertions still mean something.
writeFileSync(`${dir}/known.txt`, "fixture for the if-exist positive branch\n");

function makeBat(name, body) {
  const p = `${dir}/${name}.bat`;
  writeFileSync(p, body.replace(/\n/g, "\r\n"));
  return p;
}
function run(p, env = {}) {
  const r = spawnSync("node", [SIM, p], {
    encoding: "latin1",
    env: { ...process.env, ...env },
    maxBuffer: 192 * 1024 * 1024,
  });
  return { code: r.status, out: ((r.stdout || "") + (r.stderr || "")).replace(/\r\n/g, "\n") };
}

let pass = 0,
  fail = 0;
function t(name, bat, expect, env) {
  const r = run(makeBat(name, bat), env);
  const okExit = expect.code === undefined || r.code === expect.code;
  const okOut = expect.contains.every((c) => r.out.includes(c));
  const outLines = r.out.split("\n").map((l) => l.trim());
  const okNot = (expect.absent || []).every((c) => !r.out.includes(c));
  const okAbsentLines = (expect.absentLines || []).every((c) => !outLines.includes(c));
  const ok = okExit && okOut && okNot && okAbsentLines;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}`);
  if (!ok) {
    console.log(`      exit want=${expect.code} got=${r.code}`);
    expect.contains.forEach((c) =>
      console.log(`      ${r.out.includes(c) ? "have" : "MISSING"}: ${c}`),
    );
    (expect.absent || []).forEach(
      (c) => r.out.includes(c) && console.log(`      SHOULD NOT HAVE: ${c}`),
    );
    console.log("      got:");
    r.out.split("\n").forEach((l) => console.log("        " + l));
  }
  ok ? pass++ : fail++;
}

// 1. %VAR% is expanded when the block is parsed; !VAR! when it executes. THE classic bug.
t(
  "delayed_vs_percent",
  `@echo off
setlocal enabledelayedexpansion
set "X=before"
(
set "X=after"
echo percent=[%X%]
echo delayed=[!X!]
)
echo outer=[%X%]
exit /b 0
`,
  { code: 0, contains: ["percent=[before]", "delayed=[after]", "outer=[after]"] },
);

// 2. if exist / if not exist on a path built from a var ending in a separator
t(
  "if_exist",
  `@echo off
set "D=%~dp0"
if exist "%D%known.txt" (
echo YES
) else (
echo NO
)
if not exist "%D%absent.txt" (
echo ABSENT-CORRECT
) else (
echo WRONG
)
exit /b 0
`,
  { code: 0, contains: ["YES", "ABSENT-CORRECT"], absent: ["NO", "WRONG"] },
);

// 3. if errorlevel 1 means errorlevel >= 1
t(
  "errorlevel_ge",
  `@echo off
if errorlevel 1 (
echo BAD
) else (
echo GOOD
)
exit /b 0
`,
  { code: 0, contains: ["GOOD"], absent: ["BAD"] },
);

// 4. a failing node must set errorlevel and take the FAIL branch (and goto must work)
t(
  "node_fails_takes_fail_branch",
  `@echo off
setlocal enabledelayedexpansion
node -e "process.exit(3)" > "%TEMP%\\simx.txt" 2>&1
set "RC=!errorlevel!"
if not "!RC!"=="0" (
echo FAIL-BRANCH rc=!RC!
goto :report
)
echo THIS-MUST-BE-SKIPPED
:report
exit /b !RC!
`,
  { code: 3, contains: ["FAIL-BRANCH rc=3"], absent: ["PASS-BRANCH", "THIS-MUST-BE-SKIPPED"] },
);

// 5. node success takes the PASS branch; 2>&1 is a redirection, not a command separator
t(
  "node_ok_and_redir",
  `@echo off
setlocal enabledelayedexpansion
node -e "console.log('hello from node')" > "%TEMP%\\simy.txt" 2>&1
set "RC=!errorlevel!"
if not "!RC!"=="0" (
echo FAIL-BRANCH
) else (
echo PASS-BRANCH
)
type "%TEMP%\\simy.txt"
exit /b 0
`,
  { code: 0, contains: ["PASS-BRANCH", "hello from node"], absent: ["FAIL-BRANCH"] },
);

// 6. goto out of a nested block to a later label
t(
  "goto_from_block",
  `@echo off
setlocal enabledelayedexpansion
set "FAIL=0"
if "1"=="1" (
set "FAIL=1"
echo entering-goto
goto :report
)
echo THIS-MUST-BE-SKIPPED
:report
echo at-report fail=!FAIL!
exit /b 0
`,
  { code: 0, contains: ["entering-goto", "at-report fail=1"], absent: ["THIS-MUST-BE-SKIPPED"] },
);

// 7. ") else (" chain, including an if nested inside the else block
t(
  "else_chain",
  `@echo off
if "a"=="b" (
echo THENBRANCH
) else (
echo ELSE-TAKEN
if "c"=="c" (
echo NESTED-ELSE-THEN
) else (
echo NESTED-ELSE-ELSE
)
)
exit /b 0
`,
  {
    code: 0,
    contains: ["ELSE-TAKEN", "NESTED-ELSE-THEN"],
    absent: ["THENBRANCH", "NESTED-ELSE-ELSE"],
  },
);

// 8. > truncates then >> appends, in order
t(
  "redirect_append",
  `@echo off
> "%TEMP%\\simlog.txt" echo first-line
>> "%TEMP%\\simlog.txt" echo second-line
type "%TEMP%\\simlog.txt"
exit /b 0
`,
  { code: 0, contains: ["first-line", "second-line"] },
);

// 9. exit /b value propagates as the process exit code
t(
  "exit_code",
  `@echo off
setlocal enabledelayedexpansion
set "FAIL=1"
exit /b %FAIL%
`,
  { code: 1, contains: [] },
);

// 10. single-line if forms
t(
  "single_line_if",
  `@echo off
if exist "%~dp0known.txt" echo DIRECT-YES
if not exist "%~dp0nope.txt" echo DIRECT-ABSENT-YES
if "1"=="2" echo DIRECT-NO
exit /b 0
`,
  { code: 0, contains: ["DIRECT-YES", "DIRECT-ABSENT-YES"], absent: ["DIRECT-NO"] },
);

// 11. set "NAME=VALUE" with spaces and a trailing backslash, then %NAME% concatenation
t(
  "set_quoted",
  `@echo off
set "P=C:\\Users\\LENOVO\\My Projects\\x\\"
set "SRC=%P%src"
echo SRC=[%SRC%]
exit /b 0
`,
  { code: 0, contains: ["SRC=[C:\\Users\\LENOVO\\My Projects\\x\\src]"] },
);

// 12. for /f capturing node --version
t(
  "for_f_version",
  `@echo off
for /f "tokens=*" %%v in ('node --version 2^>nul') do set "NODE_VER=%%v"
echo NODE=[%NODE_VER%]
exit /b 0
`,
  { code: 0, contains: ["NODE=[v"] },
);

// 13. NEGATIVE CONTROL: an LF-only file must be refused
writeFileSync(`${dir}/lf_only.bat`, "@echo off\r\necho hello\n");
const lf = run(`${dir}/lf_only.bat`);
const refused = lf.code === 9 && /REFUSING/i.test(lf.out);
console.log(`${refused ? "PASS" : "FAIL"}  harness_refuses_lf_file (negative control)`);
refused ? pass++ : fail++;

// 14. NEGATIVE CONTROL: goto to an unknown label must error
t(
  "unknown_goto_errors",
  `@echo off
goto :nowhere
echo unreachable
`,
  { code: 9, contains: ["goto to unknown label"] },
);

// 15. NEGATIVE CONTROL: inline "( ... ) else ( ... )" must be REFUSED, not silently skipped
t(
  "harness_refuses_inline_blocks",
  `@echo off
if "1"=="1" (echo ALPHA-RAN) else (echo BRAVO-RAN)
`,
  { code: 9, contains: ["UNSUPPORTED inline-block form"], absentLines: ["ALPHA-RAN", "BRAVO-RAN"] },
);

// 15b. NEGATIVE CONTROL - the defect that broke VERIFY_ROOT.bat on the user's machine
// (2026-12-11, "would was unexpected at this time." at stage [1b/8]). A self-BALANCED
// "( ... )" inside an echo inside a block. sim_bat closes blocks at a lone ')' line, cmd
// closes them at paren depth, so this file used to simulate green end to end. It must now
// be refused. If someone deletes the gate in sim_bat.mjs, this test fails.
t(
  "harness_refuses_balanced_paren_in_block",
  `@echo off
if "1"=="1" (
  echo so a fresh checkout (what CI and Lovable build) would not show them.
  echo LINE-AFTER-THE-BAD-ECHO
) else (
  echo ELSE-BRANCH
)
echo AFTER-BLOCK
`,
  {
    code: 9,
    contains: ["REFUSING TO SIMULATE", "paren-in-block"],
    absentLines: ["LINE-AFTER-THE-BAD-ECHO", "AFTER-BLOCK"],
  },
);

// 15c. and the fixed form must still run: the same block with ^( ^) is legal, closes where
// it should, and the statements after it execute. Without this pair the gate could be
// satisfied by refusing everything.
t(
  "escaped_paren_in_block_runs_normally",
  `@echo off
if "1"=="1" (
  echo so a fresh checkout ^(what CI and Lovable build^) would not show them.
  echo LINE-AFTER-THE-ESCAPED-ECHO
) else (
  echo ELSE-BRANCH
)
echo AFTER-BLOCK
`,
  { code: 0, contains: ["LINE-AFTER-THE-ESCAPED-ECHO", "AFTER-BLOCK"], absent: ["REFUSING"] },
);

// 15d. NEGATIVE CONTROL - the trailing help-text shape: '(' on one echo, ')' on another.
t(
  "harness_refuses_unbalanced_echo_paren",
  `@echo off
echo   stage 4 (its negative control 2
echo                             only runs where a real install exists)
echo AFTER-TAIL
`,
  { code: 9, contains: ["REFUSING TO SIMULATE"], absentLines: ["AFTER-TAIL"] },
);

// 16. a PASS must be reachable, not vacuous: with the real target-style structure the
//     summary lines actually get written to the log file
t(
  "log_lines_are_written",
  `@echo off
setlocal enabledelayedexpansion
set "LOG=%TEMP%\\simsum.txt"
> "%LOG%" echo header
node -e "console.log('ran')" > "%TEMP%\\s1.txt" 2>&1
type "%TEMP%\\s1.txt"
set "RC=!errorlevel!"
if not "!RC!"=="0" (
>> "%LOG%" echo FAIL  stage
) else (
>> "%LOG%" echo PASS  stage
)
type "%LOG%"
exit /b 0
`,
  { code: 0, contains: ["header", "ran", "PASS  stage"], absent: ["FAIL  stage"] },
);

// 17. findstr must find a /c:"quoted term". Two separate simulator bugs made it report
//     "not found" against a file that plainly contained the string:
//       (a) the flag-stripper was /[ivbrxlgsdmoun]*\b - the `*` matched a bare "/" at a
//           word boundary, so /c:"SHELL_CACHE" became :"SHELL_CACHE" and the quotes stayed
//           inside the search term;
//       (b) redirections were not stripped, so `findstr /c:"x" "f" >nul 2>&1` parsed the
//           FILE as "2>&1", the read failed, and errorlevel came back 1.
//     Together these made VERIFY_ROOT's stage 6 announce that HEAD's FIXED four-cache
//     service worker was the old single-cache one.
t(
  "findstr_finds_quoted_term",
  `@echo off
rem NO quote characters anywhere in the searched line. An earlier version of this test
rem wrote  = quoted-value  and the flag-stripper bug left a bare quote behind as
rem an extra search term - which matched the quotes in that very line, so the test passed
rem against the BUGGY code too. A vacuous test. Keep the target quote-free and the only
rem way to find the term is to parse /c:"..." correctly.
> "%TEMP%\\fs17.txt" echo const SHELL_CACHE = weather-pal-shell-v3;
findstr /c:"SHELL_CACHE" "%TEMP%\\fs17.txt" >nul 2>&1
if errorlevel 1 (
  echo NOTFOUND
) else (
  echo FOUNDIT
)
exit /b 0
`,
  { code: 0, contains: ["FOUNDIT"], absent: ["NOTFOUND"] },
);

// 17b. and absence must still be errorlevel 1 - a check that can only say FOUND proves
//      nothing, which is the whole lesson of the negative control.
t(
  "findstr_reports_absence",
  `@echo off
> "%TEMP%\\fs17b.txt" echo nothing relevant here
findstr /c:"SHELL_CACHE" "%TEMP%\\fs17b.txt" >nul 2>&1
if errorlevel 1 (
  echo CORRECTLY-MISSED
) else (
  echo WRONG
)
exit /b 0
`,
  { code: 0, contains: ["CORRECTLY-MISSED"], absent: ["WRONG"] },
);

// 18. mklink /J with quoted paths containing spaces. The old regex used ([^"\s]+), which
//     stopped at the first space: a junction into "My weather pal" pointed at ".../mnt/My",
//     every stage that borrowed the toolchain failed, and the failure looked like a defect
//     in the tree rather than in the simulator.
t(
  "mklink_target_with_spaces",
  `@echo off
rem Remove any junction left by an earlier run, otherwise a stale link from the previous
rem attempt hides the failure this case exists to catch.
if exist "%TEMP%\\lk18" rmdir "%TEMP%\\lk18"
mkdir "%TEMP%\\a b"
> "%TEMP%\\a b\\inside.txt" echo junction-ok
mklink /J "%TEMP%\\lk18" "%TEMP%\\a b"
type "%TEMP%\\lk18\\inside.txt"
exit /b 0
`,
  { code: 0, contains: ["junction-ok"] },
);

// 19. %VAR% inside a `for /f ... in ('...')` command string. cmd expands a line's
//     %VARS% when it PARSES it, and that includes the command inside the parentheses.
//     sim_bat ran that string through bash untouched, so
//         for /f "delims=" %%a in ('node "%GATE%" --value STAGED_COUNT "."') do set "X=%%a"
//     handed bash a literal "%GATE%", node found no such module, stdout was empty, and
//     X silently kept its default - while the .bat reported a real number to the user.
//     PULL_PUSH.bat reads STAGED_COUNT, AHEAD, BEHIND and HEAD exactly this way, and
//     `if "!AHEAD!"=="0"` never matches an empty value. Measured 2026-12-19 on a
//     two-line fixture: RESULT=[] from the sim, the right sha by hand.
//     The variable here is the COMMAND itself, not its argument. An earlier version of
//     this case put %MSG% in an argument position and PASSED even with the fix removed,
//     because runSimple() expands the loop BODY too - the literal `%MSG%` bash echoed
//     back was re-expanded on the way into `set`. Only a command string that cannot run
//     at all proves the command string was expanded.
t(
  "for_f_command_string_expands_percent_vars",
  `@echo off
setlocal enabledelayedexpansion
set "CMD=echo hi-from-command-string"
set "OUT=untouched"
for /f "delims=" %%a in ('%CMD%') do set "OUT=%%a"
echo RESULT=[!OUT!]
exit /b 0
`,
  { code: 0, contains: ["RESULT=[hi-from-command-string]"], absent: ["RESULT=[]", "RESULT=[untouched]", "RESULT=[%CMD%]"] },
);

// 19b. NEGATIVE CONTROL on 19: with the expansion genuinely removed from the harness,
//      this fixture MUST fail. It is the same shape as 19 but the variable is used as an
//      argument, where the body's own expansion hides the defect. Recorded so the next
//      person who writes a for /f test knows which position actually proves anything.
t(
  "for_f_argument_position_cannot_prove_expansion",
  `@echo off
setlocal enabledelayedexpansion
set "MSG=hi-from-argument"
set "OUT=untouched"
for /f "delims=" %%a in ('echo %MSG%') do set "OUT=%%a"
echo RESULT=[!OUT!]
exit /b 0
`,
  { code: 0, contains: ["RESULT=[hi-from-argument]"] },
);

console.log(`\nsim harness self-test: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
