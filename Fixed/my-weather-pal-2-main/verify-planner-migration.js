// Verify PLANNER keys were added to all locale files

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const localesDir = path.join(__dirname, "src/locales");

const plannerKeys = [
  "title",
  "subtitle",
  "tab_all",
  "tab_fitness",
  "tab_household",
  "tab_leisure",
  "level_ideal",
  "level_good",
  "level_fair",
  "level_avoid",
  "running",
  "laundry",
  "carwash",
  "picnic",
  "stargazing",
  "dogwalking",
  "swimming",
  "tip_running_ideal",
  "tip_running_hot",
  "tip_running_rain",
  "tip_running_aqi",
  "tip_laundry_ideal",
  "tip_laundry_slow",
  "tip_laundry_rain",
  "tip_carwash_ideal",
  "tip_carwash_rain",
  "tip_carwash_fair",
  "tip_picnic_ideal",
  "tip_picnic_wind",
  "tip_picnic_rain",
  "tip_stargazing_clear",
  "tip_stargazing_clouds",
  "tip_stargazing_day",
  "tip_dogwalking_ideal",
  "tip_dogwalking_hot",
  "tip_dogwalking_wet",
  "tip_swimming_ideal",
  "tip_swimming_cool",
  "tip_swimming_storm",
  "rain_risk_48h",
  "uv_index",
  "air_quality",
  "humidity",
  "wind_speed",
  "label_night_sky",
  "val_daytime",
  "val_night",
  "label_clouds",
  "val_clear",
  "val_cloudy",
  "label_ground_heat",
  "val_warm",
  "val_safe",
];

console.log("Verifying PLANNER keys in all 14 locale files...\n");

const languages = [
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
let allGood = true;

for (const lang of languages) {
  const localeFile = path.join(localesDir, `${lang}.json`);
  const localeContent = JSON.parse(fs.readFileSync(localeFile, "utf-8"));

  const missing = plannerKeys.filter((k) => !(k in localeContent));

  if (missing.length > 0) {
    allGood = false;
    console.log(`❌ ${lang}: MISSING ${missing.length} keys:`);
    missing.forEach((k) => console.log(`   - ${k}`));
  } else {
    console.log(`✅ ${lang}: All ${plannerKeys.length} PLANNER keys present`);
  }
}

console.log("\n" + (allGood ? "✅ ALL CHECKS PASSED" : "❌ SOME KEYS MISSING"));
