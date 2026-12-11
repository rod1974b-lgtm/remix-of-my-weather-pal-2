import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useTranslation } from "react-i18next";
import { getLang, tDict } from "./WeatherGuideHelpers.mjs";
export function GuideAstronomySection({ topic, i18nLanguage }) {
  const { t, i18n } = useTranslation();
  const lang = getLang(i18nLanguage || i18n.language);
  if (topic !== "all" && topic !== "astronomy") return null;
  return _jsxs("div", {
    className: "space-y-4",
    children: [
      _jsxs("h3", {
        className: "text-sm font-bold text-foreground flex items-center gap-2",
        children: [
          _jsx("span", { children: "\u2600\uFE0F\uD83C\uDF19" }),
          _jsx("span", {
            children: tDict(
              {
                en: "Solar Arch, Daylight Arc & Lunar Cycles",
                th: "การโคจรของดวงอาทิตย์ ช่วงแสงรายวัน และดิถีจันทร์",
                ja: "太陽の軌道・日照アーク・月の満ち欠け",
                ko: "태양의 호, 일조 시간 및 달의 위상",
                zh: "太阳运行弧线、日照周期与月相周期",
                es: "Arco Solar, Duración del Día y Fases Lunares",
                fr: "Arc Solaire, Durée du Jour & Phases Lunaires",
                de: "Sonnenbogen, Tageslichtdauer & Mondphasen",
                id: "Busur Matahari, Durasi Siang, dan Fase Bulan",
                vi: "Vòng cung Mặt Trời, Ánh sáng ban ngày & Tuần trăng",
                pt: "Arco Solar, Duração da Luz Solar e Fases da Lua",
                ru: "Солнечная дуга, световой день и фазы Луны",
                ar: "مسار الشمس وقوس ضوء النهار وأطوار القمر",
                hi: "सौर चाप, दिन की रोशनी और चंद्रमा के चरण",
              },
              lang,
            ),
          }),
        ],
      }),
      _jsxs("div", {
        className: "grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs",
        children: [
          _jsxs("div", {
            className: "p-3.5 rounded-2xl bg-card border border-border/60 space-y-2",
            children: [
              _jsxs("div", {
                className: "flex items-center gap-2 text-amber-500 font-bold",
                children: [
                  _jsx("span", { children: "\uD83C\uDF05" }),
                  _jsx("span", {
                    children: tDict(
                      { en: "Sunrise & Morning Twilight", th: "พระอาทิตย์ขึ้น & แสงเงินแสงทอง" },
                      lang,
                    ),
                  }),
                ],
              }),
              _jsx("p", {
                className: "text-muted-foreground leading-relaxed",
                children: tDict(
                  {
                    en: "The moment the upper limb of the sun appears on the horizon. Civil twilight begins ~30 minutes earlier, offering ample natural ambient light before sunrise.",
                    th: "ช่วงเวลาที่ขอบบนของดวงอาทิตย์แตะขอบฟ้า แสงทไวไลท์จะเริ่มก่อนหน้าประมาณ 30 นาที ให้ความสว่างตามธรรมชาติโดยไม่ต้องเปิดไฟ",
                  },
                  lang,
                ),
              }),
            ],
          }),
          _jsxs("div", {
            className: "p-3.5 rounded-2xl bg-card border border-border/60 space-y-2",
            children: [
              _jsxs("div", {
                className: "flex items-center gap-2 text-amber-600 font-bold",
                children: [
                  _jsx("span", { children: "\uD83C\uDF07" }),
                  _jsx("span", {
                    children: tDict(
                      { en: "Sunset & Golden Hour", th: "พระอาทิตย์ตก & ช่วงเวลาแสงสีทอง" },
                      lang,
                    ),
                  }),
                ],
              }),
              _jsx("p", {
                className: "text-muted-foreground leading-relaxed",
                children: tDict(
                  {
                    en: "Occurs as the sun dips below the horizon. The 45 minutes surrounding sunset provide soft, warm, diffused sunlight ideal for atmospheric photography.",
                    th: "เกิดขึ้นเมื่อดวงอาทิตย์ลับขอบฟ้า ในช่วง 45 นาทีก่อนและหลังตก ดินแดนจะถูกอาบด้วยแสงสีทองนุ่มนวล เหมาะสำหรับการถ่ายภาพ",
                  },
                  lang,
                ),
              }),
            ],
          }),
          _jsxs("div", {
            className: "p-3.5 rounded-2xl bg-card border border-border/60 space-y-2",
            children: [
              _jsxs("div", {
                className: "flex items-center gap-2 text-indigo-400 font-bold",
                children: [
                  _jsx("span", { children: "\uD83C\uDF15" }),
                  _jsx("span", {
                    children: tDict(
                      { en: "Lunar Illumination & Phases", th: "ความสว่างและดิถีดวงจันทร์" },
                      lang,
                    ),
                  }),
                ],
              }),
              _jsx("p", {
                className: "text-muted-foreground leading-relaxed",
                children: tDict(
                  {
                    en: "A complete synodic month spans 29.53 days, cycling through New Moon (0%), First Quarter (50%), Full Moon (100%), and Last Quarter (50%), influencing ocean tides.",
                    th: "รอบดิถีจันทร์ครบวงจรใน 29.53 วัน หมุนเวียนจากเดือนดับ (0%) จันทร์เสี้ยว จันทร์เพ็ญ (100%) และส่งผลโดยตรงต่อน้ำขึ้นน้ำลงของทะเล",
                  },
                  lang,
                ),
              }),
            ],
          }),
          _jsxs("div", {
            className: "p-3.5 rounded-2xl bg-card border border-border/60 space-y-2",
            children: [
              _jsxs("div", {
                className: "flex items-center gap-2 text-sky-400 font-bold",
                children: [
                  _jsx("span", { children: "\u23F1\uFE0F" }),
                  _jsx("span", {
                    children: tDict(
                      { en: "Daylight Hours Remaining", th: "ชั่วโมงแสงธรรมชาติที่เหลืออยู่" },
                      lang,
                    ),
                  }),
                ],
              }),
              _jsx("p", {
                className: "text-muted-foreground leading-relaxed",
                children: tDict(
                  {
                    en: "Real-time astronomical counter calculating remaining useful daylight based on your precise latitude, solar elevation, and solar noon azimuth.",
                    th: "ตัวนับดาราศาสตร์แบบเรียลไทม์ คำนวณชั่วโมงแสงแดดธรรมชาติที่เหลืออยู่ในแต่ละวันตามพิกัดละติจูดและมุมเงยของดวงอาทิตย์",
                  },
                  lang,
                ),
              }),
            ],
          }),
        ],
      }),
    ],
  });
}
export default GuideAstronomySection;
