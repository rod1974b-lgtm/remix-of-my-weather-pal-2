// Negative control for the deploy.yml CI gate.
// Re-implements ONLY the expression in jobs['ci-gate'].if and checks it BLOCKS
// the cases it is supposed to block. If every case passes, the gate is decorative.
import fs from "node:fs";
import yaml from "/sessions/dazzling-funny-euler1de243/mnt/My weather pal/node_modules/js-yaml/dist/js-yaml.mjs";

const P = "/sessions/dazzling-funny-euler1de243/mnt/My weather pal/.github/workflows/deploy.yml";
const wf = yaml.load(fs.readFileSync(P, "utf8"));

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
