import { register } from "node:module";
register("./hooks.mjs", import.meta.url);
globalThis.__mwpEnv = {}; // stands in for import.meta.env under plain Node
const target = process.argv[2];
if (!target) {
  console.error("usage: node run.mjs <compiled .test.mjs>");
  process.exit(2);
}
await import(new URL("./out/test-setup.mjs", import.meta.url).href).catch((e) =>
  console.log("(test-setup not loaded:", e.message.split("\n")[0], ")"),
);
await import(target);
const { runAll } = await import("vitest");
const r = await runAll();
console.log(`\n===== ${target.split("/").pop()}:  ${r.pass} passed,  ${r.fail} failed =====`);
if (r.failures.length) {
  console.log("FAILURES:");
  for (const f of r.failures)
    console.log(
      `  [${f.suite}] ${f.test}\n      ${f.msg.split("\n").slice(0, 3).join("\n      ")}`,
    );
}
process.exitCode = r.fail ? 1 : 0;
