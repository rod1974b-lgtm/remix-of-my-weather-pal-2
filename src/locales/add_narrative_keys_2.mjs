// add_narrative_keys_2.mjs
// Adds the 7 "section" narrative keys to all 14 locale .ts and .json files.
import fs from "fs";
import path from "path";

const LOCALES_DIR = path.resolve("src/locales");

const KEYS = [
  "narr_today_tomorrow",
  "narr_today_sentence",
  "narr_tomorrow_sentence",
  "narr_looking_ahead",
  "narr_week_sentence",
  "narr_week_rain_late",
  "narr_week_chilly_nights",
];

const T = {
  th: {
    narr_today_tomorrow: "วันนี้และพรุ่งนี้",
    narr_today_sentence: "วันนี้อุณหภูมิสูงสุด {{high}}° ลดลงเหลือ {{low}}° ข้ามคืน โดย{{rain}}",
    narr_tomorrow_sentence: "พรุ่งนี้: {{condition}} สูงสุด {{high}}° ต่ำสุด {{low}}° โดย{{rain}}",
    narr_looking_ahead: "มองไปข้างหน้า",
    narr_week_sentence: "{{wetness}} ไปจนถึงต้นสัปดาห์หน้า โดยสูงสุดประมาณ {{high}}° ต่ำสุดประมาณ {{low}}°",
    narr_week_rain_late: "โอกาสฝนจะเพิ่มขึ้นในช่วงปลายสัปดาห์",
    narr_week_chilly_nights: "บางคืนอากาศเย็นประมาณ {{count}}°C",
  },
  es: {
    narr_today_tomorrow: "Hoy y mañana",
    narr_today_sentence: "Hoy alcanza {{high}}° y baja a {{low}}° durante la noche con {{rain}}.",
    narr_tomorrow_sentence: "Mañana: {{condition}}, hasta {{high}}° y mínimo {{low}}° con {{rain}}.",
    narr_looking_ahead: "Mirando hacia adelante",
    narr_week_sentence: "{{wetness}} hasta principios de la próxima semana con máximas cerca de {{high}}° y mínimas cerca de {{low}}°.",
    narr_week_rain_late: "Las probabilidades de lluvia aparecen más adelante en la semana.",
    narr_week_chilly_nights: "Algunas noches frescas alrededor de {{count}}°C.",
  },
  ja: {
    narr_today_tomorrow: "今日と明日",
    narr_today_sentence: "今日の最高気温は {{high}}°、夜には {{low}}° まで下がり、{{rain}}。",
    narr_tomorrow_sentence: "明日: {{condition}}、最高 {{high}}°、最低 {{low}}°、{{rain}}。",
    narr_looking_ahead: "先を見通すと",
    narr_week_sentence: "{{wetness}} が来週前半まで続き、最高気温は約 {{high}}°、最低気温は約 {{low}}°。",
    narr_week_rain_late: "週の後半は雨の可能性が出てきます。",
    narr_week_chilly_nights: "一部の夜は約 {{count}}°C と冷え込みます。",
  },
  zh: {
    narr_today_tomorrow: "今天与明天",
    narr_today_sentence: "今天最高 {{high}}°，夜间降至 {{low}}°，{{rain}}。",
    narr_tomorrow_sentence: "明天：{{condition}}，最高 {{high}}°，最低 {{low}}°，{{rain}}。",
    narr_looking_ahead: "前瞻",
    narr_week_sentence: "{{wetness}} 将持续到下周初，最高约 {{high}}°，最低约 {{low}}°。",
    narr_week_rain_late: "降雨机率在周后期会上升。",
    narr_week_chilly_nights: "部分夜晚气温约 {{count}}°C，较为寒凉。",
  },
  hi: {
    narr_today_tomorrow: "आज और कल",
    narr_today_sentence: "आज अधिकतम {{high}}° तक, रात में {{low}}° तक गिरकर, {{rain}}।",
    narr_tomorrow_sentence: "कल: {{condition}}, अधिकतम {{high}}°, न्यूनतम {{low}}°, {{rain}}।",
    narr_looking_ahead: "आगे देखते हुए",
    narr_week_sentence: "{{wetness}} अगले सप्ताह की शुरुआत तक, उच्चतम लगभग {{high}}° और न्यूनतम लगभग {{low}}°।",
    narr_week_rain_late: "सप्ताह के अंत में बारिश की संभावना बढ़ जाती है।",
    narr_week_chilly_nights: "कुछ रातें लगभग {{count}}°C तक ठंडी।",
  },
  fr: {
    narr_today_tomorrow: "Aujourd'hui et demain",
    narr_today_sentence: "Aujourd'hui, on atteint {{high}}° puis on descend à {{low}}° dans la nuit avec {{rain}}.",
    narr_tomorrow_sentence: "Demain : {{condition}}, jusqu'à {{high}}° et minimum {{low}}° avec {{rain}}.",
    narr_looking_ahead: "À venir",
    narr_week_sentence: "{{wetness}} jusqu'au début de la semaine prochaine, avec des maximales autour de {{high}}° et des minimales autour de {{low}}°.",
    narr_week_rain_late: "Les risques de pluie reviennent en fin de semaine.",
    narr_week_chilly_nights: "Quelques nuits fraîches autour de {{count}}°C.",
  },
  de: {
    narr_today_tomorrow: "Heute und morgen",
    narr_today_sentence: "Heute erreicht es {{high}}° und fällt über Nacht auf {{low}}° zurück – {{rain}}.",
    narr_tomorrow_sentence: "Morgen: {{condition}}, bis {{high}}° und runter auf {{low}}° mit {{rain}}.",
    narr_looking_ahead: "Im Ausblick",
    narr_week_sentence: "{{wetness}} bis Anfang nächster Woche, mit Höchstwerten um {{high}}° und Tiefstwerten um {{low}}°.",
    narr_week_rain_late: "Die Regenwahrscheinlichkeit steigt gegen Ende der Woche wieder.",
    narr_week_chilly_nights: "Einige kühle Nächte um {{count}}°C.",
  },
  pt: {
    narr_today_tomorrow: "Hoje e amanhã",
    narr_today_sentence: "Hoje alcança {{high}}° e cai para {{low}}° durante a noite com {{rain}}.",
    narr_tomorrow_sentence: "Amanhã: {{condition}}, até {{high}}° e mínima de {{low}}° com {{rain}}.",
    narr_looking_ahead: "Perspectivas",
    narr_week_sentence: "{{wetness}} até o início da próxima semana, com máximas perto de {{high}}° e mínimas perto de {{low}}°.",
    narr_week_rain_late: "As chances de chuva aumentam no fim da semana.",
    narr_week_chilly_nights: "Algumas noites frias em torno de {{count}}°C.",
  },
  ru: {
    narr_today_tomorrow: "Сегодня и завтра",
    narr_today_sentence: "Сегодня до {{high}}°, ночью опустится до {{low}}° – {{rain}}.",
    narr_tomorrow_sentence: "Завтра: {{condition}}, до {{high}}° и минимум {{low}}° – {{rain}}.",
    narr_looking_ahead: "Что дальше",
    narr_week_sentence: "{{wetness}} до начала следующей недели: максимумы около {{high}}°, минимумы около {{low}}°.",
    narr_week_rain_late: "Вероятность дождя вырастет ближе к концу недели.",
    narr_week_chilly_nights: "Отдельные ночи около {{count}}°C.",
  },
  ar: {
    narr_today_tomorrow: "اليوم وغداً",
    narr_today_sentence: "اليوم تصل إلى {{high}}° وتنخفض إلى {{low}}° ليلاً مع {{rain}}.",
    narr_tomorrow_sentence: "غداً: {{condition}}، حتى {{high}}° وأدنى {{low}}° مع {{rain}}.",
    narr_looking_ahead: "نظرة إلى الأمام",
    narr_week_sentence: "{{wetness}} حتى بداية الأسبوع القادم، مع ارتفاع قرب {{high}}° وانخفاض قرب {{low}}°.",
    narr_week_rain_late: "احتمالات المطر تعود في أواخر الأسبوع.",
    narr_week_chilly_nights: "بعض الليالي باردة حول {{count}}°م.",
  },
  ko: {
    narr_today_tomorrow: "오늘과 내일",
    narr_today_sentence: "오늘 최고 {{high}}°, 밤사이 {{low}}°까지 내려가며 {{rain}}.",
    narr_tomorrow_sentence: "내일: {{condition}}, 최고 {{high}}°, 최저 {{low}}°, {{rain}}.",
    narr_looking_ahead: "주간 전망",
    narr_week_sentence: "{{wetness}}이(가) 다음 주 초까지 이어지며 최고 약 {{high}}°, 최저 약 {{low}}°.",
    narr_week_rain_late: "주 후반에 비 가능성이 높아집니다.",
    narr_week_chilly_nights: "일부 밤은 약 {{count}}°C로 쌀쌀합니다.",
  },
  id: {
    narr_today_tomorrow: "Hari ini dan besok",
    narr_today_sentence: "Hari ini mencapai {{high}}° dan turun ke {{low}}° semalam dengan {{rain}}.",
    narr_tomorrow_sentence: "Besok: {{condition}}, hingga {{high}}° dan terendah {{low}}° dengan {{rain}}.",
    narr_looking_ahead: "Ke depan",
    narr_week_sentence: "{{wetness}} hingga awal pekan depan dengan tertinggi sekitar {{high}}° dan terendah sekitar {{low}}°.",
    narr_week_rain_late: "Kemungkinan hujan meningkat di akhir pekan.",
    narr_week_chilly_nights: "Beberapa malam dingin sekitar {{count}}°C.",
  },
  vi: {
    narr_today_tomorrow: "Hôm nay và ngày mai",
    narr_today_sentence: "Hôm nay lên tới {{high}}° và xuống còn {{low}}° qua đêm với {{rain}}.",
    narr_tomorrow_sentence: "Ngày mai: {{condition}}, cao nhất {{high}}° và thấp nhất {{low}}° với {{rain}}.",
    narr_looking_ahead: "Nhìn về phía trước",
    narr_week_sentence: "{{wetness}} đến đầu tuần sau với mức cao khoảng {{high}}° và mức thấp khoảng {{low}}°.",
    narr_week_rain_late: "Khả năng mưa xuất hiện vào cuối tuần.",
    narr_week_chilly_nights: "Một số đêm se lạnh khoảng {{count}}°C.",
  },
};

