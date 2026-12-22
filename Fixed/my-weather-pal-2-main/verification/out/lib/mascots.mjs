// src/lib/mascots.ts
// Root Beer Weather Mascot System — 100% Offline with Localized Catchphrases & Web Audio
import { getGrantedTierId, PRO_TIER_RANK } from "./monetization.mjs";
export const MASCOTS = [
    {
        id: "barley",
        name: "Barley",
        emoji: "🐻",
        species: "Brown Bear",
        personality: "Warm, cozy, and reassuring",
        quote: "A mug of frosted root beer makes any weather feel like home!",
        defaultTier: "free",
        avatarBg: "from-amber-600 to-amber-800",
        specialty: "Cozy cold weather & comforting rain chats",
    },
    {
        id: "sarsaparilla",
        name: "Sarsa",
        emoji: "🦊",
        species: "Red Fox",
        personality: "Clever, energetic, and witty",
        quote: "Sparkling fizz and brisk winds — let's check the radar together!",
        defaultTier: "free",
        avatarBg: "from-orange-500 to-amber-700",
        specialty: "Wind tracking & sudden temperature shifts",
    },
    {
        id: "vanilla_bean",
        name: "Vanilla",
        emoji: "🐰",
        species: "Snow Bunny",
        personality: "Sweet, gentle, and observant",
        quote: "Sunlight through the trees smells just like fresh vanilla cream.",
        defaultTier: "small",
        avatarBg: "from-yellow-400 to-amber-600",
        specialty: "UV index advice & morning sunrise tracker",
    },
    {
        id: "hops",
        name: "Hops",
        emoji: "🐿️",
        species: "Chipmunk",
        personality: "Playful, fast-talking, and eager",
        quote: "Grab your boots! Puddles are just natural splash zones!",
        defaultTier: "medium",
        avatarBg: "from-amber-700 to-amber-900",
        specialty: "Hourly rain chances & outdoor planner",
    },
    {
        id: "froth",
        name: "Froth",
        emoji: "🦉",
        species: "Barn Owl",
        personality: "Wise, calm, and nocturnal",
        quote: "Clear night skies and starry constellations. Savor the quiet moments.",
        defaultTier: "large",
        avatarBg: "from-indigo-700 to-purple-900",
        specialty: "Moon phases, nighttime stars & air quality",
    },
    {
        id: "barrel",
        name: "Barrel Master",
        emoji: "🦫",
        species: "Golden Beaver",
        personality: "Master builder, jolly, and celebratory",
        quote: "Unlimited drafts of crisp weather intelligence! You're the party VIP!",
        defaultTier: "party_pack",
        avatarBg: "from-amber-500 via-yellow-500 to-amber-700",
        specialty: "All-access weather dashboard & VIP forecast",
    },
];
const MASCOT_STORAGE_KEY = "weather:active_mascot_id";
const MASCOT_VISIBILITY_KEY = "weather:mascot_visible";
export function getActiveMascot() {
    if (typeof window === "undefined")
        return MASCOTS[0];
    try {
        const saved = localStorage.getItem(MASCOT_STORAGE_KEY);
        const found = MASCOTS.find((m) => m.id === saved);
        return found || MASCOTS[0];
    }
    catch {
        return MASCOTS[0];
    }
}
export function setActiveMascot(id) {
    if (typeof window === "undefined")
        return;
    try {
        localStorage.setItem(MASCOT_STORAGE_KEY, id);
        window.dispatchEvent(new CustomEvent("weather:mascot-changed", { detail: { id } }));
    }
    catch {
        /* intentionally ignored */
    }
}
export function isMascotVisible() {
    if (typeof window === "undefined")
        return true;
    try {
        const saved = localStorage.getItem(MASCOT_VISIBILITY_KEY);
        return saved === null ? true : saved === "true";
    }
    catch {
        return true;
    }
}
export function setMascotVisible(visible) {
    if (typeof window === "undefined")
        return;
    try {
        localStorage.setItem(MASCOT_VISIBILITY_KEY, String(visible));
        window.dispatchEvent(new CustomEvent("weather:mascot-visibility-changed", { detail: { visible } }));
    }
    catch {
        /* intentionally ignored */
    }
}
/**
 * The level word each tier id grants, from the shared rank table - "small"
 * mascots open at Small and up, "party_pack" mascots at Party Pack only.
 */
