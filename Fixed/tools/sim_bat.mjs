/**
 * sim_bat.mjs — cmd.exe semantics simulator, used to EXECUTE the control flow of the repaired
 * RUN_ALL_CHECKS.bat in the Linux sandbox (there is no cmd.exe here). Verification aid only.
 *
 * It refuses any .bat that is not CRLF-clean with no bare CR, because cmd.exe would not parse
 * such a file either — so the line-ending property is enforced, not merely asserted.
 *
 * Semantics modelled:
 *   @echo off/on, rem and :: comments, setlocal enabledelayedexpansion, endlocal, pause, chcp,
 *   exit /b N
 *   %VAR% is expanded when a statement/block is PARSED; !VAR! when it EXECUTES
 *   %~dp0 / %~f0 / %~n0 / %~d0 / %~p0 script modifiers (modifiers then arg number)
 *   if [not] errorlevel N / if [not] exist <path> / if A==B
 *   both the block form and the single-line "if <cond> <command>" form, with ") else (" chains
 *   nested ( ) blocks; labels and goto reachable from any depth
 *   set "K=V" and set K=V, cd /d, where node, type, echo / echo., del, findstr /i /c:"x" f
 *   for /f "tokens=*" %v in ('cmd') do <stmt>
 *   > file, >> file, 2>&1 (a redirection, not a command separator), top-level & chaining
 *   `node <args>` runs for real.
 *
 * SIM_STUB_NATIVE=1 replaces the vitest/vite/eslint invocations with a synthetic exit 0 so the
 * PASS branches can also be exercised: those three need the Windows-native rollup/rolldown
 * binaries and this checkout's node_modules was installed on Windows.
 */
import {
  readFileSync,
  existsSync,
  writeFileSync,
  unlinkSync,
  mkdirSync,
  rmSync,
  lstatSync,
  statSync,
  copyFileSync,
  readdirSync,
  symlinkSync,
} from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { resolve, dirname, basename, join, normalize } from "node:path";

const batPath = resolve(process.argv[2] || "");
if (!batPath || !existsSync(batPath)) {
  console.error("usage: node sim_bat.mjs <path.bat>");
  process.exit(9);
}
// %~1 .. %~9 in the batch file refer to these. `let` because `call :label args`
// swaps them for the duration of the subroutine, exactly as cmd does.
let argv = process.argv.slice(3);
const argvStack = [];

const raw = readFileSync(batPath, "latin1");
const stats = {
  crlf: (raw.match(/\r\n/g) || []).length,
  bareLF: (raw.match(/(^|[^\r])\n/g) || []).length,
  bareCR: (raw.match(/\r(?!\n)/g) || []).length,
  nonAscii: (raw.match(/[^\x00-\x7F]/g) || []).length,
};
console.log(`[sim] file         = ${batPath}`);
console.log(`[sim] CRLF pairs   = ${stats.crlf}`);
console.log(`[sim] bare LF / CR = ${stats.bareLF} / ${stats.bareCR}`);
console.log(`[sim] non-ASCII    = ${stats.nonAscii}`);
if (stats.bareLF || stats.bareCR) {
  console.log("[sim] REFUSING TO SIMULATE: cmd.exe cannot parse these line endings.");
  process.exit(9);
}

/* ------------------------------ parse ------------------------------ */
const src = raw.split("\r\n");
const root = [];
const stack = [{ arr: root, owner: null }];
const flatTop = [];
const inlineBlocks = [];
const echoParenImbalance = [];

for (let idx = 0; idx < src.length; idx++) {
  const lineNo = idx + 1;
  const t = src[idx].trim();
  if (!t) continue;
  if (/^rem\b/i.test(t) || t.startsWith("::")) continue;

  if (/^\)\s*else\s*\($/.test(t)) {
    if (stack.length < 2) throw new Error(`line ${lineNo}: ') else (' with no open block`);
    const closed = stack.pop();
    if (!closed.owner) throw new Error(`line ${lineNo}: 'else' with no owning 'if'`);
    closed.owner.elseArr = [];
    stack.push({ arr: closed.owner.elseArr, owner: closed.owner });
    continue;
  }
  if (/^\)$/.test(t)) {
    if (stack.length < 2) throw new Error(`line ${lineNo}: stray ')'`);
    stack.pop();
    continue;
  }

  const node = { line: lineNo, text: t, then: null, elseArr: null };
  stack[stack.length - 1].arr.push(node);
  if (stack.length === 1) flatTop.push(node);

  // Does this statement open a block? Ignore parens inside quotes.
  const bare = node.text.replace(/"[^"]*"/g, '""').replace(/'[^']*'/g, "''");
  const head = bare.split(/\s+/)[0];
  if (bare.endsWith("(") && !/^echo$/i.test(head)) {
    node.then = [];
    stack.push({ arr: node.then, owner: node });
    continue;
  }
  // A '(' that opens a block mid-line (e.g. `if A (cmd1) else (cmd2)` on one line) is valid
  // cmd but out of scope for this harness. Refuse it loudly - silently running nothing would
  // produce a false verdict. Parentheses that are merely echoed text are data, not blocks,
  // but they are counted for balance because inside a block cmd uses paren depth to find
  // the block end, so an unbalanced paren in echoed text is a real parsing hazard.
  // `for ... in (...) do ...` parentheses are the for clause itself, not a block.
  const isForClause = /^for[ \t]/i.test(bare) && /\bdo[ \t]/i.test(bare);
  const isEchoish = /^echo$/i.test(head) || /^(>>?|<>|<|>)$/.test(head) || /^>>?[ \t]/.test(bare);
  if (/\(/.test(bare) && !isEchoish && !isForClause) inlineBlocks.push(`line ${lineNo}: ${t}`);
  if (isEchoish) {
    // Drop escaped parens first. `^(` and `^)` are what a correct fix looks like, and
    // counting them made the harness warn about lines that were already safe - a false
    // alarm is how a warning gets ignored, and this one needed to be listened to.
    const echoBare = bare.replace(/\^\(|\^\)/g, "");
    let d = 0;
    for (const c of echoBare) {
      if (c === "(") d++;
      else if (c === ")") d--;
    }
    if (d !== 0) echoParenImbalance.push(`line ${lineNo}: ${t}`);
  }
}
if (stack.length !== 1) {
  console.log("[sim] PARSE ERROR: " + (stack.length - 1) + " block(s) left open");
  process.exit(9);
}

if (inlineBlocks.length) {
  console.log("[sim] UNSUPPORTED inline-block form (harness scope is block-per-line):");
  inlineBlocks.forEach((l) => console.log("      " + l));
  process.exit(9);
}

