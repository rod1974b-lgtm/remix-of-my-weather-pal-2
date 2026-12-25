// Negative control for the deploy.yml CI gate.
// Re-implements ONLY the expression in jobs['ci-gate'].if and checks it BLOCKS
// the cases it is supposed to block. If every case passes, the gate is decorative.
//
// PATH RESOLUTION - rewritten 2026-12-17. This file used to carry two hardcoded
// absolute paths from one sandbox session:
//   /sessions/dazzling-funny-euler1de243/mnt/My weather pal/...
// That mount name is generated per session and dies with it, so from any later
// session the import blew up with ERR_MODULE_NOT_FOUND before a single check ran.
// A harness that cannot run is worse than one that fails: it looks like "no
// problem found" rather than "this check is dead". Everything is now resolved
// relative to this file (Fixed/tools), walking up to the repo root, so the answer
// no longer depends on where the script happened to be launched from.
import fs from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const TOOLS = dirname(fileURLToPath(import.meta.url));
// Fixed/tools -> Fixed -> repo root. Root is what owns node_modules and .github.
const BASES = [resolve(TOOLS, "..", ".."), resolve(TOOLS, ".."), TOOLS];

function firstExisting(rel) {
  for (const b of BASES) {
    const p = resolve(b, rel);
    try {
      if (fs.statSync(p).isFile()) return p;
    } catch {
      /* not here */
    }
  }
  return null;
}

const WF =
  firstExisting(".github/workflows/deploy.yml") ??
  firstExisting("My weather pal/.github/workflows/deploy.yml");
if (!WF) {
  console.log("BROKEN: cannot find .github/workflows/deploy.yml relative to Fixed/tools.");
  console.log("Looked in:");
  for (const b of BASES) console.log(`   ${resolve(b, ".github/workflows/deploy.yml")}`);
  process.exit(2);
}

// 2026-12-25: the deploy workflow is disabled by design - the live app is served
// by Lovable and the old cloudflare/pages-action step never worked (that action's
// repository does not exist). The marker string is what deploy.yml carries as its
// first line while disabled; a harness that exit 2's on a deliberately-removed gate
// is the same trap as a harness that cannot run: it looks like a broken check.
const wfHead = fs.readFileSync(WF, "utf8").slice(0, 400);
if (wfHead.includes("DEPRECATED: no GitHub-side deploy")) {
  console.log(
    "SKIP: .github/workflows/deploy.yml is disabled (marker: 'DEPRECATED: no GitHub-side deploy').",
  );
  console.log("The live app is served by Lovable; there is no GitHub-side deploy gate to test.");
  console.log("Re-enable the workflow (cloudflare/wrangler-action on the nitro build) first.");
  process.exit(0);
}

// js-yaml is not a declared dependency of the app - it was picked up from the repo's
// node_modules. Try, in order: the repo's own copy (ESM entry, then CJS), then any
// copy resolvable from here. If none exists, say so loudly instead of pretending the
// gate was checked.
let yaml = null;
const yamlCandidates = [
  "node_modules/js-yaml/dist/js-yaml.mjs",
  "My weather pal/node_modules/js-yaml/dist/js-yaml.mjs",
];
for (const rel of yamlCandidates) {
  const p = firstExisting(rel);
  if (p) {
    yaml = (await import("file://" + p)).default ?? (await import("file://" + p));
    break;
  }
}
if (!yaml) {
  try {
    const req = createRequire(join(TOOLS, "noop.js"));
    yaml = req("js-yaml");
  } catch {
    /* not installed anywhere reachable */
  }
}
if (!yaml) {
  console.log(
    "BROKEN: js-yaml is not installed in the repo's node_modules, so deploy.yml cannot be parsed.",
  );
  console.log("Fix: run `bun add -d js-yaml` in the repo root, or run this test in an");
  console.log("environment that has js-yaml resolvable (npm i -D js-yaml).");
  process.exit(2);
}

const P = WF;
const wf = yaml.load(fs.readFileSync(P, "utf8"));
console.log("workflow file under test: " + P + "\n");