const MASCOT_TIER_RANK = {
    free: 0,
    small: 1,
    medium: 2,
    large: 3,
    party_pack: 4,
};
/** The tier id a mascot's defaultTier level stands for, or null for "free". */
const MASCOT_TIER_ID = {
    free: null,
    small: "small_root_beer_tier",
    medium: "medium_root_beer_tier",
    large: "large_root_beer_tier",
    party_pack: "party_pack_root_beer_tier",
};
export function isMascotUnlocked(mascot) {
    if (mascot.defaultTier === "free")
        return true;
    if (typeof window === "undefined")
        return false;
    try {
        // 2026-12-21 (item 6): the user's level used to come straight from the raw
        // `weather:pro_tier` key, which holds the tier NAME the grant path writes -
        // and so matched NONE of the level words in the map. The consequence was
        // two-way: a supporter who paid for Large kept the large mascots LOCKED,
        // while anyone who hand-edited `weather:pro_tier = "party_pack"` minted the
        // VIP mascot for free, no purchase and no receipt anywhere. The level now
        // comes from the RECEIPT-GATED tier id instead: the raw key claims nothing
        // on its own, and a real grant (ledger entry) unlocks what it was bought.
        const tierId = getGrantedTierId();
        const userLevel = tierId ? (PRO_TIER_RANK[tierId] ?? 0) : 0;
        const requiredLevel = MASCOT_TIER_RANK[mascot.defaultTier] ?? 0;
        return userLevel >= requiredLevel;
    }
    catch {
        return false;
    }
}
// Localized catchphrases for all 14 languages
const MASCOT_QUOTES_BY_LANG = {
    barley: {
        en: "A frosted mug of root beer makes any weather feel like home!",
        th: "เบียร์รูทเบียร์เย็นฉ่ำทำให้ทุกสภาพอากาศอบอุ่นเหมือนอยู่บ้าน!",
        es: "¡Una jarra de cerveza de raíz bien fría hace que cualquier clima se sienta como en casa!",
        fr: "Une bonne boisson fraîche rend chaque météo réconfortante !",
        de: "Ein kühles Glas macht jedes Wetter gemütlich!",
        ja: "冷たいルートビアがあれば、どんな天気でも心地よいですね！",
        ko: "시원한 음료 한 잔이면 어떤 날씨도 아늑하게 느껴져요!",
        zh: "一杯冰爽特饮，让任何天气都温暖如家！",
        it: "Una tazza fresca rende ogni clima accogliente!",
        pt: "Uma bebida gelada faz qualquer clima parecer em casa!",
        ru: "Прохладный напиток делает любую погоду уютной!",
        ar: "مشروب منعش يجعل أي طقس يشعرك بالدفء وكأنك في المنزل!",
        hi: "एक ताज़ा पेय किसी भी मौसम को घर जैसा आरामदायक बना देता है!",
        vi: "Một ly nước mát lạnh khiến thời tiết nào cũng thật dễ chịu!",
    },
    sarsaparilla: {
        en: "Sparkling fizz and brisk winds — let's check the radar together!",
        th: "ฟองซ่าสดชื่นกับลมเย็นสบาย — มาเช็คเรดาร์ฝนด้วยกันเลย!",
        es: "¡Burbujas chispeantes y vientos frescos — revisemos el radar juntos!",
        fr: "Des bulles pétillantes et un vent frais — regardons le radar ensemble !",
        de: "Prickelnde Frische und frischer Wind — lass uns das Radar prüfen!",
        ja: "爽快な泡と心地よい風 — 一緒に雨雲レーダーを見ましょう！",
        ko: "상쾌한 탄산과 시원한 바람 — 함께 레이더를 확인해요!",
        zh: "气泡升腾与清爽微风 — 让我们一起查看天气雷达吧！",
        it: "Bollicine frizzanti e brezza fresca — controlliamo il radar insieme!",
        pt: "Borbulhas refrescantes e ventos frescos — vamos ver o radar juntos!",
        ru: "Освежающие пузырьки и свежий ветер — давай проверим радар вместе!",
        ar: "فقاعات منعشة ورياح عليلة — دعنا نتفقد الرادار معاً!",
        hi: "ताज़गी भरी फ़िज़ और ठंडी हवा — आइए मिलकर रडार देखते हैं!",
        vi: "Bọt sủi sảng khoái và gió mát — cùng kiểm tra radar nhé!",
    },
    vanilla_bean: {
        en: "Sunlight through the trees smells just like fresh vanilla cream.",
        th: "แสงแดดส่องลอดทิวไม้ หอมละมุนเหมือนครีมวานิลลาสดชื่น",
        es: "La luz del sol entre los árboles huele a vainilla fresca y suave.",
        fr: "La lumière du soleil à travers les arbres sent bon la vanille.",
        de: "Sonnenlicht durch die Bäume duftet wie frische Vanillecreme.",
        ja: "木漏れ日はまるで焼きたてのバニラクリームのように優しい香りです。",
        ko: "나뭇잎 사이로 비치는 햇살이 바닐라 크림처럼 부드러워요.",
        zh: "透过树梢的阳光，就像新鲜的香草奶油般温暖怡人。",
        it: "La luce tra gli alberi profuma di vaniglia fresca.",
        pt: "A luz do sol entre as árvores cheira a creme de baunilha fresco.",
        ru: "Солнечный свет сквозь деревья пахнет свежей ванилью.",
        ar: "ضوء الشمس بين الأشجار يعبق برائحة الفانيليا اللطيفة.",
        hi: "पेड़ों के बीच से छनती धूप ताज़ा वैनिला जैसी महकती है।",
        vi: "Ánh nắng qua kẽ lá ngọt ngào tựa kem vani tươi mát.",
    },
    hops: {
        en: "Grab your boots! Puddles are just natural splash zones!",
        th: "หยิบบู๊ทขึ้นมาเลย! แอ่งน้ำขังคือพื้นที่เล่นน้ำสุดสนุก!",
        es: "¡Ponte las botas! ¡Los charcos son zonas de diversión natural!",
        fr: "Enfilez vos bottes ! Les flaques d'eau sont faites pour sauter !",
        de: "Zieh deine Stiefel an! Pfützen sind natürliche Spritzzonen!",
        ja: "ブーツを履いて！水たまりは自然のアトラクションだよ！",
        ko: "장화를 신어요! 물웅덩이는 자연이 만든 놀이터예요!",
        zh: "穿上雨靴！小水洼就是大自然的游乐场！",
        it: "Mettiti gli stivali! Le pozzanghere sono fatte per saltare!",
        pt: "Pegue suas galochas! Poças d'água são pura diversão!",
        ru: "Надевай сапоги! Лужи — это отличный повод поплескаться!",
        ar: "ارتدِ حذاء المطر! برك المياه هي مساحات للمرح!",
        hi: "अपने जूते पहन लें! पानी के गड्ढे मौज-मस्ती के लिए हैं!",
        vi: "Mang ủng vào nào! Vũng nước chính là khu vui chơi tự nhiên!",
    },
    froth: {
        en: "Clear night skies and starry constellations. Savor the quiet moments.",
        th: "ท้องฟ้ายามค่ำคืนแจ่มใสและดวงดาวพร่างพราย ดื่มด่ำกับช่วงเวลาสงบสุข",
        es: "Noches despejadas y constelaciones estrelladas. Disfruta de la calma.",
        fr: "Ciel nocturne dégagé et étoiles brillantes. Savourez le calme.",
        de: "Klarer Nachthimmel und Sterne. Genieße die ruhigen Momente.",
        ja: "澄んだ夜空に広がる星々。静かな時間をゆっくり味わいましょう。",
        ko: "맑은 밤하늘과 별자리들. 고요하고 아늑한 시간을 즐겨보세요.",
        zh: "清朗的夜空与满天繁星。尽情享受这宁静的美好时光。",
        it: "Cielo notturno limpido e costellazioni. Goditi il silenzio.",
        pt: "Céu noturno limpo e estrelas brilhantes. Aproveite a calmaria.",
        ru: "Ясное ночное небо и созвездия. Наслаждайся тихими моментами.",
        ar: "سماء ليلية صافية ونجوم متلألئة. استمتع بلحظات الهدوء.",
        hi: "साफ़ रात का आसमान और टिमटिमाते तारे। इस शांत पल का आनंद लें।",
        vi: "Bầu trời đêm trong trẻo ngàn sao. Hãy tận hưởng phút giây yên bình.",
    },
    barrel: {
        en: "Unlimited drafts of crisp weather intelligence! You're the party VIP!",
        th: "เสิร์ฟข้อมูลสภาพอากาศสดชื่นไม่จำกัด! คุณคือแขก VIP คนสำคัญ!",
        es: "¡Pronósticos frescos e ilimitados! ¡Eres el invitado VIP de la fiesta!",
        fr: "Des prévisions fraîches en illimité ! Vous êtes notre invité VIP !",
        de: "Unbegrenzte frische Wetterberichte! Du bist der VIP der Feier!",
        ja: "新鮮な天気情報をいつでもお届け！あなたは特別なパーティーVIPです！",
        ko: "무제한으로 제공되는 신선한 날씨 정보! 당신은 파티의 VIP입니다!",
        zh: "无限畅享即时天气情报！您就是最珍贵的专属贵宾！",
        it: "Previsioni meteo illimitate e fresche! Sei il nostro ospite VIP!",
        pt: "Previsões ilimitadas e fresquinhas! Você é o convidado VIP da festa!",
        ru: "Безлимитные свежие прогнозы! Ты наш главный VIP-гость!",
        ar: "توقعات طقس منعشة وغير محدودة! أنت ضيفنا المميز!",
        hi: "असीमित ताज़ा मौसम जानकारी! आप हमारे खास वीआईपी हैं!",
        vi: "Dự báo thời tiết tươi mới không giới hạn! Bạn là khách quý VIP của bữa tiệc!",
    },
};
const WEATHER_DIALOGUE_BY_LANG = {
    en: {
        smog: "Air quality is unhealthy today. Mask up and keep your root beer indoors!",
        thunder: "Thunder rumbles outside! Cozy up safe inside with a warm blanket.",
        rain: "Showers falling! Perfect weather to watch raindrops slide down the window.",
        cold: "Brrr, chilly air! Keep your paws warm and pour a spiced draft.",
        heat: "It's scorching hot today! Stay in the shade and grab an ice-cold frosty mug.",
        night: "The stars are shining peacefully. Rest well tonight!",
    },
    th: {
        smog: "คุณภาพอากาศวันนี้ไม่ค่อยดี สวมหน้ากากอนามัยและจิบเครื่องดื่มในร่มนะ!",
        thunder: "ฟ้าร้องคำรามอยู่ข้างนอก! พักผ่อนอยู่ในบ้านอย่างปลอดภัยและอบอุ่นนะ",
        rain: "ฝนกำลังตกพรำๆ! อากาศเหมาะกับการนั่งดูเม็ดฝนริมหน้าต่างที่สุด",
        cold: "บรื๋อ อากาศหนาวเย็น! ดูแลสุขภาพให้อบอุ่นอยู่เสมอนะ",
        heat: "อากาศร้อนจัดทีเดียว! หลบในที่ร่มแล้วเติมความสดชื่นด้วยเครื่องดื่มเย็นเฉียบนะ",
        night: "ดวงดาวส่องประกายเงียบสงบ พักผ่อนให้สบายคืนนี้นะครับ!",
    },
    es: {
        smog: "La calidad del aire no es buena hoy. ¡Usa mascarilla y quédate a resguardo!",
        thunder: "¡Truenos afuera! Quédate a salvo y abrigado en casa.",
        rain: "¡Está lloviendo! Buen momento para disfrutar de la vista tras la ventana.",
        cold: "¡Qué frío! Mantén tus manos calientes y toma algo reconfortante.",
        heat: "¡Mucho calor hoy! Busca sombra y disfruta de una bebida bien helada.",
        night: "Las estrellas brillan con calma. ¡Que descanses bien esta noche!",
    },
    fr: {
        smog: "L'air est pollué aujourd'hui. Portez un masque et restez à l'abri !",
        thunder: "L'orage gronde ! Restez bien au chaud et en sécurité à l'intérieur.",
        rain: "Il pleut ! Un temps idéal pour observer les gouttes derrière la vitre.",
        cold: "Brrr, quel froid ! Emmitouflez-vous bien avec une boisson chaude.",
        heat: "Forte chaleur aujourd'hui ! Restez à l'ombre avec un verre bien glacé.",
        night: "Les étoiles brillent paisiblement. Passez une douce nuit !",
    },
    de: {
        smog: "Die Luftqualität ist heute schlecht. Maske auf und drinnen bleiben!",
        thunder: "Draußen donnert es! Mach es dir drinnen sicher und gemütlich.",
        rain: "Es regnet! Perfekt, um Regentropfen am Fenster zu beobachten.",
        cold: "Brrr, ganz schön kalt! Warm anziehen und ein Heißgetränk genießen.",
        heat: "Heute ist es heiß! Such den Schatten und trink etwas Eiskaltes.",
        night: "Die Sterne funkeln friedlich. Schlaf heute Nacht gut!",
    },
    ja: {
        smog: "今日の空気質は少し悪めです。マスクをつけて室内で過ごしましょう！",
        thunder: "外で雷が鳴っています！安全な室内で暖かくしてお過ごしください。",
        rain: "雨が降ってきました。窓辺で雨粒を眺めるのも風情がありますね。",
        cold: "ブルッ、冷え込んできました！暖かくして風邪を引かないようにね。",
        heat: "今日はとても暑いです！日陰でしっかり水分補給をしてくださいね。",
        night: "星が穏やかに瞬いています。今夜はゆっくりお休みください！",
    },
    ko: {
        smog: "오늘 미세먼지 수치가 높아요. 마스크를 쓰고 실내에서 쉬어가세요!",
        thunder: "밖에서 천둥이 치고 있어요! 따뜻하고 안전한 실내에 머무르세요.",
        rain: "비가 내리고 있어요! 창밖 빗방울을 보며 여유를 즐겨보세요.",
        cold: "으슬으슬 쌀쌀한 날씨예요! 옷 따뜻하게 챙겨 입으세요.",
        heat: "오늘 햇살이 무척 뜨거워요! 그늘에서 시원한 음료로 열을 식히세요.",
        night: "별들이 은은하게 빛나는 밤이에요. 편안한 밤 보내세요!",
    },
    zh: {
        smog: "今天空气质量不太理想，戴好口罩在室内休息吧！",
        thunder: "窗外雷声阵阵！请留在温暖安全的室内哦。",
        rain: "下雨了！很适合在窗边静静欣赏雨丝滑落呢。",
        cold: "好冷的天气！多加件外套，注意保暖防寒哦。",
        heat: "今天气温偏高！记得躲进阴凉处，喝杯冰爽饮品解解暑。",
        night: "满天星斗静悄悄地闪烁。愿你今夜有个好梦！",
    },
    it: {
        smog: "La qualità dell'aria è scarsa oggi. Indossa una mascherina e resta al chiuso!",
        thunder: "Tuoni all'esterno! Resta al sicuro e al calduccio in casa.",
        rain: "Piove! Il momento ideale per rilassarsi guardando le gocce.",
        cold: "Brrr, fa freddo! Copriti bene e goditi una bevanda calda.",
        heat: "Fa molto caldo oggi! Cerca l'ombra e dissetati con qualcosa di fresco.",
        night: "Le stelle brillano serene. Buona notte e sogni d'oro!",
    },
    pt: {
        smog: "A qualidade do ar está ruim hoje. Use máscara e fique em local protegido!",
        thunder: "Trovões lá fora! Fique seguro e confortável dentro de casa.",
        rain: "Chuva caindo! Clima perfeito para relaxar ouvindo o som das gotas.",
        cold: "Que friozinho! Aqueça-se bem e tome uma bebida reconfortante.",
        heat: "Muito calor hoje! Fique na sombra e hidrate-se com uma bebida gelada.",
        night: "As estrelas brilham em paz. Tenha uma excelente noite!",
    },
    ru: {
        smog: "Качество воздуха сегодня неважное. Надень маску и оставайся в помещении!",
        thunder: "Гремит гром! Укройся в безопасном и уютном месте.",
        rain: "Идёт дождь! Приятно наблюдать за каплями из теплой комнаты.",
        cold: "Брр, холодно! Одевайся теплее и согревайся любимым напитком.",
        heat: "Сегодня очень жарко! Держись в тени и пей холодные напитки.",
        night: "Звезды мирно мерцают. Спокойной и уютной ночи!",
    },
    ar: {
        smog: "جودة الهواء غير صحية اليوم. ارتدِ الكمامة وابقَ في الداخل!",
        thunder: "الرعد يقصف في الخارج! ابقَ بأمان في دفء منزلك.",
        rain: "المطر يهطل! طقس جميل لمراقبة حبات المطر من النافذة.",
        cold: "الجو بارد جداً! ارتدِ ملابس دافئة واشرب شيئاً ساخناً.",
        heat: "الطقس حار جداً اليوم! ابقَ في الظل واستمتع بمشروب مثلج.",
        night: "النجوم تتلألأ بهدوء في السماء. طاب مساؤك ونوماً هنيئاً!",
    },
    hi: {
        smog: "आज वायु गुणवत्ता ठीक नहीं है। मास्क पहनें और घर के अंदर रहें!",
        thunder: "बाहर बिजली कड़क रही है! सुरक्षित और गर्म स्थान पर रहें।",
        rain: "बारिश हो रही है! खिड़की से बारिश की बूंदें देखने का मज़ा लें।",
        cold: "काफ़ी ठंड है! गर्म कपड़े पहनें और खुद को गर्म रखें।",
        heat: "आज बहुत गर्मी है! छांव में रहें और ठंडे पेय का आनंद लें।",
        night: "तारे शांति से चमक रहे हैं। आपकी रात सुखद और शांत हो!",
    },
    vi: {
        smog: "Chất lượng không khí hôm nay không tốt. Hãy đeo khẩu trang và ở trong nhà nhé!",
        thunder: "Bên ngoài đang có sấm sét! Hãy ở nơi an toàn và ấm cúng.",
        rain: "Mưa đang rơi! Thời tiết thật tuyệt để ngắm mưa bên khung cửa sổ.",
        cold: "Trời trở lạnh rồi! Nhớ mặc ấm và giữ gìn sức khỏe nhé.",
        heat: "Hôm nay trời nắng gắt! Hãy tìm bóng râm và giải nhiệt bằng thức uống mát lạnh.",
        night: "Bầu trời đêm ngàn sao thật yên bình. Chúc bạn một đêm ngon giấc!",
    },
};
/**
 * Weather-aware dialogue engine with root beer flavor supporting all 14 languages.
 * Fully guarded against non-string lang arguments to prevent runtime TypeErrors.
 */