if (echoParenImbalance.length) {
  console.log("[sim] WARNING: echoed text has unbalanced parentheses - inside a block cmd counts");
  console.log("[sim]         parens to find the block end, so these can cut a block short:");
  echoParenImbalance.forEach((l) => console.log("      " + l));
}

/* THE HOLE THIS CLOSES (2026-12-11)
 * This harness closes a block when it meets a line that is just ')' - see the parse loop
 * above. cmd.exe does not do that. cmd finds the end of a block by COUNTING unquoted,
 * unescaped parentheses across physical lines. An echo carrying a self-balanced "( ... )"
 * inside an if-block is therefore invisible here and fatal on a real PC.
 *
 * Proof it was a real hole, not a hypothetical: on 2026-12-11 VERIFY_ROOT.bat aborted on the
 * user's machine at stage [1b/8] with "would was unexpected at this time." (line 139's echo
 * carried "(what CI and Lovable build)"). The same file ran end to end here - all stages PASS,
 * SIM_EXIT=0. echoParenImbalance could not catch it either: that check only fires on UNBALANCED
 * echoes, and this pair was balanced.
 *
 * A simulator whose block model differs from the target's cannot certify the target, so this
 * refuses instead of reporting green. A PASS from a mismatched model is exactly the false
 * assurance that cost the user a wasted run.
 * The detector lives in paren_check.mjs (with its own selftest); audit_bats.mjs runs the same
 * check as part of RUN_ALL.bat's TOOLS stage. */
try {
  const { analyse } = await import("./paren_check.mjs");
  const { defects, endDepth } = analyse(src);
  if (defects.length || endDepth !== 0) {
    console.log("[sim] REFUSING TO SIMULATE: cmd.exe and this harness disagree about where the");
    console.log("[sim]         blocks end, so a PASS from here would be meaningless.");
    console.log(
      "[sim]         cmd counts parentheses across lines; this harness matches a lone ')' line.",
    );
    console.log(`[sim] ${defects.length} paren-in-block defect(s):`);
    for (const d of defects) {
      console.log(`[sim]      line ${d.line}: ${d.note}`);
      console.log(`[sim]         ${d.text}`);
    }
    if (endDepth !== 0) console.log(`[sim]      file ends with ${endDepth} block(s) still open`);
    console.log("[sim] Fix: node Fixed\\tools\\paren_check.mjs <this .bat> --fix");
    process.exit(9);
  }
} catch (e) {
  console.log("[sim] REFUSING TO SIMULATE: could not load paren_check.mjs - " + e.message);
  console.log("[sim] Without it this harness cannot know whether its block model matches cmd's.");
  process.exit(9);
}

const labelIndex = new Map();
// cmd lets `goto end` find a label written `:end` - the colon is optional on the
// target. Keys are therefore stored WITHOUT the colon so both spellings resolve.
// (BUILD_CHECK.bat and RUN_DEV.bat both write `goto end` against `:end`, so the
// previous colon-sensitive lookup made the simulator abort on two of your scripts.)
const labelKey = (s) => String(s).toLowerCase().replace(/^:/, "");
flatTop.forEach((n, i) => {
  if (/^:[A-Za-z]/.test(n.text)) labelIndex.set(labelKey(n.text), i);
});

/* ------------------------------ state ------------------------------ */
// TEMP was hardcoded to "/tmp". Verified cause of the failure, measured not guessed:
// /tmp itself is 0777 and a NEW name in it writes fine; what fails is a name an
// EARLIER sandbox session already created there. Those leftovers are owned by uid
// 65534 (nobody) at mode 0644, and this session runs as uid 1040, so truncating them
// is refused - EACCES. Four of the sixteen self-tests redirect to %TEMP%\simx.txt,
// simy.txt, simlog.txt and simsum.txt, and an earlier run of this same self-test had
// already made exactly those four files. So the harness reported "12 passed, 4
// failed" and the four failures were stale files from a previous session, not cmd
// semantics. It looked like the simulator had lost the ability to model redirections.
// os.tmpdir() is a per-session path here, so the collisions cannot recur, and it is
// also genuinely what Windows hands you in TEMP. mkdirSync because a redirection
// assumes the directory exists - true of Windows TEMP, not of a sandbox path.
// Real Windows runs are unaffected: cmd supplies TEMP itself and this table is only
// consulted for variables missing from the inherited environment.
const TMP = tmpdir();
mkdirSync(TMP, { recursive: true });
const env = { TEMP: TMP, DATE: "2026-12-06", TIME: "12:00:00" };
let projectDir = dirname(batPath);
let errorlevel = 0;
let echoOn = false;
let delayed = false;
const STUB = process.env.SIM_STUB_NATIVE === "1";
const unhandled = new Set();

function look(name) {
  if (/^errorlevel$/i.test(name)) return String(errorlevel);
  for (const k of [name, name.toLowerCase(), name.toUpperCase()])
    if (env[k] !== undefined) return env[k];
  return "";
}

// %~dp0 etc: modifier letters (d drive, p path, f full, n name, a attrs, s short, t time)
// followed by the argument number. Modifier letters are FIXED, so "%~dp0known.txt" is
// %~dp0 followed by the literal text "known.txt" - not a modifier called "dp0known".
function scriptMods(s) {
  return s.replace(/%~([dpfastn]*)(\d*)/g, (_, mods, argNo) => {
    if (!argNo || argNo === "0") {
      if (mods === "dp") return dirname(batPath) + "/";
      if (mods === "f") return batPath;
      if (mods === "n") return basename(batPath);
      if (mods === "d") return dirname(batPath).split("/")[0] || "/";
      if (mods === "p") return dirname(batPath);
      if (mods === "") return batPath;
    }
    // %~1 .. %~9 are the batch file's own arguments. "%~1" with no modifier is the
    // first argument, which is how a script picks up its mode/parameter. Without this
    // the value silently became "" and a mode-branching script ran its default path.
    if (mods === "") {
      const a = argv[Number(argNo) - 1];
      return a === undefined ? "" : a;
    }
    unhandled.add("%~" + mods + argNo);
    return "";
  });
}
function pct(s) {
  // cmd's rule: in a batch file '%%' is an escaped literal percent, %NAME% is a variable.
  // Hold '%%' out of the way so it cannot be read as an empty variable pair.
  let t = scriptMods(s).replace(/%%/g, "\u0002");
  t = t.replace(/%([^%]+)%/g, (_, n) => look(n));
  return t.replace(/\u0002/g, "%");
}
function dly(s) {
  return s.replace(/!([^!]+)!/g, (_, n) => look(n));
}
// normalize() is not optional. A cmd path like "Fixed\..\My weather pal" becomes
// "Fixed/../My weather pal" here, and resolve() leaves a ".." segment untouched when
// it is not the first thing in the string - so the path silently named a directory
// called "..\My weather pal" that does not exist. Every copy then failed while the
// checks that only needed the toolchain link still reported PASS. That is how a
// verification script passes for the wrong reason.
function P(p2) {
  return normalize(resolve(String(p2).replace(/\\/g, "/")));
}

