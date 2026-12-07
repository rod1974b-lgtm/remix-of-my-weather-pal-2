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
import { readFileSync, existsSync, writeFileSync, unlinkSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { resolve, dirname, basename } from "node:path";

const batPath = resolve(process.argv[2] || "");
if (!batPath || !existsSync(batPath)) { console.error("usage: node sim_bat.mjs <path.bat>"); process.exit(9); }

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
if (stats.bareLF || stats.bareCR) { console.log("[sim] REFUSING TO SIMULATE: cmd.exe cannot parse these line endings."); process.exit(9); }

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
    let d = 0;
    for (const c of bare) { if (c === "(") d++; else if (c === ")") d--; }
    if (d !== 0) echoParenImbalance.push(`line ${lineNo}: ${t}`);
  }
}
if (stack.length !== 1) { console.log("[sim] PARSE ERROR: " + (stack.length - 1) + " block(s) left open"); process.exit(9); }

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

const labelIndex = new Map();
flatTop.forEach((n, i) => { if (/^:[A-Za-z]/.test(n.text)) labelIndex.set(n.text.toLowerCase(), i); });

/* ------------------------------ state ------------------------------ */
const env = { TEMP: "/tmp", DATE: "2026-12-06", TIME: "12:00:00" };
let projectDir = dirname(batPath);
let errorlevel = 0;
let echoOn = false;
let delayed = false;
const STUB = process.env.SIM_STUB_NATIVE === "1";
const unhandled = new Set();

function look(name) {
  if (/^errorlevel$/i.test(name)) return String(errorlevel);
  for (const k of [name, name.toLowerCase(), name.toUpperCase()]) if (env[k] !== undefined) return env[k];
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
function dly(s) { return s.replace(/!([^!]+)!/g, (_, n) => look(n)); }
function P(p2) { return resolve(String(p2).replace(/\\/g, "/")); }

/* token readers */
function readWord(s) {
  s = s.replace(/^\s+/, "");
  if (s[0] === '"') { const e = s.indexOf('"', 1); return { tok: s.slice(1, e), rest: s.slice(e + 1) }; }
  const m = /^(\S+)([\s\S]*)$/.exec(s);
  return m ? { tok: m[1], rest: m[2] } : { tok: "", rest: "" };
}
// A path may be quoted and may contain spaces, so read to the closing quote, or (when
// unquoted) up to a redirection operator / end of line.
function readPath(s) {
  s = s.replace(/^\s+/, "");
  if (s[0] === '"') { const e = s.indexOf('"', 1); return { tok: s.slice(1, e), rest: s.slice(e + 1) }; }
  const m = /^([\s\S]*?)(?=(?:[ \t]+>>?)|(?:[ \t]+>[ \t])|$)/.exec(s);
  return { tok: (m ? m[1] : s).trim(), rest: m ? s.slice(m[0].length) : "" };
}

function splitCommands(text) {
  const out = []; let cur = ""; let q = null;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { cur += c; if (c === q) q = null; continue; }
    if (c === '"' || c === "'") { q = c; cur += c; continue; }
    if (c === "&") {
      // "2>&1", ">&2", "1>&2" are one redirection, not two commands
      const prev = cur.match(/(?:^|[\s])(\d*)>$/);
      const nxt = text.slice(i).match(/^&(\d*)/);
      if (prev && nxt) { cur += c; continue; }
      out.push(cur); cur = ""; continue;
    }
    cur += c;
  }
  out.push(cur);
  return out.map((x) => x.trim()).filter(Boolean);
}

