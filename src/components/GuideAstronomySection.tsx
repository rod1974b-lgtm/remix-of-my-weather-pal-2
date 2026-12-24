// src/components/GuideAstronomySection.tsx
import React from "react";
import { useTranslation } from "react-i18next";
import { getLang, tDict } from "./WeatherGuideHelpers";

interface GuideAstronomySectionProps {
  topic: string;
  i18nLanguage: string;
}

export function GuideAstronomySection({ topic, i18nLanguage }: GuideAstronomySectionProps) {
  const { t, i18n } = useTranslation();
  const lang = getLang(i18nLanguage || i18n.language);

  if (topic !== "all" && topic !== "astronomy") return null;

  return (
    <div className="space-y-3 sm:space-y-4">
      <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
        <span className="shrink-0">☀️🌙</span>
        <span className="truncate">
          {tDict(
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
          )}
        </span>
      </h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3 text-xs sm:text-sm">
        <div className="p-3 sm:p-3.5 rounded-2xl bg-card border border-border/60 space-y-1.5 sm:space-y-2">
          <div className="flex items-center gap-2 text-amber-500 font-bold">
            <span>🌅</span>
            <span>
              {tDict(
                {
                  en: "Sunrise & Morning Twilight",
                  th: "พระอาทิตย์ขึ้น & แสงเงินแสงทอง",
                  ja: "日の出と朝の薄明",
                  ko: "일출과 새벽 황혼",
                  zh: "日出与晨昏",
                  es: "Salida del sol y crepúsculo matutino",
                  fr: "Lever du soleil et crépuscule matinal",
                  de: "Sonnenaufgang & Morgen-Dämmerung",
                  id: "Matahari Terbit & Senja Pagi",
                  vi: "Bình minh & Hừng đông buổi sáng",
                  pt: "Nascer do sol e crepúsculo matinal",
                  ru: "Восход и утренняя заря",
                  ar: "شروق الشمس والشفق الصباحي",
                  hi: "सूर्योदय और प्रातः संध्या",
                },
                lang,
              )}
            </span>
          </div>
          <p className="text-muted-foreground leading-relaxed">
            {tDict(
              {
                en: "The moment the upper limb of the sun appears on the horizon. Civil twilight begins ~30 minutes earlier, offering ample natural ambient light before sunrise.",
                th: "ช่วงเวลาที่ขอบบนของดวงอาทิตย์แตะขอบฟ้า แสงทไวไลท์จะเริ่มก่อนหน้าประมาณ 30 นาที ให้ความสว่างตามธรรมชาติโดยไม่ต้องเปิดไฟ",
                ja: "太陽の上縁が地平線に出る瞬間です。市民薄明は約30分早く始まると、日の出前の十分な自然光が得られます。",
                ko: "태양의 상단이 지평선에 나타나는 순간입니다. 문명 황혼은 약 30분 먼저 시작되어 일출 전까지 충분한 자연광을 제공합니다.",
                zh: "太阳上边缘出现于地平线之上的时刻。民用晨昏约早30分钟开始，日出前已能提供充足的自然光。",
                es: "El momento en que el borde superior del sol aparece sobre el horizonte. El crepúsculo civil comienza unos 30 minutos antes, con luz natural de sobra antes de la salida.",
                fr: "Le moment où le bord supérieur du soleil apparaît à l'horizon. Le crépuscule civil commence environ 30 minutes plus tôt, offrant une lumière naturelle suffisante avant le lever.",
                de: "Der Moment, in dem der obere Rand der Sonne über dem Horizont erscheint. Die zivile Dämmerung beginnt ca. 30 Minuten früher und bietet vor Sonnenaufgang reichlich natürliches Licht.",
                id: "Momen saat tepi atas matahari muncul di ufuk. Fajar warga dimulai sekitar 30 menit sebelumnya, menyediakan cahaya alami yang cukup sebelum matahari terbit.",
                vi: "Khoảnh khắc mép trên của Mặt Trời mọc trên đường chân trời. Hừng đông dân sự bắt đầu sớm hơn ~30 phút, mang lại ánh sáng tự nhiên đầy đủ trước bình minh.",
                pt: "O momento em que o bordo superior do sol aparece no horizonte. O crepúsculo civil começa cerca de 30 minutos antes, com luz natural de sobra antes do nascer.",
                ru: "Момент, когда верхний край солнца появляется над горизонтом. Гражданские сумерки начинаются примерно на 30 минут раньше, давая достаточно естественного света до восхода.",
                ar: "اللحظة التي يظهر فيها الحد الأعلى للشمس فوق الأفق. يبدأ الشفق المدني قبل نحو 30 دقيقة، مانحاً ضوءاً طبيعياً وافياً قبل الشروق.",
                hi: "वह वक्त जब सूर्य का ऊपरी किनारा क्षितिज पर दिखता है। नागरिक संध्या लगभग 30 मिनट पहले शुरू होती है और सूर्योदय से पहले पर्याप्त प्राकृतिक प्रकाश देती है।",
              },
              lang,
            )}
          </p>
        </div>

        <div className="p-3 sm:p-3.5 rounded-2xl bg-card border border-border/60 space-y-1.5 sm:space-y-2">
          <div className="flex items-center gap-2 text-amber-600 font-bold">
            <span>🌇</span>
            <span>
              {tDict(
                {
                  en: "Sunset & Golden Hour",
                  th: "พระอาทิตย์ตก & ช่วงเวลาแสงสีทอง",
                  ja: "日の入りとゴールデンアワー",
                  ko: "일몰과 골든 아워",
                  zh: "日落与黄金时刻",
                  es: "Puesta de sol y hora dorada",
                  fr: "Coucher du soleil et heure dorée",
                  de: "Sonnenuntergang & Goldene Stunde",
                  id: "Matahari Terbenam & Jam Emas",
                  vi: "Hoàng hôn & Giờ vàng",
                  pt: "Pôr do sol e hora dourada",
                  ru: "Закат и золотой час",
                  ar: "غروب الشمس والساعة الذهبية",
                  hi: "सूर्यास्त और गोल्डन ऑवर",
                },
                lang,
              )}
            </span>
          </div>
          <p className="text-muted-foreground leading-relaxed">
            {tDict(
              {
                en: "Occurs as the sun dips below the horizon. The 45 minutes surrounding sunset provide soft, warm, diffused sunlight ideal for atmospheric photography.",
                th: "เกิดขึ้นเมื่อดวงอาทิตย์ลับขอบฟ้า ในช่วง 45 นาทีก่อนและหลังตก ดินแดนจะถูกอาบด้วยแสงสีทองนุ่มนวล เหมาะสำหรับการถ่ายภาพ",
                ja: "太陽が地平線の下に沈むと始まります。日の入りの前後45分は柔らかく暖かい拡散光になり、風景写真に最適です。",
                ko: "태양이 지평선 아래로 잠기며 시작됩니다. 일몰 전후 45분은 부드럽고 따뜻한 확산광으로, 풍경 사진에 이상적입니다.",
                zh: "太阳沉入地平线之下时发生。日落前后45分钟的柔和暖色漫射光，非常适合拍摄氛围照片。",
                es: "Ocurre cuando el sol se hunde bajo el horizonte. Los 45 minutos alrededor de la puesta ofrecen una luz cálida y difusa, ideal para fotografía atmosférica.",
                fr: "Survient lorsque le soleil s'enfonce sous l'horizon. Les 45 minutes autour du coucher offrent une lumière douce et diffuse, idéale pour la photographie d'ambiance.",
                de: "Tritt ein, wenn die Sonne unter den Horizont sinkt. Die 45 Minuten um den Untergang bieten weiches, warmes Streulicht – ideal für stimmungsvolle Fotografie.",
                id: "Terjadi saat matahari tenggelam di bawah ufuk. 45 menit sekitar matahari terbenam memberi cahaya hangat yang lembut, ideal untuk foto suasana.",
                vi: "Xảy ra khi Mặt Trời lặn xuống dưới chân trời. 45 phút quanh giờ lặn cho ánh sáng ấm áp, dịu nhẹ, lý tưởng cho nhiếp ảnh bầu không khí.",
                pt: "Ocorre quando o sol se põe abaixo do horizonte. Os 45 minutos em torno do pôr-do-sol oferecem luz quente e difusa, ideal para fotografia atmosférica.",
                ru: "Наступает, когда солнце уходит за горизонт. 45 минут вокруг заката дают мягкий тёплый рассеянный свет — идеален для атмосферной фотографии.",
                ar: "يحدث عند غروب الشمس تحت الأفق. تمنح الـ45 دقيقة المحيطة بالغروب ضوءاً دافئاً ناعماً متشتّتاً، مثالية للتصوير الجويّ.",
                hi: "तब होता है जब सूर्य क्षितिज के नीचे चला जाता है। सूर्यास्त के चारों ओर 45 मिनट कोमल, गर्म फैला हुआ प्रकाश देते हैं जो दृश्य फोटोग्राफी के लिए आदर्श है।",
              },
              lang,
            )}
          </p>
        </div>

        <div className="p-3 sm:p-3.5 rounded-2xl bg-card border border-border/60 space-y-1.5 sm:space-y-2">
          <div className="flex items-center gap-2 text-indigo-400 font-bold">
            <span>🌕</span>
            <span>
              {tDict(
                {
                  en: "Lunar Illumination & Phases",
                  th: "ความสว่างและดิถีดวงจันทร์",
                  ja: "月面の照度と満ち欠け",
                  ko: "달의 밝기와 삭망(위상)",
                  zh: "月面照明与月相",
                  es: "Iluminación lunar y fases",
                  fr: "Illumination et phases de la Lune",
                  de: "Mondbeleuchtung & Phasen",
                  id: "Pencahayaan & Fase Bulan",
                  vi: "Độ sáng & Tuần trăng của Mặt Trăng",
                  pt: "Iluminação e fases da Lua",
                  ru: "Освещённость и фазы Луны",
                  ar: "إضاءة القمر ومراحله",
                  hi: "चंद्रमा की रोशनी और चरण",
                },
                lang,
              )}
            </span>
          </div>
          <p className="text-muted-foreground leading-relaxed">
            {tDict(
              {
                en: "A complete synodic month spans 29.53 days, cycling through New Moon (0%), First Quarter (50%), Full Moon (100%), and Last Quarter (50%), influencing ocean tides.",
                th: "รอบดิถีจันทร์ครบวงจรใน 29.53 วัน หมุนเวียนจากเดือนดับ (0%) จันทร์เสี้ยว จันทร์เพ็ญ (100%) และส่งผลโดยตรงต่อน้ำขึ้นน้ำลงของทะเล",
                ja: "朔望月(見かけの月齢周期)は29.53日。新月(0%)→上弦(50%)→満月(100%)→下弦(50%)と移り変わり、潮にも影響します。",
                ko: "한 삭망월은 29.53일이며, 신월(0%)→상현달(50%)→만월(100%)→하현달(50%)을 반복하며 바다의 조류에도 영향을 줍니다.",
                zh: "一个朔望月历时29.53天，依次经历新月(0%)、上弦月(50%)、满月(100%)、下弦月(50%)，并影响海洋潮汐。",
                es: "Un mes sinódico completo abarca 29,53 días, pasando de Luna Nueva (0%), Cuarto Creciente (50%), Luna Llena (100%) y Cuarto Menguante (50%), con efecto en las mareas.",
                fr: "Un mois synodique complet dure 29,53 jours, en passant de la Nouvelle Lune (0 %), au Premier Croissant (50 %), à la Pleine Lune (100 %) et au Dernier Croissant (50 %), influençant les marées.",
                de: "Ein kompletter synodischer Monat umfasst 29,53 Tage und durchläuft Neumond (0 %), Zunehmende Sichel (50 %), Vollmond (100 %) und Abnehmende Sichel (50 %), was die Gezeiten beeinflusst.",
                id: "Satu bulan sinodis lengkap berlangsung 29,53 hari, berputar dari Bulan Baru (0%), Bulan Sepertiga (50%), Purnama (100%), dan Bulan Sepertiga Terakhir (50%), memengaruhi pasang surut laut.",
                vi: "Một chu kỳ hội 29.53 ngày, luân chuyển từ Trăng mới (0%), Thượng tuần (50%), Trăng tròn (100%), Hạ tuần (50%), ảnh hưởng đến thủy triều.",
                pt: "Um mês sinódico completo abrange 29,53 dias, passando de Lua Nova (0%), Quarto Crescente (50%), Lua Cheia (100%) e Quarto Minguante (50%), influindo nas marés.",
                ru: "Полный синодический месяц длится 29,53 дня: новолуние (0 %), первая четверть (50 %), полнолуние (100 %), последняя четверть (50 %), что влияет на приливы.",
                ar: "يستمر الشهر السنوسي الكامل 29.53 يوماً، متدرجاً من المحاق (0%) والربع الأول (50%) والبدر (100%) والربع الأخير (50%)، مؤثراً في المدّ والجزر.",
                hi: "एक पूर्ण संयोगमास 29.53 दिन में पूरा होता है: अमावस्या (0%), प्रथम चतुर्थांश (50%), पूर्णिमा (100%), और अन्तिम चतुर्थांश (50%), जो समुद्र के ज्वार-भात को प्रभावित करता है।",
              },
              lang,
            )}
          </p>
        </div>

        <div className="p-3 sm:p-3.5 rounded-2xl bg-card border border-border/60 space-y-1.5 sm:space-y-2">
          <div className="flex items-center gap-2 text-sky-400 font-bold">
            <span>⏱️</span>
            <span>
              {tDict(
                {
                  en: "Daylight Hours Remaining",
                  th: "ชั่วโมงแสงธรรมชาติที่เหลืออยู่",
                  ja: "残りの日光時間",
                  ko: "남은 일조 시간",
                  zh: "剩余日照时间",
                  es: "Horas de luz diurna restantes",
                  fr: "Heures de clarté restantes",
                  de: "Verbleibende Tageslichtstunden",
                  id: "Sisa Jam Terang",
                  vi: "Số giờ ban ngày còn lại",
                  pt: "Horas de luz restantes",
                  ru: "Оставшиеся часы света",
                  ar: "ساعات الضوء المتبقية",
                  hi: "शेष सूर्यप्रकाश घंटे",
                },
                lang,
              )}
            </span>
          </div>
          <p className="text-muted-foreground leading-relaxed">
            {tDict(
              {
                en: "Real-time astronomical counter calculating remaining useful daylight based on your precise latitude, solar elevation, and solar noon azimuth.",
                th: "ตัวนับดาราศาสตร์แบบเรียลไทม์ คำนวณชั่วโมงแสงแดดธรรมชาติที่เหลืออยู่ในแต่ละวันตามพิกัดละติจูดและมุมเงยของดวงอาทิตย์",
                ja: "正確な緯度・太陽高度・正午の方位から、実用日光の残り時間をリアルタイムで計算する天文カウンターです。",
                ko: "정확한 위도와 태양 고도, 정오 방위를 근거로 남은 유용한 일조 시간을 실시간으로 계산하는 천문 카운터입니다.",
                zh: "根据你精确的纬度、太阳高度角与正午方位，实时计算当日剩余有效日照时间的天文计数器。",
                es: "Contador astronómico en tiempo real que calcula la luz diurna útil restante según tu latitud exacta, la elevación solar y el azimuth del mediodía.",
                fr: "Compteur astronomique en temps réel calculant la clarté utile restante selon votre latitude exacte, l'élévation solaire et l'azimut du midi solaire.",
                de: "Echtzeit-Astronomie-Zähler, der das verbleibende nutzbare Tageslicht auf Basis Ihrer genauen Breite, der Sonnenhöhe und des Mittagssonnensazimuts berechnet.",
                id: "Penghitung astronomi real-time yang menghitung sisa cahaya siang yang berguna berdasarkan lintang Anda, elevasi matahari, dan azimut tengah hari matahari.",
                vi: "Bộ đếm thiên văn theo thời gian thực, tính giờ ánh sáng hữu ích còn lại dựa trên vĩ độ chính xác, độ cao Mặt Trời và hướng phương vị lúc trưa Mặt Trời.",
                pt: "Contador astronômico em tempo real que calcula a luz diurna útil restante com base na sua latitude exata, na elevação solar e no azimute do meio-dia solar.",
                ru: "Астрономический счётчик в реальном времени: считает оставшееся полезное дневное время по вашей точной широте, высоте солнца и азимуту полуденного солнца.",
                ar: "عدّاد فلكي لحظي يحسب الضوء النفعي المتبقي بحسب خط عرضك الدقيق والارتفاع الشمسي والاتجاه القبلي عند الظهيرة.",
                hi: "वास्तविक समय का खगोलीय काउंटर जो आपके सटीक अक्षांश, सूर्य की ऊँचाई और मध्याह्न की दिशा के आधार पर शेष उपयोगी दिन का प्रकाश गणना करता है।",
              },
              lang,
            )}
          </p>
        </div>
      </div>
    </div>
  );
}

export default GuideAstronomySection;