/* token readers */
function readWord(s) {
  s = s.replace(/^\s+/, "");
  if (s[0] === '"') {
    const e = s.indexOf('"', 1);
    return { tok: s.slice(1, e), rest: s.slice(e + 1) };
  }
  const m = /^(\S+)([\s\S]*)$/.exec(s);
  return m ? { tok: m[1], rest: m[2] } : { tok: "", rest: "" };
}
// A path may be quoted and may contain spaces, so read to the closing quote, or (when
// unquoted) up to a redirection operator / end of line.
function readPath(s) {
  s = s.replace(/^\s+/, "");
  if (s[0] === '"') {
    const e = s.indexOf('"', 1);
    return { tok: s.slice(1, e), rest: s.slice(e + 1) };
  }
  const m = /^([\s\S]*?)(?=(?:[ \t]+>>?)|(?:[ \t]+>[ \t])|$)/.exec(s);
  return { tok: (m ? m[1] : s).trim(), rest: m ? s.slice(m[0].length) : "" };
}

function splitCommands(text) {
  const out = [];
  let cur = "";
  let q = null;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      cur += c;
      if (c === q) q = null;
      continue;
    }
    if (c === '"' || c === "'") {
      q = c;
      cur += c;
      continue;
    }
    if (c === "&") {
      // "2>&1", ">&2", "1>&2" are one redirection, not two commands
      const prev = cur.match(/(?:^|[\s])(\d*)>$/);
      const nxt = text.slice(i).match(/^&(\d*)/);
      if (prev && nxt) {
        cur += c;
        continue;
      }
      out.push(cur);
      cur = "";
      continue;
    }
    cur += c;
  }
  out.push(cur);
  return out.map((x) => x.trim()).filter(Boolean);
}

function shellArgs(s) {
  const out = [];
  let cur = "";
  let q = null;
  for (const c of s) {
    if (q) {
      if (c === q) q = null;
      else cur += c;
      continue;
    }
    if (c === '"' || c === "'") {
      q = c;
      continue;
    }
    if (/\s/.test(c)) {
      if (cur) {
        out.push(cur);
        cur = "";
      }
      continue;
    }
    cur += c;
  }
  if (cur) out.push(cur);
  return out;
}

const readf = (f) => (existsSync(P(f)) ? readFileSync(P(f), "latin1") : null);
function writeFile(f, text, append) {
  const body = String(text).replace(/\r\n/g, "\n").replace(/\n/g, "\r\n");
  if (append) writeFileSync(P(f), (readf(f) || "") + body);
  else writeFileSync(P(f), body);
}

class Jump {
  constructor(to) {
    this.to = to;
  }
}
// Thrown by `exit /b N` when it is inside a `call :label` subroutine: it returns to
// the statement after the CALL and leaves errorlevel = N. In the main body the same
// statement ends the script. predeploy.bat has 29 `call :label` uses and RUN_ALL.bat
// branches entirely through subroutines, so without this a simulated run either fell
// through a subroutine into the next one or exited the whole script at its first `exit /b`.
class ReturnJump {
  constructor(code) {
    this.code = code;
  }
}
const dirStack = [];

function runRaw(textIn) {
  // no % expansion: used for `for` statements whose %%v loop variable must survive
  const t = textIn.trim();
  if (!t) return;
  const fm = matchFor(t);
  if (!fm) {
    runSimple(t);
    return;
  }
  const inner = (fm.cmd || "")
    // cmd.exe expands %VAR% when a line is PARSED, and that includes the command
    // string inside `for /f ... in ('...')`. Without pct() here, a statement like
    //   for /f "delims=" %%a in ('node "%GATE%" --value STAGED_COUNT "."') do ...
    // was handed to bash with "%GATE%" still in it, node could not find a module
    // named %GATE%, stdout came back empty, and the loop variable silently kept its
    // default. Measured 2026-12-19 on a two-line fixture: RESULT=[] while the same
    // command run by hand printed the sha. The three --value reads in PULL_PUSH.bat
    // (STAGED_COUNT, AHEAD, BEHIND) therefore looked simulated but were not - and an
    // empty !AHEAD! means `if "!AHEAD!"=="0"` never fires. A for /f whose command
    // string cannot resolve its variables is the same false green this harness exists
    // to catch. %% inside the command string becomes a literal %, as cmd does.
    .split("\r\n").map((l) => pct(l)).join("\r\n")
    .replace(/2\^>[ \t]*nul/gi, "2>/dev/null")
    .replace(/[ \t]>[ \t]*nul\b/gi, " >/dev/null");
  const r = spawnSync("bash", ["-c", inner], { encoding: "latin1", cwd: projectDir });
  const first = ((r.stdout || "") + "").split(/\r?\n/)[0] || "";
  let body = fm.body.split(`%%${fm.var}`).join(first);
  body = body.split(`%${fm.var}`).join(first);
  runSimple(body);
  errorlevel = r.status === null ? 1 : r.status;
}

/* `for /f` accepts an options string, and it is OPTIONAL: `for /f %%a in ('cmd') do`
 * is legal and is what predeploy.bat line 13 uses to build the ANSI escape character.
 * Requiring "tokens=*" meant that line, and anything else without the explicit options,
 * was reported as unhandled and simply never ran - so ESC was empty and the colour codes
 * in the output were wrong rather than missing loudly. */
