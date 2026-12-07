import { readFileSync } from "node:fs";
const files = [
  "Fixed/my-weather-pal-2-main/RUN_ALL_CHECKS.bat",
  "Fixed/my-weather-pal-2-main/tsc-check.bat",
  "Fixed/my-weather-pal-2-main/predeploy.bat",
  "Fixed/my-weather-pal-2-main/predeploy-simple.bat",
  "Fixed/push-ci-cd.bat",
  "My weather pal/BUILD_CHECK.bat",
  "My weather pal/RUN_DEV.bat",
  "My weather pal/tsc-check.bat",
].map(f => "/sessions/intelligent-blissful-rubincab06d/mnt/" + f);

for (const f of files) {
  const b = readFileSync(f);
  const s = b.toString("latin1");
  const crlf = (s.match(/\r\n/g) || []).length;
  const bareLF = (s.match(/(^|[^\r])\n/g) || []).length;
  const bareCR = (s.match(/\r(?!\n)/g) || []).length;
  const bom = b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf;
  const nonAsciiChars = [...new Set((s.match(/[^\x00-\x7F]/g) || []))].map(c => "U+" + c.charCodeAt(0).toString(16).toUpperCase().padStart(4, "0"));
  // flags that eslint 9 / common tools reject
  const badFlags = [];
  // only inspect EXECUTABLE lines - a comment mentioning a removed flag is not a defect
  const executable = s.split(/\r?\n/).filter(l => { const t = l.trim(); return t && !/^rem\b/i.test(t) && !t.startsWith("::"); }).join("\n");
  if (/--no-warn(?!-ignored)/.test(executable)) badFlags.push("--no-warn (invalid on eslint 9)");
  // labels and gotos
  const labels = [...s.matchAll(/^\s*(:[A-Za-z]\w*)/gm)].map(m => m[1].toLowerCase());
  const gotos = [...s.matchAll(/\bgoto\s+(:[A-Za-z]\w*|[A-Za-z]\w*)/gi)].map(m => m[1].toLowerCase());
  // :eof is a cmd builtin (it returns from a CALL), so it needs no label of its own
  const BUILTIN = [":eof"];
  const unresolved = [...new Set(gotos)].filter((g) => {
    const k = g.startsWith(":") ? g : ":" + g;
    return !labels.includes(k) && !BUILTIN.includes(k);
  });
  // call :label used?
  const calls = [...s.matchAll(/\bcall\s+:[A-Za-z]/g)].length;
  // paren balance ignoring quotes and comments
  let depth = 0, minDepth = 0, badLine = null;
  s.split(/\r\n/).forEach((l, i) => {
    const t = l.trim();
    if (!t || /^rem\b/i.test(t) || t.startsWith("::")) return;
    const u = l.replace(/"[^"]*"/g, '""');
    for (const c of u) { if (c === "(") depth++; else if (c === ")") depth--; }
    if (depth < 0 && !badLine) { badLine = `line ${i + 1}: ${t}`; }
    minDepth = Math.min(minDepth, depth);
  });
  const verdict = [];
  if (bareLF) verdict.push(`BARE-LF x${bareLF} (cmd cannot parse)`);
  if (bareCR) verdict.push(`BARE-CR x${bareCR}`);
  if (bom) verdict.push("UTF-8 BOM");
  if (nonAsciiChars.length) verdict.push("non-ASCII: " + nonAsciiChars.join(" "));
  if (badFlags.length) verdict.push(badFlags.join("; "));
  if (unresolved.length) verdict.push("unresolved goto: " + unresolved.join(","));
  if (depth !== 0) verdict.push(`paren imbalance ${depth}`);
  if (minDepth < 0) verdict.push("paren went negative: " + badLine);
  console.log(`${f.split("/mnt/")[1]}`);
  console.log(`   CRLF=${crlf} bareLF=${bareLF} bareCR=${bareCR} BOM=${bom} labels=${labels.length} gotos=${gotos.length} call:label=${calls}`);
  console.log(`   ${verdict.length ? "ISSUES: " + verdict.join(" | ") : "no structural issues detected"}`);
}