export function getMascotSpeech(mascot, weather, lang = "en") {
    const safeLang = typeof lang === "string" ? lang : "en";
    const normLang = safeLang.toLowerCase().split("-")[0] || "en";
    const dialogue = WEATHER_DIALOGUE_BY_LANG[normLang] || WEATHER_DIALOGUE_BY_LANG["en"];
    if (!weather?.current) {
        return MASCOT_QUOTES_BY_LANG[mascot.id]?.[normLang] || mascot.quote;
    }
    const currentTemp = weather.current.temp ?? 0;
    const tempC = weather.unit === "imperial" ? ((currentTemp - 32) * 5) / 9 : currentTemp;
    const code = weather.current.code;
    const isNight = weather.current.is_day === 0;
    const aqi = weather.current.aqi ?? 0;
    // 1. Extreme Pollution / Unhealthy AQI
    if (aqi >= 101 || (weather.current.pm25 && weather.current.pm25 >= 35.5)) {
        return dialogue.smog;
    }
    // 2. Severe Thunderstorm
    if (code >= 95) {
        return dialogue.thunder;
    }
    // 3. Rain / Showers
    if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
        return dialogue.rain;
    }
    // 4. Freezing Cold
    if (tempC <= 5) {
        return dialogue.cold;
    }
    // 5. Extreme Heat
    if (tempC >= 32) {
        return dialogue.heat;
    }
    // 6. Peaceful Night
    if (isNight) {
        return dialogue.night;
    }
    // 7. Clear / Normal Day — Mascot's localized catchphrase
    return MASCOT_QUOTES_BY_LANG[mascot.id]?.[normLang] || mascot.quote;
}
/**
 * Get contextual companion tip for modal based on mascot, modal type and language.
 *
 * FIX 2026-12-17: added `lang` parameter so callers can request the tip in the
 * active app language. The tips object below is still English-only (adding
 * 1764 keys for 42 tips × 7 types × 6 mascots × 14 languages is a separate
 * i18n round). The parameter allows the caller to pass `i18n.language` and the
 * function can be extended to look up localized tips when the translations
 * land in the i18nExtra bundles. For now it returns the English string.
 */