function matchFor(t) {
  const m =
    /^for[ \t]+\/f[ \t]+(?:"([^"]*)"[ \t]+)?%{1,2}(\w)[ \t]+in[ \t]+\((?:'([^']*)'|"([^"]*)"|`([^`]*)`)\)[ \t]+do[ \t]+([\s\S]+)$/i.exec(
      t,
    );
  if (!m) return null;
  const cmd = m[3] !== undefined ? m[3] : m[4] !== undefined ? m[4] : m[5];
  return { var: m[2], cmd, opts: m[1] || "", body: m[6] };
}

function runSimple(textIn) {
  let t = textIn.trim();
  if (!t) return;
  // Nested `if A if B cmd` reaches here after the outer condition was consumed.
  // runSimple had no if handler at all, so the inner test was filed as "unhandled"
  // and silently did nothing - the script carried on as if the test had been false.
  if (/^if\b/i.test(t)) {
    exec({ line: 0, text: t, then: null, elseArr: null });
    return;
  }
  t = pct(t);
  if (delayed) t = dly(t);
  if (echoOn) console.log("C:\\> " + t);

  if (/^@?echo\s+off$/i.test(t)) {
    echoOn = false;
    return;
  }
  if (/^@?echo\s+on$/i.test(t)) {
    echoOn = true;
    return;
  }
  if (/^setlocal\b/i.test(t)) {
    if (/enabledelayedexpansion/i.test(t)) delayed = true;
    return;
  }
  if (/^endlocal\b/i.test(t)) {
    delayed = false;
    return;
  }
  if (/^pause\b/i.test(t)) {
    console.log("Press any key to continue . . .  [sim: skipped]");
    return;
  }
  if (/^chcp\b/i.test(t)) {
    console.log("[sim] chcp " + t.slice(4).trim());
    return;
  }
  if (/^exit\s*\/b\b/i.test(t)) {
    const m = t.match(/exit[ \t]*\/b[ \t]*([\s\S]*)$/i);
    let v = m ? m[1].trim() : "0";
    // `exit /b %VAR%` : the value is a variable, so it must be expanded before use.
    if (/^%|!/.test(v)) v = dly(pct(v)).trim();
    const code = Number(v);
    throw new ReturnJump(Number.isNaN(code) ? 0 : code);
  }

  // set "NAME=VALUE" — quotes delimit the whole assignment, including spaces and a
  // trailing backslash. Otherwise set NAME=VALUE with optional surrounding quotes.
  const sq = t.match(/^set[ \t]+"([^="]+?)=([\s\S]*)"$/i);
  if (sq) {
    env[sq[1].trim()] = sq[2];
    return;
  }
  const dq = t.match(/^set[ \t]+([^="]+?)="([\s\S]*)"$/i);
  if (dq) {
    env[dq[1].trim()] = dq[2];
    return;
  }
  const plain = t.match(/^set[ \t]+([^="]+?)=([\s\S]*)$/i);
  if (plain) {
    env[plain[1].trim()] = plain[2].trim();
    return;
  }

  if (/^cd[ \t]+\/d[ \t]+/i.test(t)) {
    projectDir = P(readPath(t.replace(/^cd[ \t]+\/d[ \t]+/i, "")).tok);
    return;
  }
  if (/^cd[ \t]+/i.test(t)) {
    projectDir = P(readPath(t.replace(/^cd[ \t]+/i, "")).tok);
    return;
  }

  if (/^where[ \t]+node\b/i.test(t)) {
    errorlevel = spawnSync("bash", ["-c", "command -v node >/dev/null 2>&1"]).status === 0 ? 0 : 1;
    return;
  }

  if (/^type[ \t]+/i.test(t)) {
    const c = readf(readPath(t.replace(/^type[ \t]+/i, "")).tok);
    if (c === null) {
      console.log("The system cannot find the file specified.");
      errorlevel = 1;
    } else {
      process.stdout.write(c.replace(/\r\n/g, "\n"));
      errorlevel = 0;
    }
    return;
  }

  if (/^findstr\b/i.test(t)) {
    // Supports: findstr [/i] [/v] [/c:"lit" | lit] [more literals] "file"
    // Previously only the exact shape `/i /c:"x" file` matched, so `findstr /c:"x"`,
    // several search terms, or an unquoted path were filed as unhandled and the
    // diagnostic output the script wanted to print simply never appeared.
    // cmd.exe applies redirections itself, so they must be removed before the terms
    // and the file are parsed. Without this, `findstr /c:"x" "file" >nul 2>&1` parsed
    // its FILE as the token "2>&1", the read failed, and errorlevel came back 1 - a
    // positive check reported "not found" against a file that plainly contained the
    // string. That is how this simulator reported HEAD's four-cache service worker as
    // the old single-cache one.
    const rest = t
      .replace(/^findstr\b/i, "")
      .replace(/[ \t]*(\d*>>?)[ \t]*(?:"[^"]*"|[^\s"]+)/g, " ");
    const ci = /(^|[ \t])\/i\b/.test(rest);
    const invert = /(^|[ \t])\/v\b/.test(rest);
    // `+`, not `*`: with `*` the regex matched a bare "/" followed by a word
    // boundary, which ate the slash of /c:"term" and left the quotes inside the
    // search term. A term containing quotes matches nothing, so findstr reported
    // "not found" against a file that plainly contained it.
    const body = rest.replace(/(^|[ \t])\/[ivbrxlgsdmoun]+\b/g, " ");
    const terms = [];
    const litRe = /\/c:"([^"]*)"/g;
    let lm;
    while ((lm = litRe.exec(body))) terms.push(lm[1]);
    const leftover = body.replace(/\/c:"[^"]*"/g, " ");
    const fileMatch = /"([^"]+)"[ \t]*$/.exec(leftover.trim());
    let fileTok = null;
    if (fileMatch && /\.[a-z0-9]{1,5}$/i.test(fileMatch[1])) {
      fileTok = fileMatch[1];
      for (const w of leftover.slice(0, leftover.lastIndexOf(fileMatch[1])).trim().split(/\s+/))
        if (w) terms.push(w);
    } else {
      const words = leftover.trim().split(/\s+/).filter(Boolean);
      if (words.length) {
        fileTok = words[words.length - 1];
        words.slice(0, -1).forEach((w) => terms.push(w));
      }
    }
    if (!terms.length || !fileTok) {
      unhandled.add(t);
      return;
    }
    const c = readf(fileTok.replace(/"/g, "").replace(/\\/g, "/"));
    if (c === null) {
      errorlevel = 1;
      return;
    }
    const matchOne = (line) =>
      terms.some((q) => (ci ? line.toLowerCase().includes(q.toLowerCase()) : line.includes(q)));
    const hits = c.split(/\r?\n/).filter((l) => (invert ? !matchOne(l) : matchOne(l)));
    // Honour `> file` / `>nul` locally. cmd applies redirections itself; printing the
    // hits anyway dumped a whole source file into the middle of a stage's output.
    // (Parsed here rather than reusing the outer `file`: that binding is declared
    // further down this function and a reference here would hit the TDZ.)
    const toNul = /[ \t]*\d*>>?[ \t]*nul\b/i.test(t);
    const outRedir = t.match(/[ \t]*(\d*>>?)[ \t]*"([^"]+)"/);
    if (toNul) {
      /* discarded, as cmd does */
    } else if (outRedir) {
      writeFile(outRedir[2], hits.map((l) => l + "\r\n").join(""), outRedir[1] === ">>");
    } else {
      hits.forEach((l) => console.log(l));
    }
    errorlevel = hits.length ? 0 : 1;
    return;
  }

  // for /f "tokens=*" %v in ('cmd') do <stmt>
  const fm = t.match(
    /^for[ \t]+\/f[ \t]+"tokens=\*"[ \t]+%{1,2}(\w)[ \t]+in[ \t]+\((?:'([^']+)'|`([^`]+)`)\)[ \t]+do[ \t]+([\s\S]+)$/i,
  );
  if (fm) {
    const inner = (fm[2] || fm[3] || "")
      .replace(/2\^>[ \t]*nul/gi, "2>/dev/null")
      .replace(/[ \t]>[ \t]*nul\b/gi, " >/dev/null");
    const r = spawnSync("bash", ["-c", inner], { encoding: "latin1", cwd: projectDir });
    const first = ((r.stdout || "") + "").split(/\r?\n/)[0] || "";
    let body = fm[4].split(`%%${fm[1]}`).join(first);
    body = body.split(`%${fm[1]}`).join(first);
    runSimple(body);
    return;
  }
  if (/^for\b/i.test(t)) {
    unhandled.add(t);
    return;
  }

  // redirections
  let file = null,
    append = false,
    cmd = t;
  let m = t.match(/^(>>?)[ \t]+"([^"]+)"[ \t]+([\s\S]*)$/);
  if (m) {
    append = m[1] === ">>";
    file = m[2];
    cmd = m[3];
  } else {
    m = t.match(/^([\s\S]*?)[ \t](>>?)[ \t]+"([^"]+)"(?:[ \t]+2>&1)?$/);
    if (m) {
      append = m[2] === ">>";
      file = m[3];
      cmd = m[1].trim();
    }
  }
  const trunc = cmd.match(/^>[ \t]+"?([^"\s]+)"?[ \t]*([\s\S]*)$/);
  if (trunc) {
    writeFileSync(P(trunc[1]), trunc[2] ? trunc[2].trim() + "\r\n" : "");
    return;
  }

  // `call <command>` (not `call :label`) runs the command and keeps errorlevel
  cmd = cmd.replace(/^call[ \t]+(?!:)/i, "");

  if (/^del\b/i.test(cmd)) {
    try {
      unlinkSync(
        P(
          cmd
            .replace(/^del[ \t]+/, "")
            .replace(/"/g, "")
            .split(/\s+/)[0],
        ),
      );
    } catch {}
    return;
  }

  // A `call :label` reached here came from a single-statement form such as
  // `if X call :sub`. Same semantics as the block form.
  const cl = /^call[ \t]+(:[A-Za-z]\w*)([\s\S]*)$/i.exec(cmd);
  if (cl) {
    invokeLabel(cl[1], cl[2]);
    return;
  }

  if (/^node[ \t]+/.test(cmd)) {
    // nul redirections (>nul, 2>nul, 1>nul, >>nul) are redirections in cmd, never arguments.
    let toNul = false;
    let r = null;
    let nodeCmd = cmd.replace(/[ \t]*(\d*>>?)[ \t]*nul\b/gi, (_, spec) => {
      if (spec.startsWith("2")) toNul = true;
      return "";
    });
    nodeCmd = nodeCmd.replace(/[ \t]+2>&1$/, "");
    // Backslash -> slash is needed for Windows PATHS, but it must never be applied to
    // a `node -e "..."` script body. Applying it to everything turned the inline
    // scripts' own escapes into garbage - /\s\[/ became /s[/ and `[^\]]` became `[^]`,
    // a SyntaxError - so any .bat that used `node -e` for a config check failed for a
    // reason that had nothing to do with the check.
    const raw = shellArgs(nodeCmd).slice(1);
    const args = [];
    let literalNext = false;
    for (const a of raw) {
      if (literalNext) {
        args.push(a);
        literalNext = false;
        continue;
      }
      if (/^-e$|^--eval$|^--print$/.test(a)) {
        args.push(a);
        literalNext = true;
        continue;
      }
      // `-e<script>` glued together is also legal; split it so the body stays literal.
      const glued = /^(-e)(?!-)([\s\S]+)$/.exec(a);
      if (glued && /^[^a-zA-Z]/.test(glued[2])) {
        args.push(glued[1], glued[2]);
        continue;
      }
      args.push(a.replace(/\\/g, "/"));
    }
    const native = args.some((a) => /[/\\](vitest\.mjs|vite\.js|eslint\.js)$/.test(a));
    let code, textOut;
    if (native && STUB) {
      code = 0;
      textOut = `[sim stub] ${basename(args[0])} ... -> synthetic exit 0 (Windows-native rollup/rolldown binary absent here)\n`;
    } else {
      r = spawnSync("node", args, {
        encoding: "latin1",
        cwd: projectDir,
        maxBuffer: 192 * 1024 * 1024,
      });
      code = r.status === null ? 1 : r.status;
      textOut = (r.stdout || "") + (r.stderr || "");
    }
    errorlevel = code;
    if (toNul && !file) {
      // stderr discarded; stdout still shown, as cmd would
      process.stdout.write((r.stdout || "").replace(/\r\n/g, "\n")); // stderr was redirected to nul
      return;
    }
    if (file) writeFile(file, textOut, append);
    else process.stdout.write(textOut.replace(/\r\n/g, "\n"));
    return;
  }

  if (/^echo(\.|$|[ \t])/i.test(cmd)) {
    const msg = cmd === "echo." ? "" : cmd.replace(/^echo[ \t]?\.?/, "");
    if (file)
      writeFile(file, msg + "\r\n", append); // echo to a file always ends the line
    else console.log(msg);
    errorlevel = 0;
    return;
  }

  if (runFileOp(cmd)) return;

  unhandled.add(cmd);
}

