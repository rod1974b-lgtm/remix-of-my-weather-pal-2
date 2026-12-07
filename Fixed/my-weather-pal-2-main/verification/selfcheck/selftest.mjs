/**
 * selfcheck/selftest.mjs  —  validates the scanning helpers BEFORE any check trusts them.
 *
 * This exists because hand-rolled regex scanning of this project was wrong three separate times:
 *   1. `[a-z_]+` key patterns silently skipped every key containing a digit (`7_day_forecast`).
 *   2. Commented-out `t(...)` lines were counted as real call sites (30+ false positives in
 *      routes/gallery.tsx).
 *   3. Fallback detection sliced raw argument text using the length of a *trimmed* regex match,
 *      so prettier's multi-line call style made 15 keys look like "renders a raw identifier"
 *      when all 15 pass an inline English fallback.
 * Each of those is a test case below. If this file fails, every other check's numbers are
 * untrustworthy and the suite must stop.
 *
 * Run: node verification/selfcheck/selftest.mjs
 */
import { stripComments, splitArgs, classifyArgs, scanSource, visibleText, findLeaks, decodeEntities } from "./lib/tokens.mjs";

let fails = 0;
let runs = 0;
function check(label, actual, expected) {
  runs++;
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) {
    fails++;
    console.log(`  FAIL ${label}\n        got      ${JSON.stringify(actual)}\n        expected ${JSON.stringify(expected)}`);
  }
}

console.log("=== 1. comment stripping (length and line count must be preserved) ===");
{
  const src = `const a = 1; // t("commented_out")\n/* t("block_key") */\nconst b = t("real_key");`;
  const { text } = stripComments(src);
  check("length preserved", text.length, src.length);
  check("line count preserved", text.split("\n").length, src.split("\n").length);
  check("commented keys removed", text.includes("commented_out"), false);
  check("block comment key removed", text.includes("block_key"), false);
  check("real key kept", text.includes("real_key"), true);
}
{
  // A URL inside a string must not be mistaken for a line comment.
  const src = `const u = "https://example.com/x"; t("after_url");`;
  const { text } = stripComments(src);
  check("URL not treated as comment", text.includes("after_url"), true);
  check("URL preserved", text.includes("https://example.com/x"), true);
}
{
  // Apostrophes inside JSX text must not swallow following code.
  const src = `<span>Don't forget water</span>\nconst label = t("survives_apostrophe");`;
  const { text } = stripComments(src);
  check("apostrophe does not swallow code", text.includes("survives_apostrophe"), true);
}
{
  // A genuine single-quoted string should still be skipped.
  const src = `const x = 't("in_single_quotes")'; t("outside");`;
  const { text } = stripComments(src);
  check("single-quoted string content skipped", text.includes("in_single_quotes"), false);
  check("outside key kept", text.includes("outside"), true);
}

console.log("\n=== 2. argument splitting ===");
check("no args", splitArgs(""), [""]);
check("one arg", splitArgs('"key"'), ['"key"']);
check("two args", splitArgs('"key", "Fallback text"'), ['"key"', '"Fallback text"']);
check("comma inside a string is not a separator",
  splitArgs('"key", "a, b, c"'), ['"key"', '"a, b, c"']);
check("commas inside an object are not separators",
  splitArgs('"key", { h: String(3), m: 4 }'), ['"key"', '{ h: String(3), m: 4 }']);
check("nested call commas are not separators",
  splitArgs('"key", fn(a, b), "x"'), ['"key"', 'fn(a, b)', '"x"']);

console.log("\n=== 3. fallback classification (the bug that produced a wrong headline number) ===");
const fbCases = [
  ['"key"',                                   "key", false, "bare key"],
  ['"key", "English fallback"',               "key", true,  "string fallback"],
  ['"key",\n   "English fallback"\n',        "key", true,  "prettier multi-line style"],
  ['\n   "key",\n   "fb"\n',                 "key", true,  "leading newline"],
  ['"key", { h: String(x) }',                "key", true,  "interpolation object"],
  ['`thank_you_${tier}`',                     null, false, "template key is not a literal"],
  ['keyVar',                                  null, false, "variable key"],
  ['"key", "text with {braces} inside"',     "key", true,  "braces in fallback"],
  ['"7_day_forecast", "7-Day Forecast"',     "7_day_forecast", true, "digit-leading key"],
];
for (const [arg, key, fb, label] of fbCases) {
  const r = classifyArgs(arg);
  check(`classify: ${label}`, [r.key, r.hasFallback], [key, fb]);
}

console.log("\n=== 4. scanning whole call sites ===");
{
  const src = [
    `const a = t("simple");`,
    `const b = t(\"multiline_key\",`,
    `  \"the fallback text\");`,
    `// const c = t(\"in_a_comment\");`,
    `/* t("in_block") */`,
    `const d = i18n.t("via_i18n_obj");`,
    `const e = obj.t("not_a_translation_call");`,
    `const f = t(\`templated_\${x}\`);`,
    `const g = t(\n  "7_day_forecast",\n  "7-Day Forecast");`,
    `const h = translateIfKey(k, t("nested_call_key", "fb"));`,
  ].join("\n");
  const { sites, dynamic } = scanSource(src, "test.tsx");
  const keys = sites.map((s) => s.key);
  check("literal keys found", keys.sort(),
    ["7_day_forecast", "multiline_key", "nested_call_key", "simple", "via_i18n_obj"].sort());
  check("commented key excluded", keys.includes("in_a_comment"), false);
  check("block comment key excluded", keys.includes("in_block"), false);
  check("obj.t( excluded", keys.includes("not_a_translation_call"), false);
  check("template key reported as dynamic", dynamic.some((d) => d.expr.includes("templated_")), true);
  const mk = sites.find((s) => s.key === "7_day_forecast");
  check("digit-leading key HAS fallback detected", mk?.hasFallback, true);
  const sl = sites.find((s) => s.key === "simple");
  check("bare key has no fallback", sl?.hasFallback, false);
  const ml = sites.find((s) => s.key === "multiline_key");
  check("multi-line key HAS fallback detected", ml?.hasFallback, true);
}

console.log("\n=== 5. leak detection against rendered markup ===");
{
  const keys = ["now", "live", "moderateRain", "zoomIn", "loadingRadar", "title"];
  const goodHtml = `<h3><span>Live Rain Radar</span><span>LIVE</span></h3><p>Now</p><button title="Zoom In">+</button>`;
  check("English labels are NOT leaks", findLeaks(goodHtml, keys), []);

  const badHtml = `<span>zoomIn</span><span>loadingRadar</span><span>Now</span><span>moderateRain</span>`;
  check("raw keys ARE leaks", findLeaks(badHtml, keys).sort(), ["loadingRadar", "moderateRain", "zoomIn"]);
  check("case-sensitive: 'Now' is a label, 'now' would be a leak",
    findLeaks(`<span>Now</span><span>now</span>`, keys), ["now"]);
}
{
  const html = `<div aria-label="Radar frame scrubber" title="Don&apos;t vanish">&amp;more</div>`;
  check("entity decoding", decodeEntities(html), `<div aria-label="Radar frame scrubber" title="Don't vanish">&more</div>`);
  const toks = visibleText(html);
  check("visibleText does not report attribute values as text", toks.includes("Radar frame scrubber"), false);
}

console.log(`\n${fails === 0 ? "SELFTEST PASSED" : `SELFTEST FAILED (${fails} of ${runs})`}`);
console.log(fails === 0
  ? "Scanning helpers validated. Downstream checks may be trusted."
  : "STOP: fix the helpers before believing any other check's numbers.");
process.exit(fails === 0 ? 0 : 1);