const EN = {
  narr_today_tomorrow: "Today & Tomorrow",
  narr_today_sentence: "Today peaks at {{high}}°, falling to {{low}}° overnight with {{rain}}.",
  narr_tomorrow_sentence: "Tomorrow: {{condition}}, up to {{high}}° and down to {{low}}° with {{rain}}.",
  narr_looking_ahead: "Looking Ahead",
  narr_week_sentence: "{{wetness}} through early next week with highs near {{high}}° and lows near {{low}}°.",
  narr_week_rain_late: "Rain chances creep in later in the week.",
  narr_week_chilly_nights: "Some chilly nights around {{count}}°C.",
};

const LOCALES = ["th","es","ja","zh","hi","fr","de","pt","ru","ar","ko","id","vi"];

for (const lang of LOCALES) {
  const tsPath = path.join(LOCALES_DIR, `${lang}.ts`);
  const ts = fs.readFileSync(tsPath, "utf-8");
  const marker = `} as const;`;
  const idx = ts.lastIndexOf(marker);
  const block = KEYS.map((k) => `  "${k}": "${(T[lang][k] ?? EN[k]).replace(/"/g, '\\"')}",`).join("\n");
  const newTs = ts.slice(0, idx) + "\n  /* Narrative section keys (2026-12-31) */\n" + block + "\n" + ts.slice(idx);
  fs.writeFileSync(tsPath, newTs, "utf-8");

  const jsonPath = path.join(LOCALES_DIR, `${lang}.json`);
  const json = JSON.parse(fs.readFileSync(jsonPath, "utf-8"));
  for (const k of KEYS) json[k] = T[lang][k] ?? EN[k];
  fs.writeFileSync(jsonPath, JSON.stringify(json, null, 2) + "\n", "utf-8");

  console.log(`${lang}: OK`);
}
console.log("Done.");