/* ------------------------------------------------------------------
 * File and directory commands.
 *
 * These were previously "unhandled": a script that built a scratch tree with
 * mkdir/copy/xcopy and then ran node against it got a silent no-op for every
 * setup step, so the node stage failed for the wrong reason and the failure
 * said nothing about the real cause. Handled here so the simulator can follow
 * a script that prepares a scratch tree.
 *
 * THE ONE RULE THAT MATTERS: rmdir /s on a symlink or junction must NOT follow
 * it. On Windows `rmdir /s <junction>` deletes the junction and nothing else,
 * but a naive recursive delete would walk into the folder it points at and
 * destroy a real node_modules. That is modelled here on purpose so a script
 * written carelessly fails in the simulation the way it would on Windows.
 * ------------------------------------------------------------------ */
function runFileOp(cmd) {
  // mkdir "DIR"  /  md DIR
  let m = cmd.match(/^(?:mkdir|md)[ \t]+(.+)$/i);
  if (m) {
    const dir = P(stripQuotes(m[1]));
    try {
      mkdirSync(dir, { recursive: true });
      errorlevel = 0;
    } catch (e) {
      console.log(`[sim] mkdir failed: ${dir}: ${e.code || e.message}`);
      errorlevel = 1;
    }
    return true;
  }

  // rmdir [/s] [/q] "DIR"
  m = cmd.match(/^rmdir[ \t]+(.+)$/i);
  if (m) {
    const flags = m[1];
    const recursive = /\/s\b/i.test(flags);
    const dir = P(stripQuotes(flags.replace(/\/[sqg]+\b/gi, "")));
    if (!existsSync(dir)) {
      console.log(`[sim] rmdir: the system cannot find the file specified - ${dir}`);
      errorlevel = 1;
      return true;
    }
    let st;
    try {
      st = lstatSync(dir);
    } catch {
      errorlevel = 1;
      return true;
    }
    const isLink = st.isSymbolicLink();
    if (isLink) {
      // Plain rmdir removes the link. cmd.exe refuses /s on a junction only when
      // the target is a mount point it considers protected; either way the TARGET
      // contents survive. Removing the target is never correct here.
      unlinkSync(dir);
      errorlevel = 0;
      return true;
    }
    try {
      rmSync(dir, { recursive, force: true });
      errorlevel = 0;
    } catch (e) {
      console.log(`[sim] rmdir failed: ${dir}: ${e.code || e.message}`);
      errorlevel = 1;
    }
    return true;
  }

  // mklink /J "LINK" "TARGET"   (junction; no admin rights needed on Windows)
  m = cmd.match(/^mklink[ \t]+\/[jJ][ \t]+([\s\S]+)$/);
  if (m) {
    // Quoted arguments may contain spaces, and "My weather pal" does. The old regex
    // used ([^"\s]+), which stopped at the first space: the junction target became
    // ".../mnt/My", a dangling path, so every stage that borrowed the toolchain
    // reported a failure that had nothing to do with the tree under test. shellArgs
    // honours the quotes.
    const mk = shellArgs(m[1]);
    if (mk.length < 2) {
      console.log("[sim] mklink: need LINK and TARGET");
      errorlevel = 1;
      return true;
    }
    const link = P(mk[0].replace(/\\/g, "/"));
    const target = P(mk[1].replace(/\\/g, "/"));
    try {
      mkdirSync(dirname(link), { recursive: true });
      symlinkSync(target, link, "dir");
      console.log(`[sim] mklink /J ${link} -> ${target}`);
      errorlevel = 0;
    } catch (e) {
      console.log(`[sim] mklink failed: ${e.code || e.message}`);
      errorlevel = 1;
    }
    return true;
  }

  // copy [/y] SRC DEST
  m = cmd.match(/^copy[ \t]+(.+)$/i);
  if (m) {
    const args = shellArgs(m[1]).filter((a) => !/^\/[iy]$/i.test(a));
    if (args.length < 2) {
      unhandled.add(cmd);
      return true;
    }
    const srcDir = resolvePathArg(args[0]);
    const dstArg = resolvePathArg(args[1]);
    errorlevel = copyMaybe(srcDir, dstArg) ? 0 : 1;
    return true;
  }

  // xcopy /i /q /y SRCDEST   (also the quoted trailing-backslash form)
  m = cmd.match(/^xcopy[ \t]+(.+)$/i);
  if (m) {
    // `xcopy /i /q /y "SRC" "DST"`: the capture group starts AT "/i", so a pattern
    // requiring a leading space left the first flag in place and the whole command
    // copied from a file named "/i". Anchor with ^ as well as whitespace.
    const rest = m[1].replace(/(?:^|[ \t]+)\/[a-z]+\b/gi, "").trim();
    const q = rest.match(/^"([^"]+)"[ \t]+"([^"]+)"?/);
    let src, dst;
    if (q) {
      src = q[1];
      dst = q[2];
    } else {
      const a = shellArgs(rest);
      if (a.length < 2) {
        unhandled.add(cmd);
        return true;
      }
      src = a[0];
      dst = a[1];
    }
    src = src.replace(/[ \t]+$/, "");
    // `copy /y "x\*"` style: expand a trailing wildcard
    const srcAbs = resolvePathArg(src);
    const dstAbs = resolvePathArg(dst);
    errorlevel = copyTree(srcAbs, dstAbs) ? 0 : 1;
    return true;
  }

  // pushd DIR / popd
  m = cmd.match(/^pushd[ \t]+(.+)$/i);
  if (m) {
    const d = P(stripQuotes(m[1]));
    if (!existsSync(d)) {
      console.log(`[sim] pushd: invalid directory - ${d}`);
      errorlevel = 1;
      return true;
    }
    dirStack.push(projectDir);
    projectDir = d;
    errorlevel = 0;
    return true;
  }
  if (/^popd\b/i.test(cmd)) {
    if (dirStack.length) projectDir = dirStack.pop();
    errorlevel = 0;
    return true;
  }

  // git <read-only subcommand> ...
  m = cmd.match(/^git[ \t]+(.+)$/i);
  if (m) {
    const sub = m[1].trim().split(/\s+/)[0].toLowerCase();
    // Only subcommands that never touch the index. `git status` is deliberately NOT
    // allowed: it refreshes the index and therefore creates .git\index.lock, and this
    // mount cannot delete that file, so a simulated `git status` leaves a lock that
    // breaks the user's own git commands afterwards. Use `git diff` / `git ls-files`.
    /* 2026-12-17: added --version and rev-list.
     * PUSH_CI_PRETTIER_FIX.bat opens with `git --version` followed by an
     * "if errorlevel 1" guard that means "git is not installed". --version was not on this
     * list, so the sim refused it, errorlevel became 1, and the script exited at stage 0
     * believing git was missing. That read as a defect in the script and was really a defect
     * in the harness - and it hid the two stages that matter most: the index.lock guard and
     * the "is anything actually staged?" gate, which is the whole reason that script exists
     * after two pushes sent nothing. A harness that blocks a safe command is not being
     * cautious, it is being blind.
     * Both additions are read-only: neither writes the index. `git rev-list` walks commits,
     * `git --version` prints a string. Still refused, deliberately: add, commit, status,
     * checkout, stash, tag, push, fetch, rm, reset - anything that writes the index or refs,
     * or reaches the network. */
    const SAFE = [
      "--version",
      "log",
      "show",
      "diff",
      "ls-files",
      "ls-tree",
      "cat-file",
      "rev-parse",
      "rev-list",
      "show-ref",
      "branch",
      "remote",
    ];
    if (!SAFE.includes(sub)) {
      // Never let a simulated script touch the index for the same reason.
      console.log(`[sim] REFUSING "git ${sub}" - index-writing git is never safe in this mount`);
      errorlevel = 1;
      return true;
    }
    // Strip cmd redirections the same way the node handler does - otherwise ">",
    // the target path and "2>nul" get passed to git as arguments.
    let rest = m[1];
    let toNul2 = false;
    rest = rest.replace(/[ \t]*(\d*>>?)[ \t]*nul\b/gi, (_, spec) => {
      if (spec.startsWith("2")) toNul2 = true;
      return "";
    });
    rest = rest.replace(/[ \t]+2>&1/g, "");
    let gFile = null,
      gAppend = false;
    const grf = rest.match(/[ \t]*(>>?)[ \t]*"([^"]+)"/);
    if (grf) {
      gAppend = grf[1] === ">>";
      gFile = grf[2];
      rest = rest.replace(grf[0], "");
    }

    const r = spawnSync("git", shellArgs(rest), { encoding: "latin1", cwd: projectDir });
    const out = (r.stdout || "") + (toNul2 ? "" : r.stderr || "");
    if (gFile) writeFile(gFile, out, gAppend);
    else process.stdout.write(out.replace(/\r\n/g, "\n"));
    errorlevel = r.status === null ? 1 : r.status;
    return true;
  }

  // call "other.bat" - run it as its own process so its %~dp0 is its own folder,
  // which is exactly how cmd handles calling another batch file. Note the `call `
  // token was already stripped above, so this matches the bare quoted path.
  m = cmd.match(/^"?([^"]+\.bat)"?([\s\S]*)$/i);
  if (m) {
    const target = P(m[1].replace(/\\/g, "/"));
    if (!existsSync(target)) {
      console.log(`[sim] call: the system cannot find the batch specified - ${target}`);
      errorlevel = 1;
      return true;
    }
    if (!/sim_bat\.mjs$/.test(process.argv[1])) {
      console.log("[sim] cannot nest .bat calls from this entry point");
      unhandled.add(cmd);
      return true;
    }
    const extra = shellArgs(m[2]);
    const r = spawnSync("node", [process.argv[1], target, ...extra], {
      encoding: "latin1",
      cwd: projectDir,
      maxBuffer: 192 * 1024 * 1024,
    });
    process.stdout.write((r.stdout || "") + (r.stderr || ""));
    errorlevel = r.status === null ? 1 : r.status;
    return true;
  }

  // npm / npx: cannot install or run vite/vitest here (Windows-built node_modules),
  // so report rather than pretend.
  m = cmd.match(/^(npm|npx|bun|bunx)[ \t]+(.+)$/i);
  if (m) {
    console.log(
      `[sim] SKIPPED "${cmd}" - ${m[1]} cannot run in this sandbox (no npm egress, Windows-native binaries)`,
    );
    errorlevel = 0;
    return true;
  }

  // `set /p VAR=prompt` - a human prompt. A simulation cannot answer it, and the
  // scripts that use it are git-push helpers, which must not be auto-answered.
  m = cmd.match(/^set[ \t]+\/p[ \t]+([^=]+)=(.*)$/i);
  if (m) {
    console.log(`[sim] interactive prompt not answered: "${m[2]}" -> ${m[1]} set to empty`);
    env[m[1].trim()] = "";
    errorlevel = 0;
    return true;
  }

  return false;
}