// GitHub expressions are null-safe (a missing path yields null, not a throw), so
// dotted paths become optional chaining. Strip the ${{ }} wrapper first.
function toJS(expr) {
  const inner = String(expr)
    .replace(/^\s*\$\{\{/, "")
    .replace(/\}\}\s*$/, "");
  return inner.replace(/\b(github(?:\.[A-Za-z0-9_]+)+)\b/g, (m) =>
    m
      .split(".")
      .map((p, i) => (i === 0 ? p : "?." + p))
      .join(""),
  );
}
const ghEval = (expr, ev) => new Function("github", "return (" + toJS(expr) + ")")(ev);

const gateExpr = wf.jobs["ci-gate"].if;
console.log("gate expression:\n  " + gateExpr + "\n");

// In GitHub's context, the workflow_run payload lives at github.event.workflow_run.
const run = (o) => ({ event_name: "workflow_run", event: { workflow_run: o } });

const cases = [
  {
    name: "CI success, push to main     -> DEPLOY",
    want: true,
    ev: run({ conclusion: "success", event: "push", head_branch: "main", head_sha: "abc123" }),
  },
  {
    name: "CI failure, push to main     -> BLOCK",
    want: false,
    ev: run({ conclusion: "failure", event: "push", head_branch: "main", head_sha: "abc123" }),
  },
  {
    name: "CI cancelled, push to main   -> BLOCK",
    want: false,
    ev: run({ conclusion: "cancelled", event: "push", head_branch: "main", head_sha: "abc123" }),
  },
  {
    name: "CI timed out, push to main   -> BLOCK",
    want: false,
    ev: run({ conclusion: "timed_out", event: "push", head_branch: "main", head_sha: "abc123" }),
  },
  {
    name: "CI success, pull_request     -> BLOCK",
    want: false,
    ev: run({
      conclusion: "success",
      event: "pull_request",
      head_branch: "feature/x",
      head_sha: "abc123",
    }),
  },
  {
    name: "CI success, push to dev      -> BLOCK",
    want: false,
    ev: run({ conclusion: "success", event: "push", head_branch: "dev", head_sha: "abc123" }),
  },
  {
    name: "Manual workflow_dispatch     -> DEPLOY",
    want: true,
    ev: { event_name: "workflow_dispatch", ref: "refs/heads/main" },
  },
];

let pass = 0,
  fail = 0;
for (const c of cases) {
  const got = ghEval(gateExpr, c.ev);
  const ok = got === c.want;
  console.log((ok ? "PASS" : "FAIL") + "  " + c.name + "   gate=" + got);
  ok ? pass++ : fail++;
}

const refExpr = wf.jobs.deploy.steps[0].with.ref;
const a = ghEval(refExpr, cases[0].ev);
const b = ghEval(refExpr, cases[6].ev);
console.log(
  "\ncheckout ref  (workflow_run): " +
    JSON.stringify(a) +
    "  " +
    (a === "abc123" ? "PASS - pins the SHA CI tested" : "FAIL"),
);
console.log(
  "checkout ref  (dispatch):     " +
    JSON.stringify(b) +
    "  " +
    (b === "refs/heads/main" ? "PASS - falls back to HEAD" : "FAIL"),
);
a === "abc123" && b === "refs/heads/main" ? (pass += 2) : (fail += 2);

// needs DAG
const ids = Object.keys(wf.jobs);
let dagOk = true;
for (const id of ids) {
  const n = wf.jobs[id].needs;
  if (!n) continue;
  for (const d of [].concat(n))
    if (!wf.jobs[d]) {
      dagOk = false;
      console.log("BAD needs " + id + " -> " + d);
    }
}
console.log("needs DAG: " + (dagOk ? "valid (" + ids.join(", ") + ")" : "INVALID"));
dagOk ? pass++ : fail++;

console.log("\nTOTAL " + pass + " passed / " + fail + " failed");
process.exit(fail ? 1 : 0);
