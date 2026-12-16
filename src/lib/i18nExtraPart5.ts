// src/lib/i18nExtraPart5.ts
//
// Complete 14-language bundle for the Landmarks tab's two art styles
// (watercolor / real photographs) — checklist item 9: no hardcoded English.
//
// WHY A NEW FILE INSTEAD OF EDITING src/locales/*
// src/locales/<lang>.json is the generator's input and <lang>.ts is its output
// ("Auto-generated from JSON - DO NOT EDIT MANUALLY"), so adding keys to the .ts
// alone means the next `node convert-locales.js` run silently deletes them. Writing
// them in an extras bundle puts them where the gallery's own tab labels already
// live (tab_city_landmarks / tab_saved_slots are in Part 4) and keeps one source
// for all 14 languages.
//
// SAFETY: this bundle holds ONLY the 13 keys below, and none of them exists in any
// other source (verified by grep across src/locales and i18Extra1-4 + i18n.ts). It
// deliberately does NOT redefine btn_apply_wallpaper: that key already ships in 14
// languages as "Set as Wallpaper", and the Landmarks cards use it with an "Apply"
// default — reusing the existing translation is the point of using the key at all.
//
// PLACEHOLDERS: {{city}} and {{author}} appear in all 14 translations, because
// i18next interpolation has no fallback — a locale that drops one prints the braces.
export const extraResourcesPart5: Record<string, Record<string, string>> = {
  en: {
    city_gallery_desc:
      "Authentic watercolor paintings and scenic backdrops matching the current atmospheric conditions in {{city}}.",
    city_gallery_desc_real:
      "Real photographs of the landmarks around {{city}}, from Wikimedia Commons.",
    landmark_style_label: "Landmark art style",
    landmark_style_watercolor: "Watercolor",
    landmark_style_real: "Real Photos",
    real_photos_loading: "Finding real photos of this city…",
    real_photos_empty: "No real photographs were found for {{city}}. Try the watercolor view.",
    real_photos_failed: "Could not reach the photo library. Check your connection and try again.",
    real_photos_retry: "Try again",
    real_photos_attribution:
      "Photographs are from Wikimedia Commons and remain under their own licenses.",
    real_landmarks_label: "Real landmark photographs",
    photo_credit: "Photo by {{author}}",
    photo_credit_unknown: "Photo from Wikimedia Commons",
  },
  th: {
    city_gallery_desc: "ภาพวาดสีน้ำและฉากหลังที่คัดสรรให้ตรงกับสภาพอากาศปัจจุบันใน{{city}}",
    city_gallery_desc_real: "ภาพถ่ายจริงของสถานที่สำคัญรอบ{{city}} จาก Wikimedia Commons",
    landmark_style_label: "สไตล์ภาพสถานที่สำคัญ",
    landmark_style_watercolor: "สีน้ำ",
    landmark_style_real: "ภาพถ่ายจริง",
    real_photos_loading: "กำลังค้นหาภาพถ่ายจริงของเมืองนี้…",
    real_photos_empty: "ไม่พบภาพถ่ายจริงของ{{city}} ลองดูแบบภาพสีน้ำ",
    real_photos_failed: "เชื่อมต่อคลังรูปภาพไม่ได้ ตรวจสอบการเชื่อมต่อแล้วลองอีกครั้ง",
    real_photos_retry: "ลองอีกครั้ง",
    real_photos_attribution:
      "รูปภาพทั้งหมดมาจาก Wikimedia Commons และอยู่ภายใต้สัญญาอนุญาตของตนเอง",
    real_landmarks_label: "ภาพถ่ายสถานที่สำคัญจริง",
    photo_credit: "ภาพถ่ายโดย {{author}}",
    photo_credit_unknown: "ภาพถ่ายจาก Wikimedia Commons",
  },
  es: {
    city_gallery_desc:
      "Pinturas acuarelas auténticas y paisajes que reflejan las condiciones atmosféricas actuales de {{city}}.",
    city_gallery_desc_real:
      "Fotografías reales de los monumentos alrededor de {{city}}, de Wikimedia Commons.",
    landmark_style_label: "Estilo artístico de los monumentos",
    landmark_style_watercolor: "Acuarela",
    landmark_style_real: "Fotos reales",
    real_photos_loading: "Buscando fotos reales de esta ciudad…",
    real_photos_empty:
      "No se encontraron fotografías reales de {{city}}. Prueba la vista de acuarela.",
    real_photos_failed:
      "No se pudo acceder a la biblioteca de fotos. Revisa tu conexión e inténtalo de nuevo.",
    real_photos_retry: "Reintentar",
    real_photos_attribution:
      "Las fotografías provienen de Wikimedia Commons y mantienen sus propias licencias.",
    real_landmarks_label: "Fotografías reales de monumentos",
    photo_credit: "Foto de {{author}}",
    photo_credit_unknown: "Foto de Wikimedia Commons",
  },
  ja: {
    city_gallery_desc: "{{city}}の現在の天気に対応した、本格的な水彩画と風景の壁紙です。",
    city_gallery_desc_real: "{{city}}周辺の名所の実写写真（Wikimedia Commons）。",
    landmark_style_label: "名所のアートスタイル",
    landmark_style_watercolor: "水彩画",
    landmark_style_real: "実写写真",
    real_photos_loading: "この街の実写写真を検索中…",
    real_photos_empty: "{{city}}の実写写真が見つかりませんでした。水彩画表示をお試しください。",
    real_photos_failed: "写真ライブラリに接続できませんでした。接続を確認して再試行してください。",
    real_photos_retry: "再試行",
    real_photos_attribution: "写真はWikimedia Commonsのもので、各自のライセンスに従います。",
    real_landmarks_label: "名所の実写写真",
    photo_credit: "撮影: {{author}}",
    photo_credit_unknown: "Wikimedia Commonsの写真",
  },
  zh: {
    city_gallery_desc: "与{{city}}当前天气相符的水彩画与风景壁纸。",
    city_gallery_desc_real: "来自 Wikimedia Commons 的{{city}}周边名胜实景照片。",
    landmark_style_label: "名胜图片风格",
    landmark_style_watercolor: "水彩",
    landmark_style_real: "实景照片",
    real_photos_loading: "正在查找这座城市的实景照片…",
    real_photos_empty: "未找到{{city}}的实景照片。可切换到水彩视图。",
    real_photos_failed: "无法连接图片库。请检查网络后重试。",
    real_photos_retry: "重试",
    real_photos_attribution: "照片来自 Wikimedia Commons，并遵循各自的授权条款。",
    real_landmarks_label: "名胜实景照片",
    photo_credit: "摄影：{{author}}",
    photo_credit_unknown: "照片来自 Wikimedia Commons",
  },
  hi: {
    city_gallery_desc: "{{city}} में वर्तमान मौसम से मेल खाती प्रामाणिक जलरंग पेंटिंग और परिदृश्य।",
    city_gallery_desc_real:
      "{{city}} के आसपास के स्थापनों की वास्तविक फ़ोटो, Wikimedia Commons से।",
    landmark_style_label: "स्थान कला शैली",
    landmark_style_watercolor: "जलरंग",
    landmark_style_real: "वास्तविक फ़ोटो",
    real_photos_loading: "इस शहर की वास्तविक फ़ोटो खोजी जा रही है…",
    real_photos_empty: "{{city}} के लिए कोई वास्तविक फ़ोटो नहीं मिली। जलरंग वाला विकल्प आज़माएँ।",
    real_photos_failed: "फ़ोटो लाइब्रेरी से संपर्क नहीं हो सका। कनेक्शन जाँचें और फिर कोशिश करें।",
    real_photos_retry: "फिर कोशिश करें",
    real_photos_attribution: "फ़ोटो Wikimedia Commons से हैं और अपने-अपने लाइसेंस के अधीन हैं।",
    real_landmarks_label: "वास्तविक स्थापन फ़ोटो",
    photo_credit: "फ़ोटो: {{author}}",
    photo_credit_unknown: "Wikimedia Commons की फ़ोटो",
  },
  fr: {
    city_gallery_desc:
      "Aquarelles authentiques et décors assortis aux conditions atmosphériques actuelles de {{city}}.",
    city_gallery_desc_real:
      "Photographies réelles des monuments autour de {{city}}, issues de Wikimedia Commons.",
    landmark_style_label: "Style d'illustration des monuments",
    landmark_style_watercolor: "Aquarelle",
    landmark_style_real: "Photos réelles",
    real_photos_loading: "Recherche de photos réelles de cette ville…",
    real_photos_empty:
      "Aucune photographie réelle trouvée pour {{city}}. Essayez la vue aquarelle.",
    real_photos_failed:
      "Impossible de joindre la photothèque. Vérifiez votre connexion et réessayez.",
    real_photos_retry: "Réessayer",
    real_photos_attribution:
      "Les photographies proviennent de Wikimedia Commons et restent sous leur propre licence.",
    real_landmarks_label: "Photographies réelles des monuments",
    photo_credit: "Photo par {{author}}",
    photo_credit_unknown: "Photo depuis Wikimedia Commons",
  },
  de: {
    city_gallery_desc:
      "Authentische Aquarelle und Kulissen passend zum aktuellen Wetter in {{city}}.",
    city_gallery_desc_real:
      "Echte Fotos der Sehenswürdigkeiten rund um {{city}} von Wikimedia Commons.",
    landmark_style_label: "Kunststil der Sehenswürdigkeiten",
    landmark_style_watercolor: "Aquarell",
    landmark_style_real: "Echte Fotos",
    real_photos_loading: "Echte Fotos dieser Stadt werden gesucht…",
    real_photos_empty: "Keine echten Fotos für {{city}} gefunden. Versuche die Aquarell-Ansicht.",
    real_photos_failed:
      "Die Fotobibliothek konnte nicht erreicht werden. Überprüfe deine Verbindung und versuche es erneut.",
    real_photos_retry: "Erneut versuchen",
    real_photos_attribution:
      "Fotos stammen von Wikimedia Commons und stehen unter ihrer eigenen Lizenz.",
    real_landmarks_label: "Echte Sehenswürdigkeitsfotos",
    photo_credit: "Foto von {{author}}",
    photo_credit_unknown: "Foto von Wikimedia Commons",
  },
  pt: {
    city_gallery_desc:
      "Aquarelas autênticas e cenários que combinam com as condições atmosféricas atuais em {{city}}.",
    city_gallery_desc_real:
      "Fotografias reais dos pontos turísticos ao redor de {{city}}, do Wikimedia Commons.",
    landmark_style_label: "Estilo de arte dos pontos turísticos",
    landmark_style_watercolor: "Aquarela",
    landmark_style_real: "Fotos reais",
    real_photos_loading: "Procurando fotos reais desta cidade…",
    real_photos_empty:
      "Nenhuma fotografia real encontrada para {{city}}. Experimente a visão de aquarela.",
    real_photos_failed:
      "Não foi possível acessar a biblioteca de fotos. Verifique sua conexão e tente novamente.",
    real_photos_retry: "Tentar novamente",
    real_photos_attribution:
      "As fotografias vêm do Wikimedia Commons e mantêm suas próprias licenças.",
    real_landmarks_label: "Fotografias reais de pontos turísticos",
    photo_credit: "Foto por {{author}}",
    photo_credit_unknown: "Foto do Wikimedia Commons",
  },
  ru: {
    city_gallery_desc:
      "Подлинные акварели и фоны, соответствующие текущим погодным условиям в {{city}}.",
    city_gallery_desc_real:
      "Реальные фотографии достопримечательностей вокруг {{city}} из Wikimedia Commons.",
    landmark_style_label: "Стиль иллюстраций достопримечательностей",
    landmark_style_watercolor: "Акварель",
    landmark_style_real: "Реальные фото",
    real_photos_loading: "Ищем реальные фотографии этого города…",
    real_photos_empty: "Реальные фотографии для {{city}} не найдены. Попробуйте акварельный вид.",
    real_photos_failed:
      "Не удалось связаться с фототекой. Проверьте подключение и повторите попытку.",
    real_photos_retry: "Повторить",
    real_photos_attribution:
      "Фотографии предоставлены Wikimedia Commons и распространяются под собственными лицензиями.",
    real_landmarks_label: "Реальные фотографии достопримечательностей",
    photo_credit: "Фото: {{author}}",
    photo_credit_unknown: "Фото из Wikimedia Commons",
  },
  ar: {
    city_gallery_desc: "لوحات مائية أصيلة وخلفيات مطابقة للأحوال الجوية الحالية في {{city}}.",
    city_gallery_desc_real: "صور فوتوغرافية حقيقية للمعالم حول {{city}} من ويكيميديا كومنز.",
    landmark_style_label: "أسلوب فن المعالم",
    landmark_style_watercolor: "ألوان مائية",
    landmark_style_real: "صور حقيقية",
    real_photos_loading: "جارٍ البحث عن صور حقيقية لهذه المدينة…",
    real_photos_empty: "لم يتم العثور على صور حقيقية لـ{{city}}. جرّب عرض الألوان المائية.",
    real_photos_failed: "تعذّر الوصول إلى مكتبة الصور. تحقق من الاتصال وحاول مجددًا.",
    real_photos_retry: "إعادة المحاولة",
    real_photos_attribution: "الصور من ويكيميديا كومنز وتخضع لتراخيصها الخاصة.",
    real_landmarks_label: "صور حقيقية للمعالم",
    photo_credit: "تصوير: {{author}}",
    photo_credit_unknown: "صورة من ويكيميديا كومنز",
  },
  ko: {
    city_gallery_desc: "{{city}}의 현재 날씨와 어울리는 수채화 및 풍경 배경입니다.",
    city_gallery_desc_real: "Wikimedia Commons에서 가져온 {{city}} 주변 명소의 실제 사진.",
    landmark_style_label: "명소 아트 스타일",
    landmark_style_watercolor: "수채화",
    landmark_style_real: "실제 사진",
    real_photos_loading: "이 도시의 실제 사진을 찾는 중…",
    real_photos_empty: "{{city}}에 대한 실제 사진을 찾지 못했습니다. 수채화 보기를 사용해 보세요.",
    real_photos_failed:
      "사진 라이브러리에 연결할 수 없습니다. 연결 상태를 확인한 뒤 다시 시도해 주세요.",
    real_photos_retry: "다시 시도",
    real_photos_attribution: "사진은 Wikimedia Commons 출처이며 각 사진 자체 라이선스를 따릅니다.",
    real_landmarks_label: "명소 실제 사진",
    photo_credit: "촬영: {{author}}",
    photo_credit_unknown: "Wikimedia Commons 사진",
  },
  id: {
    city_gallery_desc:
      "Lukisan cat air autentik dan latar yang sesuai dengan kondisi atmosfer saat ini di {{city}}.",
    city_gallery_desc_real: "Foto asli landmark di sekitar {{city}} dari Wikimedia Commons.",
    landmark_style_label: "Gaya seni landmark",
    landmark_style_watercolor: "Cat Air",
    landmark_style_real: "Foto Asli",
    real_photos_loading: "Mencari foto asli kota ini…",
    real_photos_empty: "Tidak ada foto asli yang ditemukan untuk {{city}}. Coba tampilan cat air.",
    real_photos_failed:
      "Tidak dapat menghubungi pustaka foto. Periksa koneksi Anda lalu coba lagi.",
    real_photos_retry: "Coba lagi",
    real_photos_attribution:
      "Foto berasal dari Wikimedia Commons dan tetap tunduk pada lisensinya masing-masing.",
    real_landmarks_label: "Foto asli landmark",
    photo_credit: "Foto oleh {{author}}",
    photo_credit_unknown: "Foto dari Wikimedia Commons",
  },
  vi: {
    city_gallery_desc:
      "Tranh màu nước chân thực và phông nền phù hợp với điều kiện khí quyển hiện tại ở {{city}}.",
    city_gallery_desc_real: "Ảnh chụp thật các địa danh quanh {{city}}, từ Wikimedia Commons.",
    landmark_style_label: "Phong cách nghệ thuật địa danh",
    landmark_style_watercolor: "Màu nước",
    landmark_style_real: "Ảnh thật",
    real_photos_loading: "Đang tìm ảnh chụp thật của thành phố này…",
    real_photos_empty: "Không tìm thấy ảnh chụp thật cho {{city}}. Hãy thử chế độ màu nước.",
    real_photos_failed: "Không kết nối được thư viện ảnh. Hãy kiểm tra kết nối và thử lại.",
    real_photos_retry: "Thử lại",
    real_photos_attribution: "Ảnh lấy từ Wikimedia Commons và giữ nguyên giấy phép của từng ảnh.",
    real_landmarks_label: "Ảnh địa danh thật",
    photo_credit: "Ảnh bởi {{author}}",
    photo_credit_unknown: "Ảnh từ Wikimedia Commons",
  },
};