function stripQuotes(s) {
  const t = String(s).trim();
  if (t.startsWith('"')) {
    const e = t.indexOf('"', 1);
    return e > 0 ? t.slice(1, e) : t.slice(1);
  }
  return t;
}
// cmd paths ending in a bare backslash inside quotes ("dir\") are directory targets;
// strip the trailing separator so resolve() does not drop the last component.
function resolvePathArg(a) {
  const s = String(a).replace(/\/+$/, "");
  return P(s === "" ? projectDir : s);
}
function copyMaybe(src, dst) {
  try {
    if (!existsSync(src)) return false;
    const st = statSync(src);
    if (st.isDirectory()) return copyTree(src, dst);
    // `copy /y "file" "DIR\"` - a directory destination means "put it in here".
    // Treated as a file target it throws EISDIR and the step reports a failure for
    // a line that works fine on cmd.exe.
    if (existsSync(dst) && statSync(dst).isDirectory()) {
      copyFileSync(src, join(dst, basename(src)));
      return true;
    }
    mkdirSync(dirname(dst), { recursive: true });
    copyFileSync(src, dst);
    return true;
  } catch (e) {
    console.log(`[sim] copy failed: ${src} -> ${dst}: ${e.code || e.message}`);
    return false;
  }
}
function copyTree(src, dst) {
  try {
    const st = statSync(src);
    if (!st.isDirectory()) return copyMaybe(src, dst);
    mkdirSync(dst, { recursive: true });
    for (const e of readdirSync(src, { withFileTypes: true })) {
      if (e.name === "node_modules") continue; // never copy an install tree
      const a = join(src, e.name);
      const b = join(dst, e.name);
      if (e.isDirectory()) copyTree(a, b);
      else if (e.isFile()) {
        mkdirSync(dirname(b), { recursive: true });
        copyFileSync(a, b);
      }
    }
    return true;
  } catch (e) {
    // Report it. A setup step that fails silently makes every later stage fail for a
    // reason that has nothing to do with the code being checked - and if a later stage
    // only needs the toolchain link, the whole run can report PASS against an empty tree.
    console.log(`[sim] copy failed: ${src} -> ${dst}: ${e.code || e.message}`);
    return false;
  }
}

