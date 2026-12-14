/**
 * convert-locales.js - regenerates src/locales/<lang>.ts from src/locales/<lang>.json
 *
 * FIX (2026-12-06): lines 14-15 used to contain literal U+2028 / U+2029 characters inside
 * regex literals. JavaScript treats both as LINE TERMINATORS, so the file failed to parse at
 * all - `node convert-locales.js` died with 'SyntaxError: Invalid regular expression: missing /'.
 * They are now written as the escapes \u2028 / \u2029, which match the same characters.
 * Verified: the repaired generator reproduces 12 of the 14 committed .ts files byte-for-byte
 * (en.ts and th.ts additionally carry art_gallery_meta_title / art_gallery_meta_desc, which
 * were added by hand and are NOT in the .json - regenerating would drop them).
 *
 * Note: src/locales/*.ts is what the app imports. Nothing imports the .json files, so editing
 * a .json alone has no runtime effect until this generator is run.
 */
const fs = require("fs");
const path = require("path");

const LOCALES_DIR = path.join(__dirname, "src", "locales");
const LOCALES = [
  "en",
  "th",
  "es",
  "ja",
  "zh",
  "hi",
  "fr",
  "de",
  "pt",
  "ru",
  "ar",
  "ko",
  "id",
  "vi",
];

function escapeString(str) {
  return str
    .replace(/\\/g, "\\\\")
    .replace(/'/g, "\\'")
    .replace(/\n/g, "\\n")
    .replace(/\r/g, "\\r")
    .replace(/\t/g, "\\t")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

function convertJsonToTs(jsonContent, locale) {
  const obj = JSON.parse(jsonContent);

  function formatValue(key, value, indent = 2) {
    const spaces = " ".repeat(indent);
    if (typeof value === "string") {
      return spaces + key + ": '" + escapeString(value) + "',";
    } else if (typeof value === "object" && value !== null) {
      const entries = Object.entries(value).map(([k, v]) => formatValue(k, v, indent + 2));
      return spaces + key + ": {\n" + entries.join("\n") + "\n" + spaces + "},";
    }
    return spaces + key + ": " + JSON.stringify(value) + ",";
  }

  const entries = Object.entries(obj).map(([key, value]) => formatValue(key, value));

  return (
    "/**\n * " +
    locale.toUpperCase() +
    " translations for My Weather Pal\n * Auto-generated from JSON - DO NOT EDIT MANUALLY\n */\nexport default {\n" +
    entries.join("\n") +
    "\n} as const;"
  );
}

function convertAll() {
  console.log("Converting locale files to TypeScript modules...\n");

  for (const locale of LOCALES) {
    const jsonPath = path.join(LOCALES_DIR, locale + ".json");
    const tsPath = path.join(LOCALES_DIR, locale + ".ts");

    if (!fs.existsSync(jsonPath)) {
      console.warn("WARNING: " + locale + ".json not found, skipping");
      continue;
    }

    const jsonContent = fs.readFileSync(jsonPath, "utf-8");
    const tsContent = convertJsonToTs(jsonContent, locale);
    fs.writeFileSync(tsPath, tsContent, "utf-8");
    console.log("Converted " + locale + ".json to " + locale + ".ts");
  }

  console.log("\nAll locale files converted!");
  console.log("You can now delete the .json files if desired.");
}

convertAll();