function shellArgs(s) {
  const out = []; let cur = ""; let q = null;
  for (const c of s) {
    if (q) { if (c === q) q = null; else cur += c; continue; }
    if (c === '"' || c === "'") { q = c; continue; }
    if (/\s/.test(c)) { if (cur) { out.push(cur); cur = ""; } continue; }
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

class Jump { constructor(to) { this.to = to; } }

function runRaw(textIn) {
  // no % expansion: used for `for` statements whose %%v loop variable must survive
  const t = textIn.trim();
  if (!t) return;
  const fm = t.match(/^for[ \t]+\/f[ \t]+"tokens=\*"[ \t]+%{1,2}(\w)[ \t]+in[ \t]+\((?:'([^']+)'|`([^`]+)`|"[^"]*")[ \t]+do[ \t]+([\s\S]+)$/i);
  if (!fm) { runSimple(t); return; }
  const inner = (fm[2] || fm[3] || "")
    .replace(/2\^>[ \t]*nul/gi, "2>/dev/null")
    .replace(/[ \t]>[ \t]*nul\b/gi, " >/dev/null");
  const r = spawnSync("bash", ["-c", inner], { encoding: "latin1", cwd: projectDir });
  const first = ((r.stdout || "") + "").split(/\r?\n/)[0] || "";
  let body = fm[4].split(`%%${fm[1]}`).join(first);
  body = body.split(`%${fm[1]}`).join(first);
  runSimple(body);
  errorlevel = r.status === null ? 1 : r.status;
}

function runSimple(textIn) {
  let t = textIn.trim();
  if (!t) return;
  t = pct(t);
  if (delayed) t = dly(t);
  if (echoOn) console.log("C:\\> " + t);

  if (/^@?echo\s+off$/i.test(t)) { echoOn = false; return; }
  if (/^@?echo\s+on$/i.test(t)) { echoOn = true; return; }
  if (/^setlocal\b/i.test(t)) { if (/enabledelayedexpansion/i.test(t)) delayed = true; return; }
  if (/^endlocal\b/i.test(t)) { delayed = false; return; }
  if (/^pause\b/i.test(t)) { console.log("Press any key to continue . . .  [sim: skipped]"); return; }
  if (/^chcp\b/i.test(t)) { console.log("[sim] chcp " + t.slice(4).trim()); return; }
  if (/^exit\s*\/b\b/i.test(t)) {
    const m = t.match(/exit[ \t]*\/b[ \t]*([\s\S]*)$/i);
    const v = Number(m ? m[1].trim() : 0);
    process.exit(Number.isNaN(v) ? 0 : v);
  }

  // set "NAME=VALUE" — quotes delimit the whole assignment, including spaces and a
  // trailing backslash. Otherwise set NAME=VALUE with optional surrounding quotes.
  const sq = t.match(/^set[ \t]+"([^="]+?)=([\s\S]*)"$/i);
  if (sq) { env[sq[1].trim()] = sq[2]; return; }
  const dq = t.match(/^set[ \t]+([^="]+?)="([\s\S]*)"$/i);
  if (dq) { env[dq[1].trim()] = dq[2]; return; }
  const plain = t.match(/^set[ \t]+([^="]+?)=([\s\S]*)$/i);
  if (plain) { env[plain[1].trim()] = plain[2].trim(); return; }

  if (/^cd[ \t]+\/d[ \t]+/i.test(t)) { projectDir = P(readPath(t.replace(/^cd[ \t]+\/d[ \t]+/i, "")).tok); return; }
  if (/^cd[ \t]+/i.test(t)) { projectDir = P(readPath(t.replace(/^cd[ \t]+/i, "")).tok); return; }

  if (/^where[ \t]+node\b/i.test(t)) {
    errorlevel = spawnSync("bash", ["-c", "command -v node >/dev/null 2>&1"]).status === 0 ? 0 : 1;
    return;
  }

  if (/^type[ \t]+/i.test(t)) {
    const c = readf(readPath(t.replace(/^type[ \t]+/i, "")).tok);
    if (c === null) { console.log("The system cannot find the file specified."); errorlevel = 1; }
    else { process.stdout.write(c.replace(/\r\n/g, "\n")); errorlevel = 0; }
    return;
  }

  if (/^findstr\b/i.test(t)) {
    const m = t.match(/findstr\s+\/i\s+\/c:"([^"]+)"[ \t]+([^|>]+?)(?=[ \t]*(?:>>?|2>&1|$))/i);
    if (!m) { unhandled.add(t); return; }
    const c = readf(m[2].trim().replace(/"/g, ""));
    if (c === null) { errorlevel = 1; return; }
    const hits = c.split(/\r?\n/).filter((l) => l.toLowerCase().includes(m[1].toLowerCase()));
    hits.forEach((l) => console.log(l));
    errorlevel = hits.length ? 0 : 1;
    return;
  }

  // for /f "tokens=*" %v in ('cmd') do <stmt>
  const fm = t.match(/^for[ \t]+\/f[ \t]+"tokens=\*"[ \t]+%{1,2}(\w)[ \t]+in[ \t]+\((?:'([^']+)'|`([^`]+)`)\)[ \t]+do[ \t]+([\s\S]+)$/i);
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
  if (/^for\b/i.test(t)) { unhandled.add(t); return; }

  // redirections
  let file = null, append = false, cmd = t;
  let m = t.match(/^(>>?)[ \t]+"([^"]+)"[ \t]+([\s\S]*)$/);
  if (m) { append = m[1] === ">>"; file = m[2]; cmd = m[3]; }
  else {
    m = t.match(/^([\s\S]*?)[ \t](>>?)[ \t]+"([^"]+)"(?:[ \t]+2>&1)?$/);
    if (m) { append = m[2] === ">>"; file = m[3]; cmd = m[1].trim(); }
  }
  const trunc = cmd.match(/^>[ \t]+"?([^"\s]+)"?[ \t]*([\s\S]*)$/);
  if (trunc) { writeFileSync(P(trunc[1]), trunc[2] ? trunc[2].trim() + "\r\n" : ""); return; }

  // `call <command>` (not `call :label`) runs the command and keeps errorlevel
  cmd = cmd.replace(/^call[ \t]+(?!:)/i, "");

  if (/^del\b/i.test(cmd)) { try { unlinkSync(P(cmd.replace(/^del[ \t]+/, "").replace(/"/g, "").split(/\s+/)[0])); } catch { } return; }

  if (/^node[ \t]+/.test(cmd)) {
    // nul redirections (>nul, 2>nul, 1>nul, >>nul) are redirections in cmd, never arguments.
    let toNul = false;
    let r = null;
    let nodeCmd = cmd.replace(/[ \t]*(\d*>>?)[ \t]*nul\b/gi, (_, spec) => { if (spec.startsWith("2")) toNul = true; return ""; });
    nodeCmd = nodeCmd.replace(/[ \t]+2>&1$/, "");
    const args = shellArgs(nodeCmd).slice(1).map((a) => a.replace(/\\/g, "/"));
    const native = args.some((a) => /[/\\](vitest\.mjs|vite\.js|eslint\.js)$/.test(a));
    let code, textOut;
    if (native && STUB) {
      code = 0;
      textOut = `[sim stub] ${basename(args[0])} ... -> synthetic exit 0 (Windows-native rollup/rolldown binary absent here)\n`;
    } else {
      r = spawnSync("node", args, { encoding: "latin1", cwd: projectDir, maxBuffer: 192 * 1024 * 1024 });
      code = r.status === null ? 1 : r.status;
      textOut = (r.stdout || "") + (r.stderr || "");
    }
    errorlevel = code;
    if (toNul && !file) {
      // stderr discarded; stdout still shown, as cmd would
      process.stdout.write((r.stdout || "").replace(/\r\n/g, "\n"));   // stderr was redirected to nul
      return;
    }
    if (file) writeFile(file, textOut, append);
    else process.stdout.write(textOut.replace(/\r\n/g, "\n"));
    return;
  }

  if (/^echo(\.|$|[ \t])/i.test(cmd)) {
    const msg = cmd === "echo." ? "" : cmd.replace(/^echo[ \t]?\.?/, "");
    if (file) writeFile(file, msg + "\r\n", append);   // echo to a file always ends the line
    else console.log(msg);
    errorlevel = 0;
    return;
  }

  unhandled.add(cmd);
}

/* Consume exactly the condition and return whatever command follows it on the line. */
function parseIf(sIn) {
  let s = sIn.replace(/^if\b/i, "");
  let negate = false;
  let { tok, rest } = readWord(s);
  if (/^not$/i.test(tok)) { negate = true; ({ tok, rest } = readWord(rest)); }
  if (/^errorlevel$/i.test(tok)) {
    const n = readWord(rest);
    return { ok: errorlevel >= Number(n.tok), command: n.rest };
  }
  if (/^exist$/i.test(tok)) {
    const q = readPath(rest);
    const ok = existsSync(P(q.tok));
    return { ok: negate ? !ok : ok, command: q.rest };
  }
  const eq = /^\s*==/.exec(rest);
  if (!eq) return { ok: false, command: "", bad: "no == in: " + sIn };
  const r = readWord(rest.slice(eq[0].length));
  const ok = tok.replace(/^"|"$/g, "") === r.tok.replace(/^"|"$/g, "");
  return { ok: negate ? !ok : ok, command: r.rest };
}

// cmd expands %VAR% for an entire parenthesised block at the moment the block is parsed.
function parseExpand(node) {
  const copy = { line: node.line, text: pct(node.text), then: null, elseArr: null };
  if (node.then) copy.then = node.then.map(parseExpand);
  if (node.elseArr) copy.elseArr = node.elseArr.map(parseExpand);
  return copy;
}

function exec(node) {
  if (node.then !== null) node = parseExpand(node);
  const text = node.text.trim();
  if (!text) return;

  if (/^:[A-Za-z]/.test(text)) return;

  if (/^goto\b/i.test(text)) {
    const lbl = text.replace(/^goto[ \t]+/i, "").toLowerCase();
    if (!labelIndex.has(lbl)) throw new Error(`line ${node.line}: goto to unknown label ${lbl}`);
    throw new Jump(labelIndex.get(lbl));
  }

  if (/^if\b/i.test(text)) {
    // % was already handled (parseExpand for blocks, pct below for single statements);
    // !VAR! in the CONDITION expands at execution time, exactly like cmd.
    const condSrc = delayed ? dly(pct(text)) : pct(text);
    const cond = parseIf(condSrc);
    if (cond.bad) { unhandled.add("IF " + cond.bad); return; }
    if (node.then !== null) {
      const body = cond.ok ? node.then : node.elseArr;
      if (body) for (const c of body) exec(c);
      return;
    }
    if (cond.ok) for (const part of splitCommands(pct(cond.command))) runSimple(part);
    else if (node.elseArr) for (const c of node.elseArr) exec(c);
    return;
  }

  if (node.then !== null) { for (const c of node.then) exec(c); return; }
  // A for statement is handled on its raw text (its %%v loop variable must survive parsing);
  // the body is expanded afterwards, by runSimple.
  if (/^for[ \t]/i.test(text)) { runRaw(text); return; }
  for (const part of splitCommands(pct(text))) runSimple(part);
}

/* ------------------------------ run ------------------------------ */
let i = 0, guard = 0;
while (i < flatTop.length) {
  if (++guard > 4000) { console.log("[sim] runaway goto loop"); process.exit(9); }
  try { exec(flatTop[i]); }
  catch (e) {
    if (e instanceof Jump) { i = e.to; continue; }
    console.log("[sim] ERROR near source line " + flatTop[i].line + ": " + e.message);
    process.exit(9);
  }
  i++;
}
console.log("[sim] reached end of file normally");
if (unhandled.size) console.log("[sim] UNHANDLED constructs: " + [...unhandled].join("  |  "));