/* Consume exactly the condition and return whatever command follows it on the line. */
function parseIf(sIn) {
  let s = sIn.replace(/^if\b/i, "");
  let negate = false;
  // `if /i` is the case-insensitive compare option. It was not consumed, so every
  // `if /i "%X%"=="Y"` line produced a parse failure that was filed as "unhandled"
  // and the branch simply never ran - the script continued as if the test were false.
  let ci = false;
  for (;;) {
    const opt = /^\s*\/([ia])\b/i.exec(s);
    if (!opt) break;
    if (opt[1].toLowerCase() === "i") ci = true;
    else {
      unhandled.add("IF /a (arithmetic conditions) in: " + sIn);
      return { ok: false, command: "" };
    }
    s = s.slice(opt[0].length);
  }
  let { tok, rest } = readWord(s);
  if (/^not$/i.test(tok)) {
    negate = true;
    ({ tok, rest } = readWord(rest));
  }
  if (/^errorlevel$/i.test(tok)) {
    const n = readWord(rest);
    return { ok: errorlevel >= Number(n.tok), command: n.rest };
  }
  if (/^exist$/i.test(tok)) {
    const q = readPath(rest);
    const ok = existsSync(P(q.tok));
    return { ok: negate ? !ok : ok, command: q.rest };
  }
  // `if defined NAME` / `if not defined NAME` - variable existence, not a comparison.
  // Not supported meant every `if not defined X` line was filed as unhandled and the
  // guard silently never ran.
  if (/^defined$/i.test(tok)) {
    const q = readWord(rest);
    const ok = look(q.tok) !== "";
    return { ok: negate ? !ok : ok, command: q.rest };
  }
  const eq = /^\s*==/.exec(rest);
  if (!eq) return { ok: false, command: "", bad: "no == in: " + sIn };
  const r = readWord(rest.slice(eq[0].length));
  const strip = (x) => x.replace(/^"|"$/g, "");
  const a = strip(tok);
  const b = strip(r.tok);
  const ok = ci ? a.toLowerCase() === b.toLowerCase() : a === b;
  return { ok: negate ? !ok : ok, command: r.rest };
}