export function getModalCompanionTip(mascot, modalType, lang = "en") {
    const tips = {
        forecast: {
            barley: "I'm keeping an eye on the temperature trends for you!",
            sarsaparilla: "Watch for sudden changes - I'll let you know!",
            vanilla_bean: "The UV index is important for your skin today.",
            hops: "Rain chances updated hourly - check the forecast strip!",
            froth: "Nighttime conditions looking clear for stargazing.",
            barrel: "Full weather dashboard access unlocked - enjoy!",
        },
        guide: {
            barley: "Meteorological standards made cozy - just for you!",
            sarsaparilla: "WMO codes decoded - no more guessing!",
            vanilla_bean: "Sunrise/sunset times explained beautifully.",
            hops: "Wind speeds and directions demystified!",
            froth: "Moon phases and astronomy - my favorite topic!",
            barrel: "All the weather knowledge you need in one place!",
        },
        postcard: {
            barley: "Send a warm weather greeting from our city!",
            sarsaparilla: "Custom watercolor postcards - so creative!",
            vanilla_bean: "Choose vintage, polaroid, or minimal style.",
            hops: "Share the weather with friends and family!",
            froth: "A beautiful keepsake of today's conditions.",
            barrel: "Premium postcard styles unlocked for VIPs!",
        },
        astronomy: {
            barley: "Sunrise and sunset times are so comforting.",
            sarsaparilla: "Track the moon phases with me!",
            vanilla_bean: "Golden hour photography tips incoming!",
            hops: "Daylight remaining - plan your outdoor time!",
            froth: "Starry constellations and lunar cycles - magical!",
            barrel: "Full astronomy tracker at your fingertips!",
        },
        planner: {
            barley: "Cozy indoor activities recommended today.",
            sarsaparilla: "Wind advisory - adjust your plans accordingly!",
            vanilla_bean: "UV protection needed for outdoor fun.",
            hops: "Best time windows for outdoor activities highlighted!",
            froth: "Air quality check before evening walks.",
            barrel: "Unlimited activity planning slots available!",
        },
        gallery: {
            barley: "Curated watercolor art for every weather mood.",
            sarsaparilla: "AI-generated weather art - so unique!",
            vanilla_bean: "Save your favorites to the gallery wall.",
            hops: "Create custom art for any city worldwide!",
            froth: "Night sky watercolors are my specialty.",
            barrel: "Unlimited AI generations and slots unlocked!",
        },
        payment: {
            barley: "Support keeps this app cozy and ad-free!",
            sarsaparilla: "Unlock premium features for better forecasts!",
            vanilla_bean: "Your contribution helps improve the app!",
            hops: "More slots, more art, no ads - worth it!",
            froth: "VIP perks include lifetime ad-free access.",
            barrel: "Party Pack unlocks everything forever!",
        },
    };
    return tips[modalType]?.[mascot.id] || `${mascot.name} is here to help with ${modalType}!`;
}
/**
 * Web Audio API gentle chime sound (100% offline & zero external assets)
 */
export function playCozyChime() {
    try {
        const AudioContextClass = window.AudioContext ?? window.webkitAudioContext;
        if (!AudioContextClass)
            return;
        const ctx = new AudioContextClass();
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(523.25, now); // C5
        osc.frequency.exponentialRampToValueAtTime(659.25, now + 0.08); // E5
        osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.18); // G5
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.25, now + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.46);
    }
    catch {
        /* intentionally ignored */
    }
}