// cmd expands %VAR% for an entire parenthesised block at the moment the block is parsed.
function parseExpand(node) {
  const copy = { line: node.line, text: pct(node.text), then: null, elseArr: null };
  if (node.then) copy.then = node.then.map(parseExpand);
  if (node.elseArr) copy.elseArr = node.elseArr.map(parseExpand);
  return copy;
}

function invokeLabel(labelToken, argText, lineNo) {
  const lbl = labelKey(labelToken);
  if (!labelIndex.has(lbl)) throw new Error(`line ${lineNo}: call to unknown label ${labelToken}`);
  const savedArgv = argv;
  argv = shellArgs(argText);
  try {
    runFrom(labelIndex.get(lbl), false);
  } finally {
    argv = savedArgv;
  }
}

function exec(node) {
  if (node.then !== null) node = parseExpand(node);
  const text = node.text.trim();
  if (!text) return;

  if (/^:[A-Za-z]/.test(text)) return;

  if (/^goto\b/i.test(text)) {
    const lbl = labelKey(text.replace(/^goto[ \t]+/i, ""));
    // `goto :eof` is a cmd builtin meaning "return from this subroutine" - it has no
    // label of its own, so treating it as an unknown label was wrong. Keys are stored
    // without the colon, so compare without it too.
    if (lbl === "eof") throw new ReturnJump(errorlevel);
    if (!labelIndex.has(lbl)) throw new Error(`line ${node.line}: goto to unknown label ${lbl}`);
    throw new Jump(labelIndex.get(lbl));
  }

  // call :label [args] - run the subroutine, then continue with the NEXT statement.
  // Previously a CALL was not modelled at all: the statement was dropped and execution
  // carried straight on into the label's body, so a script that branched through
  // subroutines (predeploy.bat has 29 of them, RUN_ALL.bat branches entirely this way)
  // ran its stages in the wrong order and never returned.
  const callM = /^call[ \t]+(:[A-Za-z]\w*)([\s\S]*)$/i.exec(text);
  if (callM) {
    invokeLabel(callM[1], callM[2], node.line);
    return;
  }

  if (/^if\b/i.test(text)) {
    // % was already handled (parseExpand for blocks, pct below for single statements);
    // !VAR! in the CONDITION expands at execution time, exactly like cmd.
    const condSrc = delayed ? dly(pct(text)) : pct(text);
    const cond = parseIf(condSrc);
    if (cond.bad) {
      unhandled.add("IF " + cond.bad);
      return;
    }
    if (node.then !== null) {
      const body = cond.ok ? node.then : node.elseArr;
      if (body) for (const c of body) exec(c);
      return;
    }
    if (cond.ok) for (const part of splitCommands(pct(cond.command))) runSimple(part);
    else if (node.elseArr) for (const c of node.elseArr) exec(c);
    return;
  }

  if (node.then !== null) {
    for (const c of node.then) exec(c);
    return;
  }
  // A for statement is handled on its raw text (its %%v loop variable must survive parsing);
  // the body is expanded afterwards, by runSimple.
  if (/^for[ \t]/i.test(text)) {
    runRaw(text);
    return;
  }
  for (const part of splitCommands(pct(text))) runSimple(part);
}

/* ------------------------------ run ------------------------------
 * One loop serves both the main body and `call :label` subroutines.
 *   atTop=true  - reaching the end of the file, or `exit /b`, ends the script.
 *   atTop=false - a subroutine: `exit /b` returns here with its code, and running
 *                 past the last statement also returns (cmd falls off the end of a
 *                 subroutine the same way). A `goto :eof` inside a subroutine is a
 *                 plain Jump, which would land past the array end and return too.
 * ----------------------------------------------------------------- */
function runFrom(start, atTop) {
  let guard = 0;
  for (let i = start; i < flatTop.length; i++) {
    if (++guard > 4000) {
      console.log("[sim] runaway goto loop");
      process.exit(9);
    }
    try {
      exec(flatTop[i]);
    } catch (e) {
      if (e instanceof Jump) {
        i = e.to - 1;
        continue;
      } // loop does i++ afterwards
      if (e instanceof ReturnJump) {
        errorlevel = e.code;
        return e.code;
      }
      console.log("[sim] ERROR near source line " + flatTop[i].line + ": " + e.message);
      process.exit(9);
    }
  }
  return errorlevel;
}

const topCode = runFrom(0, true);
console.log("[sim] reached end of file normally");
if (unhandled.size) console.log("[sim] UNHANDLED constructs: " + [...unhandled].join("  |  "));
if (dirStack.length)
  console.log(`[sim] UNBALANCED pushd/popd: ${dirStack.length} pushd never popped`);
process.exit(topCode);
