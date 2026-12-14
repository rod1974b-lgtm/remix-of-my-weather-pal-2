// src/lib/i18nExtraPart6.ts
//
export const extraResourcesPart6: Record<string, Record<string, string>> = {
  en: {
    pay_modal_acknowledge: "I confirm the payment went through on {{provider}}.",
    pay_modal_ack_required:
      "Please tick the box confirming you completed the payment before unlocking.",
    pay_modal_receipt_saved: "Recorded on this device: {{tier}} on {{date}}.",
    pay_modal_receipt_note:
      "Your confirmation is stored on this device with a timestamp so support can check it against your payment history.",
    select_tier: "Select tier",
    payment_modal_opened: "Payment modal opened. Select a tier and payment method.",
    promo_code_hint: "Enter your promo code in format PAL-XXXX-XXXX",
    pay_tier_mismatch_error:
      "Payment tier does not match the requested package. Please contact support.",
    redeem_title: "Redeem Promo Code",
    redeem_desc:
      "Enter your WPL voucher code to activate Lifetime Party Pack or Temporary Pro access.",
    redeem_code: "Redeem Code",
    redeem_verifying: "Verifying...",
    redeem_preview_lifetime: "🌟 Lifetime Party Pack — Redeem by {{date}}",
    redeem_preview_giveaway: "⏳ Giveaway ({{plan}}) — Ends on {{date}}",
    redeem_preview_campaign: "Campaign: {{campaign}} • Ready to claim",
    uv_advice_low:
      "Minimal sun hazard. Safe to stay outside without sunscreen unless near reflective water or snow.",
    uv_advice_moderate:
      "Moderate risk of harm. Wear a hat, sunglasses, and apply SPF 30+ sunscreen if outdoors for extended periods.",
    uv_advice_high:
      "High risk of skin damage. Seek shade during midday hours (10 AM - 4 PM), wear protective clothing, reapply sunscreen every 2 hours.",
    uv_advice_very_high:
      "Very high risk. Unprotected skin can burn in 10-15 minutes. Minimize midday sun exposure completely.",
    uv_advice_extreme:
      "Extreme hazard. Take all precautions: stay indoors where possible, wear wide-brim hats, UV400 eyewear, and maximum protection.",
    aqi_desc_good:
      "Air quality is considered satisfactory, and air pollution poses little or no risk.",
    aqi_desc_moderate:
      "Acceptable quality. A very small number of unusually sensitive individuals may experience minor symptoms.",
    aqi_desc_sensitive:
      "Children, elderly, and people with respiratory or heart disease should reduce prolonged outdoor exertion.",
    aqi_desc_unhealthy:
      "Everyone may begin to experience health effects. Sensitive groups may experience more serious effects. Wear N95 masks.",
    aqi_desc_very_unhealthy:
      "Health alert: everyone may experience more serious health effects. Avoid outdoor physical activities.",
    aqi_desc_hazardous:
      "Health warnings of emergency conditions. The entire population is likely to be affected. Keep windows closed with HEPA purifiers.",
    wind_band_calm: "Calm / Light Air",
    wind_band_light_breeze: "Light to Gentle Breeze",
    wind_band_moderate: "Moderate to Fresh Breeze",
    wind_band_strong: "Strong Breeze to Near Gale",
    wind_band_gale: "Gale to Severe Gale",
    wind_band_storm: "Storm to Hurricane Force",
    wind_desc_calm:
      "Smoke rises vertically. Leaves are motionless. Water surface is mirror-smooth.",
    wind_desc_light_breeze: "Wind felt on face. Leaves rustle gently. Ordinary wind vanes move.",
    wind_desc_moderate:
      "Small trees sway. Dust and loose paper are lifted. Wavelets form on inland waters.",
    wind_desc_strong: "Large branches move. Whistling in wires. Umbrellas are hard to use.",
    wind_desc_gale: "Twigs break off trees. Walking is impeded. Slight structural damage occurs.",
    wind_desc_storm:
      "Trees are uprooted. Considerable structural damage. Widespread power outages and destruction.",
    pressure_low_label: "Low Pressure (< 1008 hPa)",
    pressure_mean_label: "Standard Mean (1013.25 hPa)",
    pressure_high_label: "High Pressure (> 1020 hPa)",
    pressure_low_desc:
      "Rising air cools and condenses moisture into thick clouds, precipitation, gusty winds, and stormy frontal systems.",
    pressure_mean_desc:
      "Standard atmospheric sea-level datum. Stable transitions with balanced airflow and moderate seasonal conditions.",
    pressure_high_desc:
      "Descending air creates atmospheric compression, preventing cloud formation and maintaining dry, sunny, and tranquil weather.",
    humidity_relative_label: "Relative Humidity (%)",
    humidity_dew_point_label: "Dew Point Temperature",
    humidity_relative_desc:
      "Percentage of moisture the air holds relative to its maximum capacity at that specific temperature. 35%–55% is ideal for indoor health and respiratory comfort.",
    humidity_dew_point_desc:
      "The true measure of atmospheric mugginess. A dew point below 15°C feels dry and crisp; 16°C–20°C feels comfortable; above 21°C feels oppressive and tropical.",
    wallpaper_gallery_title: "Wallpaper gallery",
    wallpaper_close: "Close gallery",
    wallpaper_prev: "Previous wallpaper",
    wallpaper_next: "Next wallpaper",
    wallpaper_share: "Share",
    wallpaper_set_bg: "Set BG",
    wallpaper_saving: "Saving…",
    wallpaper_save_ios: "Save to Photos / Files",
    wallpaper_save_downloads: "Save to Downloads",
    wallpaper_position: "{{current}} of {{total}}",
    wallpaper_tap_save_hint: "Tap Save — works on iPhone + Android",
    wallpaper_hint_ios:
      "iPhone: Tap Save → Share sheet → Save Image or Save to Files. Safari cannot download directly.",
    wallpaper_hint_android:
      "Android / Desktop: Saves straight to Downloads. If a new tab opens, long-press → Download image.",
    wallpaper_save_failed_long: "Could not save. Long-press the image → Save Image.",
    wallpaper_controls_aria: "Wallpaper controls",
    ai_painter_desc:
      "Paint custom luminous watercolor wallpapers tailored to {{city}} and current weather conditions.",
    scene_prompt_placeholder:
      "e.g. Floating wooden longtail boats in misty dawn light, limestone cliffs in background...",
    gallery_modal_opened:
      "Art gallery opened. Browse city landmarks, wallpaper slots, or create new artwork.",
    watch_ad_unlock_aria: "Watch ad to unlock Slot {{slot}} for 24 hours",
    slot_alt: "{{title}} — Slot {{slot}}",
    save_no_image: "No image to save.",
    save_opened_ios: "Opened in new tab. Long-press the image → Save to Photos.",
    save_opened_android: "Opened in new tab. Long-press the image → Download image / Save.",
    save_saved_all: "Saved! Check Photos / Gallery / Downloads.",
    save_share_sheet_ios: "Share sheet opened. Tap Save Image or Save to Files.",
    save_share_sheet_android: "Share sheet opened. Tap Save to Downloads / Save to Files.",
    save_opened_iframe_ios:
      "Opened in new tab (preview blocks download). Long-press → Save to Photos.",
    save_opened_iframe_android:
      "Opened in new tab (preview blocks download). Long-press → Download image.",
    save_saved_downloads: "Saved to Downloads! Check your Downloads folder.",
    low: "Low",
    sky_condition: "Condition",
    guide_action_uv: "Open the guide: UV Index scale and protection",
    guide_action_aqi: "Open the guide: air quality and PM2.5",
    guide_action_icons: "Open the guide: weather icons and WMO codes",
    guide_action_wind: "Open the guide: wind speed and the Beaufort scale",
    guide_action_pressure: "Open the guide: barometric pressure and weather trends",
    guide_action_humidity: "Open the guide: humidity and dew point",
    loading: "Loading...",
    current_conditions_aria: "Current conditions for {{city}}",
    outfit_style_tabs_label: "Outfit context",
    mascot_badge_tip: "{{name}} ({{species}}) — Tap for tip",
    clear_cache_note: "Frees cached wallpapers and maps while preserving your preferences.",
  },
  th: {
    pay_modal_acknowledge: "ฉันยืนยันว่าการชำระเงินสำเร็จแล้วบน {{provider}}",
    pay_modal_ack_required: "โปรดกาช่องยืนยันว่าคุณชำระเงินครบแล้วก่อนปลดล็อก",
    pay_modal_receipt_saved: "บันทึกไว้ในเครื่องนี้: {{tier}} เมื่อ {{date}}",
    pay_modal_receipt_note:
      "การยืนยันของคุณถูกเก็บไว้ในเครื่องนี้พร้อมเวลาบันทึก เพื่อให้ฝ่ายสนับสนุนตรวจสอบกับประวัติการชำระเงินของคุณได้",
    select_tier: "เลือกแพ็กเกจ",
    payment_modal_opened: "เปิดหน้าต่างการชำระเงิน เลือกแพ็กเกจและวิธีชำระ",
    promo_code_hint: "ใส่โค้ดสิทธิ์ของคุณตามรูปแบบ PAL-XXXX-XXXX",
    pay_tier_mismatch_error: "แพ็กเกจที่ชำระไม่ตรงกับที่ขอไว้ กรุณาติดต่อฝ่ายสนับสนุน",
    redeem_title: "แลกโค้ดสิทธิ์",
    redeem_desc: "ใส่โค้ดบัตรกำนัล WPL เพื่อเปิดใช้ Party Pack ตลอดอายุหรือสิทธิ์ Pro ชั่วคราว",
    redeem_code: "แลกโค้ด",
    redeem_verifying: "กำลังตรวจสอบ...",
    redeem_preview_lifetime: "🌟 Party Pack ตลอดอายุ — แลกภายใน {{date}}",
    redeem_preview_giveaway: "⏳ ของแจก ({{plan}}) — สิ้นสุด {{date}}",
    redeem_preview_campaign: "แคมเปญ: {{campaign}} • พร้อมแลก",
    uv_advice_low: "อันตรายจากแดดน้อย สามารถอยู่กลางแจ้งได้โดยไม่มีครีมกันแดด ยกเว้นใกล้ผิวน้ำหรือหิมะที่สะท้อนแสง",
    uv_advice_moderate:
      "มีความเสี่ยงปานกลาง สวมหมวก แว่นกันแดด และทาครีมกันแดด SPF 30 ขึ้นไปหากอยู่กลางแจ้งเป็นเวลานาน",
    uv_advice_high:
      "ความเสี่ยงทำลายผิวสูง หลบร่มช่วงเที่ยง (10:00-16:00) สวมเสื้อผ้าป้องกัน และทาครีมกันแดดซ้ำทุก 2 ชั่วโมง",
    uv_advice_very_high:
      "ความเสี่ยงสูงมาก ผิวที่ไม่ป้องกันอาจไหม้ได้ภายใน 10-15 นาที ควรลดการโดนแดดช่วงเที่ยงให้เหลือน้อยที่สุด",
    uv_advice_extreme:
      "อันตรายสูงสุด ป้องกันทุกทาง อยู่ในที่ร่มให้มากที่สุด สวมหมวกปีกกว้าง แว่น UV400 และการป้องกันสูงสุด",
    aqi_desc_good: "คุณภาพอากาศถือว่าน่าพอใจ มลพิษแทบไม่ก่อให้เกิดความเสี่ยง",
    aqi_desc_moderate: "คุณภาพอากาศยอมรับได้ ผู้ที่ไวผิดปกติจำนวนน้อยมากอาจมีอาการเล็กน้อย",
    aqi_desc_sensitive:
      "เด็ก ผู้สูงอายุ และผู้ที่มีโรคระบบทางเดินหายใจหรือโรคหัวใจ ควรลดการออกแรงกลางแจ้งต่อเนื่องนาน",
    aqi_desc_unhealthy: "ทุกคนอาจเริ่มมีอาการทางสุขภาพ กลุ่มเสี่ยงอาจรุนแรงกว่า ควรสวมหน้ากาก N95",
    aqi_desc_very_unhealthy: "เตือนด้านสุขภาพ: ทุกคนอาจมีอาการรุนแรงกว่า ควรหลีกเลี่ยงกิจกรรมกลางแจ้ง",
    aqi_desc_hazardous:
      "ประกาศเตือนระดับฉุกเฉิน ประชาชนทั้งหมดมีแนวโน้มได้รับผลกระทบ ปิดหน้าต่างและใช้เครื่องฟอกอากาศ HEPA",
    wind_band_calm: "ลมสงบ / ลอยเบา",
    wind_band_light_breeze: "ลมอ่อนถึงลมเอื่อย",
    wind_band_moderate: "ลมปานกลางถึงลมแรงขึ้น",
    wind_band_strong: "ลมแรงใกล้พายุ",
    wind_band_gale: "พายุฝนลมแรงถึงรุนแรง",
    wind_band_storm: "พายุหมุนถึงเฮอร์ริเคน",
    wind_desc_calm: "ควันลอยขึ้นตรง ใบไม้นิ่ง ผิวน้ำเรียบดั่งกระจก",
    wind_desc_light_breeze: "รู้สึกถึงลมที่ใบหน้า ใบไม้ไหวเบา เข็มทิศทางลมเริ่มหมุน",
    wind_desc_moderate: "ต้นไม้เล็กแกว่ง ฝุ่นและกระดาษปลิว เกิดระลอกคลื่นบนผิวน้ำในแผ่นดิน",
    wind_desc_strong: "กิ่งใหญ่เคลื่อนไหว มีเสียงหวีดในสายไฟ ใช้ร่มได้ยาก",
    wind_desc_gale: "กิ่งเล็กๆ หักจากต้น เดินได้ลำบากเกิดความเสียหายต่อโครงสร้างเล็กน้อย",
    wind_desc_storm: "ต้นไม้ถูกรื้อถอน เกิดความเสียหายต่อโครงสร้างอย่างมาก ไฟดับและความเสียหายเป็นวงกว้าง",
    pressure_low_label: "ความกดอากาศต่ำ (< 1008 hPa)",
    pressure_mean_label: "ค่ามาตรฐาน (1013.25 hPa)",
    pressure_high_label: "ความกดอากาศสูง (> 1020 hPa)",
    pressure_low_desc: "อากาศยกตัวขึ้นเย็นลงและควบแน่นความชื้นเป็นเมฆหนา ฝนตก ลมกระโชก และระบบแนวหน้าพายุ",
    pressure_mean_desc:
      "ค่ามาตรฐานความกดอากาศที่ระดับทะเล การเปลี่ยนผ่านที่เสถียรพร้อมการไหลเวียนของอากาศที่สมดุลและสภาพตามฤดูกาลปานกลาง",
    pressure_high_desc:
      "อากาศยุบตัวลงทำให้เกิดการอัดตัวในบรรยากาศ ป้องกันการเกิดเมฆ และคงสภาพอากาศแห้ง มีแดด และสงบ",
    humidity_relative_label: "ความชื้นสัมพัทธ์ (%)",
    humidity_dew_point_label: "อุณหภูมิจุดน้ำค้าง",
    humidity_relative_desc:
      "สัดส่วนความชื้นที่อากาศอุ้มเทียบกับค่าสูงสุดที่อุณหภูมินั้น 35%–55% เหมาะที่สุดต่อสุขภาพในร่มและความสบายระบบหายใจ",
    humidity_dew_point_desc:
      "ตัววัดความเหนียวเหนอะหนะของอากาศที่แท้จริง จุดน้ำค้างต่ำกว่า 15°C รู้สึกแห้งสดชื่น 16°C–20°C สบาย เกิน 21°C อึดอัดแบบเขตร้อน",
    wallpaper_gallery_title: "คลังภาพพื้นหลัง",
    wallpaper_close: "ปิดคลังภาพ",
    wallpaper_prev: "ภาพพื้นก่อนหน้า",
    wallpaper_next: "ภาพพื้นถัดไป",
    wallpaper_share: "แชร์",
    wallpaper_set_bg: "ตั้งเป็นภาพพื้น",
    wallpaper_saving: "กำลังบันทึก…",
    wallpaper_save_ios: "บันทึกลง Photos / Files",
    wallpaper_save_downloads: "บันทึกลง Downloads",
    wallpaper_position: "{{current}} จาก {{total}}",
    wallpaper_tap_save_hint: "แตะบันทึก — ใช้ได้ทั้ง iPhone และ Android",
    wallpaper_hint_ios:
      "iPhone: แตะบันทึก → แชร์ → Save Image หรือ Save to Files (Safari ดาวน์โหลดตรงไม่ได้)",
    wallpaper_hint_android:
      "Android / คอมพิวเตอร์: บันทึกเข้า Downloads ทันที หากเปิดแท็บใหม่ กดค้างที่ภาพเพื่อดาวน์โหลด",
    wallpaper_save_failed_long: "บันทึกไม่สำเร็จ กดค้างที่ภาพเพื่อบันทึก",
    wallpaper_controls_aria: "เครื่องมือควบคุมภาพพื้นหลัง",
    ai_painter_desc: "วาดภาพพื้นหลังสีน้ำเรืองแสงเฉพาะตัวตาม {{city}} และสภาพอากาศปัจจุบัน",
    scene_prompt_placeholder: "เช่น เรือหางยาวไม้ลอยในแสงรุ่งเรืองริ้วหินปูนเป็นฉากหลัง...",
    gallery_modal_opened: "เปิดคลังศิลปะ สำรวจแลนด์มาร์กเมือง ช่องภาพพื้น หรือสร้างผลงานใหม่",
    watch_ad_unlock_aria: "ดูโฆษณาเพื่อปลดล็อกช่อง {{slot}} เป็นเวลา 24 ชั่วโมง",
    slot_alt: "{{title}} — ช่อง {{slot}}",
    save_no_image: "ไม่มีภาพสำหรับบันทึก",
    save_opened_ios: "เปิดในแท็บใหม่ กดค้างที่ภาพ → บันทึกลง Photos",
    save_opened_android: "เปิดในแท็บใหม่ กดค้างที่ภาพ → ดาวน์โหลดภาพ / บันทึก",
    save_saved_all: "บันทึกแล้ว ตรวจดู Photos / Gallery / Downloads",
    save_share_sheet_ios: "เปิดแผ่นแชร์แล้ว แตะ Save Image หรือ Save to Files",
    save_share_sheet_android: "เปิดแผ่นแชร์แล้ว แตะบันทึกลง Downloads / Files",
    save_opened_iframe_ios: "เปิดในแท็บใหม่ (ตัวอย่างบล็อกการดาวน์โหลด) กดค้าง → บันทึกลง Photos",
    save_opened_iframe_android: "เปิดในแท็บใหม่ (ตัวอย่างบล็อกการดาวน์โหลด) กดค้าง → ดาวน์โหลดภาพ",
    save_saved_downloads: "บันทึกลง Downloads แล้ว ตรวจโฟลเดอร์ Downloads",
    low: "ต่ำ",
    sky_condition: "สภาพอากาศ",
    guide_action_uv: "เปิดคู่มือ: ดัชนียูวีและการป้องกัน",
    guide_action_aqi: "เปิดคู่มือ: คุณภาพอากาศและ PM2.5",
    guide_action_icons: "เปิดคู่มือ: ไอคอนสภาพอากาศและรหัส WMO",
    guide_action_wind: "เปิดคู่มือ: ความเร็วลมและมาตราโบริฟอร์ต",
    guide_action_pressure: "เปิดคู่มือ: ความกดอากาศและแนวโน้มอากาศ",
    guide_action_humidity: "เปิดคู่มือ: ความชื้นและจุดน้ำค้าง",
    loading: "กำลังโหลด...",
    current_conditions_aria: "สภาพอากาศปัจจุบันของ {{city}}",
    outfit_style_tabs_label: "บริบทการแต่งตัว",
    mascot_badge_tip: "{{name}} ({{species}}) — แตะเพื่อรับคำแนะนำ",
    clear_cache_note: "ปล่อยแคชภาพพื้นหลังและแผนที่โดยยังคงค่าที่คุณตั้งไว้",
  },
  es: {
    pay_modal_acknowledge: "Confirmo que el pago se realizó en {{provider}}.",
    pay_modal_ack_required:
      "Marca la casilla confirmando que completaste el pago antes de desbloquear.",
    pay_modal_receipt_saved: "Registrado en este dispositivo: {{tier}} el {{date}}.",
    pay_modal_receipt_note:
      "Tu confirmación se guarda en este dispositivo con fecha y hora para que soporte pueda contrastarla con tu historial de pagos.",
    select_tier: "Seleccionar nivel",
    payment_modal_opened: "Se abrió el modal de pago. Selecciona un nivel y un método.",
    promo_code_hint: "Introduce tu código promocional con el formato PAL-XXXX-XXXX",
    pay_tier_mismatch_error:
      "El nivel pagado no coincide con el paquete solicitado. Contacta con soporte.",
    redeem_title: "Canjear código promocional",
    redeem_desc:
      "Introduce tu código de vale WPL para activar el Party Pack de por vida o el acceso Pro temporal.",
    redeem_code: "Canjear código",
    redeem_verifying: "Verificando...",
    redeem_preview_lifetime: "🌟 Party Pack de por vida — Canjea antes del {{date}}",
    redeem_preview_giveaway: "⏳ Sorteo ({{plan}}) — Termina el {{date}}",
    redeem_preview_campaign: "Campaña: {{campaign}} • Listo para canjear",
    uv_advice_low:
      "Riesgo solar mínimo. Puedes estar fuera sin protector solar salvo cerca de agua o nieve reflectantes.",
    uv_advice_moderate:
      "Riesgo moderado. Usa sombrero, gafas de sol y protector solar SPF 30+ si estás fuera mucho tiempo.",
    uv_advice_high:
      "Riesgo alto de daño cutáneo. Busca sombra entre las 10:00 y las 16:00, usa ropa protectora y reaplica el solar cada 2 horas.",
    uv_advice_very_high:
      "Riesgo muy alto. La piel sin protección puede quemarse en 10-15 minutos. Evite por completo el sol del mediodía.",
    uv_advice_extreme:
      "Peligro extremo. Toma todas las precauciones: quédate dentro, usa sombrero de ala ancha, gafas UV400 y protección máxima.",
    aqi_desc_good:
      "La calidad del aire es satisfactoria y la contaminación supone poco o ningún riesgo.",
    aqi_desc_moderate:
      "Calidad aceptable. Un número muy pequeño de personas muy sensibles puede tener síntomas leves.",
    aqi_desc_sensitive:
      "Niños, mayores y personas con enfermedades respiratorias o cardiacas deben reducir el esfuerzo prolongado al aire libre.",
    aqi_desc_unhealthy:
      "Toda la población puede empezar a notar efectos en la salud. Los grupos sensibles pueden sufrir efectos más graves. Use mascarilla N95.",
    aqi_desc_very_unhealthy:
      "Alerta sanitaria: todos pueden sufrir efectos más graves. Evite las actividades físicas al aire libre.",
    aqi_desc_hazardous:
      "Advertencias de emergencia sanitaria. Es probable que afecte a toda la población. Mantenga ventanas cerradas con purificadores HEPA.",
    wind_band_calm: "Calma / Aire ligero",
    wind_band_light_breeze: "Brisa ligera a suave",
    wind_band_moderate: "Brisa moderada a fresca",
    wind_band_strong: "Brisa fuerte casi temporal",
    wind_band_gale: "Temporal a temporal fuerte",
    wind_band_storm: "Tormenta a fuerza de huracán",
    wind_desc_calm:
      "El humo sube vertical. Las hojas están inmóviles. El agua queda como un espejo.",
    wind_desc_light_breeze:
      "Se nota el viento en la cara. Las hojas susurran. Las veletas comunes giran.",
    wind_desc_moderate:
      "Los árboles pequeños se mecen. Se levanta polvo y papel suelto. Aparecen rizos en aguas interiores.",
    wind_desc_strong:
      "Las ramas grandes se mueven. Silban los cables. Los paraguas resultan difíciles.",
    wind_desc_gale: "Se desprenden ramillas. Caminar se dificulta. Hay daños estructurales leves.",
    wind_desc_storm:
      "Los árboles son arrancados. Daños estructurales considerables. Cortes de luz y destrucción generalizados.",
    pressure_low_label: "Baja presión (< 1008 hPa)",
    pressure_mean_label: "Media estándar (1013.25 hPa)",
    pressure_high_label: "Alta presión (> 1020 hPa)",
    pressure_low_desc:
      "El aire ascendente se enfría y condensa humedad en nubes densas, precipitación, viento racheado y frentes tormentosas.",
    pressure_mean_desc:
      "Valor estándar a nivel del mar. Transiciones estables con flujo equilibrado y condiciones estacionales moderadas.",
    pressure_high_desc:
      "El aire descendente comprime la atmósfera, impide la formación de nubes y mantiene tiempo seco, soleado y tranquilo.",
    humidity_relative_label: "Humedad relativa (%)",
    humidity_dew_point_label: "Punto de rocío",
    humidity_relative_desc:
      "Porcentaje de humedad que el aire retiene respecto a su capacidad máxima a esa temperatura. 35%–55% es ideal para la salud interior y el confort respiratorio.",
    humidity_dew_point_desc:
      "La medida real de la bochorno. Un punto de rocío bajo 15 °C se siente seco y fresco; 16–20 °C cómodo; por encima de 21 °C opresivo y tropical.",
    wallpaper_gallery_title: "Galería de fondos",
    wallpaper_close: "Cerrar galería",
    wallpaper_prev: "Fondo anterior",
    wallpaper_next: "Fondo siguiente",
    wallpaper_share: "Compartir",
    wallpaper_set_bg: "Usar de fondo",
    wallpaper_saving: "Guardando…",
    wallpaper_save_ios: "Guardar en Fotos / Archivos",
    wallpaper_save_downloads: "Guardar en Descargas",
    wallpaper_position: "{{current}} de {{total}}",
    wallpaper_tap_save_hint: "Toca Guardar — funciona en iPhone y Android",
    wallpaper_hint_ios:
      "iPhone: toca Guardar → hoja compartida → Guardar imagen o Guardar en Archivos. Safari no descarga directamente.",
    wallpaper_hint_android:
      "Android / escritorio: se guarda directamente en Descargas. Si se abre una pestaña, mantén pulsado → Descargar imagen.",
    wallpaper_save_failed_long: "No se pudo guardar. Mantén pulsada la imagen → Guardar imagen.",
    wallpaper_controls_aria: "Controles del fondo",
    ai_painter_desc:
      "Pinta fondos de acuarela luminosos personalizados para {{city}} y las condiciones actuales.",
    scene_prompt_placeholder:
      "p. ej. Longtails de madera flotando en la bruma del amanecer, acantilados calizos de fondo...",
    gallery_modal_opened:
      "Galería de arte abierta. Explora monumentos de la ciudad, fondos o crea nuevas obras.",
    watch_ad_unlock_aria: "Ver un anuncio para desbloquear el espacio {{slot}} durante 24 horas",
    slot_alt: "{{title}} — Espacio {{slot}}",
    save_no_image: "No hay imagen para guardar.",
    save_opened_ios: "Se abrió en una pestaña. Mantén pulsada la imagen → Guardar en Fotos.",
    save_opened_android:
      "Se abrió en una pestaña. Mantén pulsada la imagen → Descargar imagen / Guardar.",
    save_saved_all: "¡Guardado! Revisa Fotos / Galería / Descargas.",
    save_share_sheet_ios: "Se abrió la hoja compartida. Toca Guardar imagen o Guardar en Archivos.",
    save_share_sheet_android:
      "Se abrió la hoja compartida. Toca Guardar en Descargas / Guardar en Archivos.",
    save_opened_iframe_ios:
      "Se abrió en una pestaña (la vista previa bloquea la descarga). Mantén pulsado → Guardar en Fotos.",
    save_opened_iframe_android:
      "Se abrió en una pestaña (la vista previa bloquea la descarga). Mantén pulsado → Descargar imagen.",
    save_saved_downloads: "¡Guardado en Descargas! Revisa tu carpeta Descargas.",
    low: "Bajo",
    sky_condition: "Condición",
    guide_action_uv: "Abrir la guía: índice UV y protección",
    guide_action_aqi: "Abrir la guía: calidad del aire y PM2.5",
    guide_action_icons: "Abrir la guía: iconos meteorológicos y códigos WMO",
    guide_action_wind: "Abrir la guía: velocidad del viento y escala Beaufort",
    guide_action_pressure: "Abrir la guía: presión barométrica y tendencias",
    guide_action_humidity: "Abrir la guía: humedad y punto de rocío",
    loading: "Cargando...",
    current_conditions_aria: "Condiciones actuales de {{city}}",
    outfit_style_tabs_label: "Contexto de ropa",
    mascot_badge_tip: "{{name}} ({{species}}) — Toca para un consejo",
    clear_cache_note: "Libera los fondos y mapas en caché manteniendo tus preferencias.",
  },
  ja: {
    pay_modal_acknowledge: "{{provider}} で支払いが完了したことを確認します。",
    pay_modal_ack_required:
      "アンロックする前に、支払いを完了したことを確認するチェックボックスにチェックを入れてください。",
    pay_modal_receipt_saved: "この端末に記録しました: {{tier}} を {{date}}。",
    pay_modal_receipt_note:
      "あなたの確認は日時付きでこの端末に保存されます。サポートが支払履歴と照合できます。",
    select_tier: "パッケージを選択",
    payment_modal_opened: "決済ダイアログを開きました。パッケージと支払い方法を選択してください。",
    promo_code_hint: "プロモコードは PAL-XXXX-XXXX の形式で入力してください",
    pay_tier_mismatch_error:
      "支払われたパッケージが選択したものと一致しません。サポートにご連絡ください。",
    redeem_title: "プロモコードを引き換える",
    redeem_desc:
      "WPLバウチャーコードを入力すると、恒久的なParty Packまたは一時的なProを利用できます。",
    redeem_code: "引き換える",
    redeem_verifying: "検証中...",
    redeem_preview_lifetime: "🌟 恒久Party Pack — {{date}}までに引き換え",
    redeem_preview_giveaway: "⏳ プレゼント ({{plan}}) — {{date}} 終了",
    redeem_preview_campaign: "キャンペーン: {{campaign}} • 引き換え可能",
    uv_advice_low:
      "紫外線の危険は最小。反射の強い水面や雪地にいなければ日焼け止めなしで外出できます。",
    uv_advice_moderate:
      "中程度のリスク。長時間屋外にいるなら帽子・サングラス・SPF30以上の日焼け止めを使ってください。",
    uv_advice_high:
      "皮膚損傷のリスクが高い。10時から16時は日陰を選び、防護服を着て、日焼け止めは2時間ごとに塗り直してください。",
    uv_advice_very_high:
      "非常に高いリスク。無防護の皮膚は10〜15分で火傷します。正午の紫外線は完全に避けてください。",
    uv_advice_extreme:
      "極度の危険。可能な限り室内に留まり、つばの広い帽子・UV400の眼鏡・最大の防護を。",
    aqi_desc_good: "大気質は良好とされ、大気汚染によるリスクはほとんどありません。",
    aqi_desc_moderate: "許容範囲の質です。特に敏感な極少数の人に軽い症状が出ることがあります。",
    aqi_desc_sensitive:
      "子ども・高齢者・呼吸器や心臓の病気のある人は、屋外での長時間の激しい活動を減らしてください。",
    aqi_desc_unhealthy:
      "すべての人が健康への影響を感じ始める可能性があります。敏感な群はより深刻な影響を受けます。N95マスクを着用してください。",
    aqi_desc_very_unhealthy:
      "健康警報：すべての人がより深刻な影響を受ける可能性があります。屋外の活動を避けてください。",
    aqi_desc_hazardous:
      "緊急事態の健康警告。人口全体が影響を受ける可能性があります。窓を閉め、HEPA空気清浄機を使ってください。",
    wind_band_calm: "無風 / 微風",
    wind_band_light_breeze: "軽風〜ソフトブリーズ",
    wind_band_moderate: "和風〜やや強い風",
    wind_band_strong: "強風〜接近時化",
    wind_band_gale: "時化〜激しい時化",
    wind_band_storm: "嵐〜ハリケーン級",
    wind_desc_calm: "煙は垂直に上がり、葉は動かず、水面は鏡のよう滑らかです。",
    wind_desc_light_breeze: "風に顔を気づき、葉はかすかに揺れ、風見は動き始めます。",
    wind_desc_moderate: "小さな木が揺れ、埃や紙が舞い、内水面にはさざ波立ちます。",
    wind_desc_strong: "大きな枝が動かし、電線が笛のように鳴り、傘を使うのが困難になります。",
    wind_desc_gale: "小枝が折り、歩行妨げられ、軽い構造物の損傷が生じます。",
    wind_desc_storm: "木々が根こそぎ倒れ、大きな構造物被害、広範囲の停電と破壊。",
    pressure_low_label: "低気圧 (< 1008 hPa)",
    pressure_mean_label: "標準平均 (1013.25 hPa)",
    pressure_high_label: "高気圧 (> 1020 hPa)",
    pressure_low_desc:
      "上昇した気体が冷えて水分を凝縮し、厚い雲・降水・突風・前線による荒天をもたらします。",
    pressure_mean_desc: "海面の標準気圧値。気流が均衡した安定した移行と中庸な季節条件。",
    pressure_high_desc:
      "下降気体が和大気を圧縮し、雲の発生を抑えて乾いた晴天の穏やかな天候保ちます。",
    humidity_relative_label: "相対湿度 (%)",
    humidity_dew_point_label: "露点温度",
    humidity_relative_desc:
      "その気温で空気が持てる最大量に対する水分の割合。屋内の健康と呼吸の快適さには35%〜55%が理想です。",
    humidity_dew_point_desc:
      "蒸し暑さの実質的な指標。露点が15°C未満なら乾いて爽やか、16〜20°Cは快適、21°C超では重く熱帯的です。",
    wallpaper_gallery_title: "壁紙ギャラリー",
    wallpaper_close: "ギャラリーを閉じる",
    wallpaper_prev: "前の壁紙",
    wallpaper_next: "次の壁紙",
    wallpaper_share: "共有",
    wallpaper_set_bg: "背景に設定",
    wallpaper_saving: "保存中…",
    wallpaper_save_ios: "写真 / ファイルに保存",
    wallpaper_save_downloads: "ダウンロードに保存",
    wallpaper_position: "{{total}} 枚中 {{current}} 枚目",
    wallpaper_tap_save_hint: "保存をタップ — iPhone と Android で動作",
    wallpaper_hint_ios:
      "iPhone: 保存をタップ → 共有シート → 画像を保存 または ファイルに保存。Safariは直接ダウンロードできません。",
    wallpaper_hint_android:
      "Android / PC: ダウンロードに直接保存されます。新しいタブが開いたら長押し → 画像をダウンロード。",
    wallpaper_save_failed_long: "保存できませんでした。画像を長押し → 画像を保存。",
    wallpaper_controls_aria: "壁紙の操作",
    ai_painter_desc: "{{city}} と現在の天気に合わせた、独自の発光水彩壁紙を描けます。",
    scene_prompt_placeholder: "例：朝もやに浮かぶ木製のロングテールボート、背景には石灰岩の崖…",
    gallery_modal_opened:
      "アートギャラリーを開きました。都市のランドマーク、壁紙スロットを見るか、新しい作品を作れます。",
    watch_ad_unlock_aria: "広告を見てスロット{{slot}}を24時間解放",
    slot_alt: "{{title}} — スロット{{slot}}",
    save_no_image: "保存できる画像がありません。",
    save_opened_ios: "新しいタブで開きました。画像を長押し → 写真に保存。",
    save_opened_android: "新しいタブで開きました。画像を長押し → 画像をダウンロード / 保存。",
    save_saved_all: "保存しました。写真 / ギャラリー / ダウンロードを確認してください。",
    save_share_sheet_ios:
      "共有シートが開きました。「画像を保存」または「ファイルに保存」をタップ。",
    save_share_sheet_android:
      "共有シートが開きました。ダウンロードに保存 / ファイルに保存をタップ。",
    save_opened_iframe_ios:
      "新しいタブで開きました（プレビューがダウンロードを妨げます）。長押し → 写真に保存。",
    save_opened_iframe_android:
      "新しいタブで開きました（プレビューがダウンロードを妨げます）。長押し → 画像をダウンロード。",
    save_saved_downloads: "ダウンロードに保存しました。ダウンロードフォルダを確認してください。",
    low: "低",
    sky_condition: "状態",
    guide_action_uv: "ガイドを開く: UV指数と防護",
    guide_action_aqi: "ガイドを開く: 大気質とPM2.5",
    guide_action_icons: "ガイドを開く: 天気アイコンとWMOコード",
    guide_action_wind: "ガイドを開く: 風速とボーフォート階級",
    guide_action_pressure: "ガイドを開く: 気圧と天気の傾向",
    guide_action_humidity: "ガイドを開く: 湿度と露点",
    loading: "読み込み中...",
    current_conditions_aria: "{{city}}の現在の天気",
    outfit_style_tabs_label: "服装の場面",
    mascot_badge_tip: "{{name}}（{{species}}）— タップでヒント",
    clear_cache_note: "設定はそのまま、キャッシュ済みの壁紙と地図を削除します。",
  },
  zh: {
    pay_modal_acknowledge: "我确认已在 {{provider}} 完成付款。",
    pay_modal_ack_required: "请先勾选确认您已完成付款，然后再解锁。",
    pay_modal_receipt_saved: "已在此设备上记录：{{tier}}，时间 {{date}}。",
    pay_modal_receipt_note: "您的确认连同时间戳一起存储在此设备上，便于客服与您的付款记录核对。",
    select_tier: "选择套餐",
    payment_modal_opened: "支付窗口已打开。请选择套餐和支付方式。",
    promo_code_hint: "请按 PAL-XXXX-XXXX 格式输入您的促销代码",
    pay_tier_mismatch_error: "付款的套餐与所申请的不一致。请联系客服。",
    redeem_title: "兑换支持者代码",
    redeem_desc: "输入您的 WPL 券码以激活终身 Party Pack 或临时 Pro 权限。",
    redeem_code: "兑换",
    redeem_verifying: "正在验证…",
    redeem_preview_lifetime: "🌟 终身 Party Pack — 请在 {{date}} 前兑换",
    redeem_preview_giveaway: "⏳ 赠品（{{plan}}）— 于 {{date}} 结束",
    redeem_preview_campaign: "活动：{{campaign}} • 可兑换",
    uv_advice_low: "太阳危害极低。除靠近反光的水面或积雪外，无需防晒霜即可在户外活动。",
    uv_advice_moderate: "中等风险。长时间户外活动请戴帽子、太阳镜并涂抹 SPF 30 以上防晒霜。",
    uv_advice_high:
      "皮肤损伤风险高。正午时段（10点至16点）请待在阴凉处，穿防护衣物，并每 2 小时补涂防晒霜。",
    uv_advice_very_high: "风险很高。无防护的皮肤可能在 10–15 分钟内晒伤。请尽量避免正午日照。",
    uv_advice_extreme:
      "危害极高。采取全部防护措施：尽量待在室内，戴宽檐帽、UV400 眼镜并做好最大防护。",
    aqi_desc_good: "空气质量令人满意，空气污染几乎没有或只有很小区害。",
    aqi_desc_moderate: "空气质量可接受。极少数异常敏感的人可能出现轻微症状。",
    aqi_desc_sensitive: "儿童、老人以及呼吸系统或心脏病患者应减少长时间的户外剧烈活动。",
    aqi_desc_unhealthy: "所有人可能开始出现健康影响，敏感人群的影响可能更严重。请佩戴 N95 口罩。",
    aqi_desc_very_unhealthy: "健康警报：所有人都可能受到更严重的影响。请避免户外体力活动。",
    aqi_desc_hazardous: "健康紧急警告。全体人群都可能受到影响。请关好窗户并使用 HEPA 空气净化器。",
    wind_band_calm: "静风 / 微风",
    wind_band_light_breeze: "软风至和风",
    wind_band_moderate: "中风至良风",
    wind_band_strong: "强风至接近大风",
    wind_band_gale: "大风至烈风",
    wind_band_storm: "风暴至飓风级",
    wind_desc_calm: "烟垂直上升，树叶静止，水面平滑如镜。",
    wind_desc_light_breeze: "脸上能感到风，树叶轻微沙沙作响，风向标开始转动。",
    wind_desc_moderate: "小树摇摆，尘土和纸片被卷起，内陆水面出现微波。",
    wind_desc_strong: "大树枝摇动，电线呼啸，伞难以撑住。",
    wind_desc_gale: "细枝折断，行走受阻，出现轻微的结构损坏。",
    wind_desc_storm: "树木被连根拔起，结构损坏严重，大面积停电与破坏。",
    pressure_low_label: "低气压 (< 1008 hPa)",
    pressure_mean_label: "标准平均 (1013.25 hPa)",
    pressure_high_label: "高气压 (> 1020 hPa)",
    pressure_low_desc: "上升空气冷却并将水汽凝结成厚云、降水、阵风和不稳定的锋面系统。",
    pressure_mean_desc: "海平面标准气压基准。气流平衡、过渡稳定、季节条件适中。",
    pressure_high_desc: "下沉空气造成大气压缩，抑制云的形成，维持干燥、晴朗、平静的天气。",
    humidity_relative_label: "相对湿度 (%)",
    humidity_dew_point_label: "露点温度",
    humidity_relative_desc:
      "在该温度下空气所含水分相对于其最大容量的百分比。35%–55% 最适合室内健康与呼吸舒适。",
    humidity_dew_point_desc:
      "衡量闷热程度的真实指标。露点低于 15°C 感觉干爽；16°C–20°C 舒适；高于 21°C 感到压抑且具热带感。",
    wallpaper_gallery_title: "壁纸图库",
    wallpaper_close: "关闭图库",
    wallpaper_prev: "上一张壁纸",
    wallpaper_next: "下一张壁纸",
    wallpaper_share: "分享",
    wallpaper_set_bg: "设为背景",
    wallpaper_saving: "正在保存…",
    wallpaper_save_ios: "保存到照片 / 文件",
    wallpaper_save_downloads: "保存到下载",
    wallpaper_position: "第 {{current}} / {{total}} 张",
    wallpaper_tap_save_hint: "点击保存 — iPhone 和 Android 均可用",
    wallpaper_hint_ios: "iPhone：点击保存 → 分享面板 → 存储图像或存储到文件。Safari 无法直接下载。",
    wallpaper_hint_android: "Android / 电脑：直接保存到下载。若打开了新标签页，请长按 → 下载图片。",
    wallpaper_save_failed_long: "无法保存。长按图片 → 存储图像。",
    wallpaper_controls_aria: "壁纸控制",
    ai_painter_desc: "为 {{city}} 和当前天气状况绘制专属的发光水彩壁纸。",
    scene_prompt_placeholder: "例如：晨雾中漂浮的木制长尾船，背景是石灰岩悬崖…",
    gallery_modal_opened: "艺术图库已打开。可浏览城市地标、壁纸槽位或创作新作品。",
    watch_ad_unlock_aria: "观看广告以解锁第 {{slot}} 个槽位 24 小时",
    slot_alt: "{{title}} — 第 {{slot}} 槽",
    save_no_image: "没有可保存的图片。",
    save_opened_ios: "已在新标签页打开。长按图片 → 存储到照片。",
    save_opened_android: "已在新标签页打开。长按图片 → 下载图片 / 保存。",
    save_saved_all: "已保存！请查看照片 / 图库 / 下载。",
    save_share_sheet_ios: "分享面板已打开。点按“存储图像”或“存储到文件”。",
    save_share_sheet_android: "分享面板已打开。点按“保存到下载 / 保存到文件”。",
    save_opened_iframe_ios: "已在新标签页打开（预览阻止下载）。长按 → 存储到照片。",
    save_opened_iframe_android: "已在新标签页打开（预览阻止下载）。长按 → 下载图片。",
    save_saved_downloads: "已保存到下载！请查看下载文件夹。",
    low: "低",
    sky_condition: "天气状况",
    guide_action_uv: "打开指南：紫外线指数与防护",
    guide_action_aqi: "打开指南：空气质量与 PM2.5",
    guide_action_icons: "打开指南：天气图标与 WMO 代码",
    guide_action_wind: "打开指南：风速与蒲福风级",
    guide_action_pressure: "打开指南：气压与天气趋势",
    guide_action_humidity: "打开指南：湿度与露点",
    loading: "正在加载…",
    current_conditions_aria: "{{city}} 的当前天气状况",
    outfit_style_tabs_label: "穿搭场景",
    mascot_badge_tip: "{{name}}（{{species}}）— 点击获取提示",
    clear_cache_note: "释放已缓存的壁纸和地图，同时保留您的偏好设置。",
  },
  hi: {
    pay_modal_acknowledge: "मैं पुष्टि करता/करती हूँ कि {{provider}} पर भुगतान पूरा हुआ है।",
    pay_modal_ack_required: "अनलॉक करने से पहले भुगतान पूरा करने की पुष्टि वाला बॉक्स भरें।",
    pay_modal_receipt_saved: "इस डिवाइस पर दर्ज किया गया: {{tier}}, {{date}} को।",
    pay_modal_receipt_note:
      "आपकी पुष्टि समय-मुहर के साथ इस डिवाइस पर सहेजी जाती है ताकि सहायता आपका भुगतान इतिहास से मिला सके।",
    select_tier: "टियर चुनें",
    payment_modal_opened: "भुगतान विंडो खुली। टियर और भुगतान विधि चुनें।",
    promo_code_hint: "अपना प्रोमो कोड PAL-XXXX-XXXX प्रारूप में दर्ज करें",
    pay_tier_mismatch_error: "भुगतान वाला टियर अनुरोधित पैकेज से मेल नहीं खाता। कृपया सहायता से संपर्क करें।",
    redeem_title: "प्रोमो कोड रीडिम करें",
    redeem_desc: "WPL वाउचर कोड दर्ज करें ताकि लाइफ़टाइम Party Pack या अस्थायी Pro सक्रिय हो।",
    redeem_code: "कोड लागू करें",
    redeem_verifying: "सत्यापित हो रहा है...",
    redeem_preview_lifetime: "🌟 लाइफ़टाइम Party Pack — {{date}} तक रीडिम करें",
    redeem_preview_giveaway: "⏳ गिवअवे ({{plan}}) — {{date}} को समाप्त",
    redeem_preview_campaign: "अभियान: {{campaign}} • दावे के लिए तैयार",
    uv_advice_low:
      "सूरज का खतरा न्यूनतम। परावर्तित पानी या बर्फ के पास होने को छोड़ बिना बिना सनस्क्रीन बाहर रहना सुरक्षित है।",
    uv_advice_moderate:
      "नुकसान की मध्यम आशंका। लंबे समय बाहर रहें तो टोपी, धूप का चश्मा और SPF 30+ सनस्क्रीन लगाएँ।",
    uv_advice_high:
      "त्वचा क्षति की उच्च आशंका। दोपहर (10 बजे - 4 बजे) छाया में रहें, सुरक्षित कपड़े पहनें, हर 2 घंटे में सनस्क्रीन दोहराएँ।",
    uv_advice_very_high:
      "बहुत उच्च आशंका। बिना सुरक्षा वाली त्वचा 10-15 मिनट में जल सकती है। दोपहर की धूप से पूरी तरह बचें।",
    uv_advice_extreme:
      "अत्यंत खतरा। सभी सावधानियाँ बरतें: यथासंभव घर के भीतर रहें, चौड़े किनारे वाली टोपी, UV400 चश्मा और पूर्ण सुरक्षा।",
    aqi_desc_good: "वायु गुणवत्ता संतोषजनक मानी जाती है, और प्रदूषण से जोखिम नगण्य या बहुत कम है।",
    aqi_desc_moderate: "गुणवत्ता स्वीकार्य है। असामान्य रूप से संवेदनशील बहुत कम लोगों को हल्के लक्षण हो सकते हैं।",
    aqi_desc_sensitive: "बच्चे, बुज़ुर्ग और श्वसन या हृदय रोग वाले लोग लंबे समय तक बाहर कसरत कम करें।",
    aqi_desc_unhealthy:
      "सभी लोगों में स्वास्थ्य प्रभाव शुरू हो सकते हैं। संवेदनशील समूहों पर अधिक गंभीर प्रभाव। N95 मास्क पहनें।",
    aqi_desc_very_unhealthy:
      "स्वास्थ्य चेतावनी: सभी पर अधिक गंभीर प्रभाव हो सकते हैं। बाहर शारीरिक गतिविधियाँ टालें।",
    aqi_desc_hazardous:
      "आपातकालीन स्वास्थ्य चेतावनी। संपूर्ण जनता प्रभावित होने की संभावना। खिड़कियाँ बंद रखें और HEPA शुद्धिकरण चलाएँ।",
    wind_band_calm: "शांत / हल्की हवा",
    wind_band_light_breeze: "हल्की से मध्यम हवा",
    wind_band_moderate: "मध्यम से ताज़ा हवा",
    wind_band_strong: "तेज़ हवा से तूफ़ान के करीब",
    wind_band_gale: "तूफ़ान से भयंकर तूफ़ान",
    wind_band_storm: "तूफ़ान से चक्रवाती शक्ति",
    wind_desc_calm: "धुआँ सीधा ऊपर उठता है। पत्तियाँ स्थिर हैं। पानी सतह दर्पण जैसी चिकनी।",
    wind_desc_light_breeze: "चेहरे पर हवा महसूस। पत्तियाँ हल्की सरसराहट। साधारण पवन-यंत्र चलने लगते हैं।",
    wind_desc_moderate: "छोटे पेड़ हिलते हैं। धूल और कागज़ उड़ते हैं। आंतरिक जल पर लहरें बनती हैं।",
    wind_desc_strong: "बड़े टहनी हिलते हैं। तारों में सीटी। छतरी चलाना कठिन।",
    wind_desc_gale: "टहनी टूटती हैं। चलना बाधित। संरचनात्मक हल्की क्षति।",
    wind_desc_storm: "पेड़ उखड़ जाते हैं। व्यापक संरचनात्मक क्षति। बिजली कटौती और विनाश।",
    pressure_low_label: "निम्न दाब (< 1008 hPa)",
    pressure_mean_label: "मानक माध्य (1013.25 hPa)",
    pressure_high_label: "उच्च दाब (> 1020 hPa)",
    pressure_low_desc: "उठती हवा ठंडी होकर नमी को घने बादल, वर्षा, झोंकों और तूफ़ानी मोर्चों में बदलती है।",
    pressure_mean_desc: "समुद्र-तल पर मानक वायुमंडलीय आधार। संतुलित वायुप्रवाह के साथ स्थिर संक्रमण।",
    pressure_high_desc:
      "उतरती हवा वायुमंडलीय संपीड़न बनाती है, बादल बनने से रोकती है और शुष्क, धूपवाली शांत स्थिति रखती है।",
    humidity_relative_label: "सापेक्ष आर्द्रता (%)",
    humidity_dew_point_label: "ओस बिंदु तापमान",
    humidity_relative_desc:
      "उस विशिष्ट तापमान पर अधिकतम क्षमता के सापेक्ष हवा में मौजूद नमी का प्रतिशत। 35%–55% इनडोर स्वास्थ्य और श्वसन आराम के लिए आदर्श है।",
    humidity_dew_point_desc:
      "वायुमंडलीय उमसाहट की वास्तविक माप। 15°C से कम ओस बिंदु सूखा व ठंडा लगता है; 16°C–20°C आरामदायक; 21°C से ऊपर भारी और उष्णकटिबंधीय।",
    wallpaper_gallery_title: "वॉलपेपर गैलरी",
    wallpaper_close: "गैलरी बंद करें",
    wallpaper_prev: "पिछला वॉलपेपर",
    wallpaper_next: "अगला वॉलपेपर",
    wallpaper_share: "साझा करें",
    wallpaper_set_bg: "बैकग्राउंड बनाएँ",
    wallpaper_saving: "सहेजा जा रहा है…",
    wallpaper_save_ios: "Photos / Files में सहेजें",
    wallpaper_save_downloads: "Downloads में सहेजें",
    wallpaper_position: "{{current}} / {{total}}",
    wallpaper_tap_save_hint: "सेव दबाएँ — iPhone और Android दोनों पर काम करता है",
    wallpaper_hint_ios:
      "iPhone: सेव दबाएँ → शेयर शीट → सेव इमेज या सेव टू फ़ाइल्स। Safari सीधे डाउनलोड नहीं करता।",
    wallpaper_hint_android:
      "Android / डेस्कटॉप: सीधे Downloads में सहेजता है। नया टैब खुले तो देर तक दबाएँ → इमेज डाउनलोड।",
    wallpaper_save_failed_long: "सहेजा नहीं जा सका। इमेज पर देर तक दबाएँ → सेव इमेज।",
    wallpaper_controls_aria: "वॉलपेपर नियंत्रण",
    ai_painter_desc: "{{city}} और मौजूदा मौसम के अनुसार अपनी चमकती जलरंग वॉलपेपर बनाएँ।",
    scene_prompt_placeholder:
      "जैसे धुंधली भोर की रोशनी में तैलती लकड़ी की लॉन्गटेल नावें, पृष्ठभूमि में चूनापत्थर की चट्टानें...",
    gallery_modal_opened: "आर्ट गैलरी खुली। शहर के लैंडमार्क, वॉलपेपर स्लॉट देखें या नई कृति बनाएँ।",
    watch_ad_unlock_aria: "स्लॉट {{slot}} को 24 घंटे के लिए अनलॉक करने हेतु विज्ञापन देखें",
    slot_alt: "{{title}} — स्लॉट {{slot}}",
    save_no_image: "सहेजने के लिए कोई इमेज नहीं।",
    save_opened_ios: "नए टैब में खुला। इमेज पर देर तक दबाएँ → Photos में सहेजें।",
    save_opened_android: "नए टैब में खुला। इमेज पर देर तक दबाएँ → इमेज डाउनलोड / सहेजें।",
    save_saved_all: "सहेज लिया! Photos / Gallery / Downloads देखें।",
    save_share_sheet_ios: "शेयर शीट खुली। सेव इमेज या सेव टू फ़ाइल्स दबाएँ।",
    save_share_sheet_android: "शेयर शीट खुली। Downloads / Files में सहेजें दबाएँ।",
    save_opened_iframe_ios: "नए टैब में खुला (पूर्वावलोकन डाउनलोड रोकता है)। देर तक दबाएँ → Photos में सहेजें।",
    save_opened_iframe_android:
      "नए टैब में खुला (पूर्वावलोकन डाउनलोड रोकता है)। देर तक दबाएँ → इमेज डाउनलोड।",
    save_saved_downloads: "Downloads में सहेज लिया! अपना Downloads फ़ोल्डर देखें।",
    low: "निम्न",
    sky_condition: "स्थिति",
    guide_action_uv: "गाइड खोलें: यूवी सूचकांक और सुरक्षा",
    guide_action_aqi: "गाइड खोलें: वायु गुणवत्ता और PM2.5",
    guide_action_icons: "गाइड खोलें: मौसम आइकन और WMO कोड",
    guide_action_wind: "गाइड खोलें: हवा की गति और ब्यूफोर्ट पैमाना",
    guide_action_pressure: "गाइड खोलें: वायुमंडलीय दाब और मौसम रुझान",
    guide_action_humidity: "गाइड खोलें: आर्द्रता और ओस बिंदु",
    loading: "लोड हो रहा है...",
    current_conditions_aria: "{{city}} के वर्तमान हालात",
    outfit_style_tabs_label: "पोशाक संदर्भ",
    mascot_badge_tip: "{{name}} ({{species}}) — सुझाव के लिए दबाएँ",
    clear_cache_note: "पसंदीदा सेटिंग्स सुरक्षित रखते हुए कैश्ड वॉलपेपर और नक्शे हटाता है।",
  },
  fr: {
    pay_modal_acknowledge: "Je confirme que le paiement a bien été effectué sur {{provider}}.",
    pay_modal_ack_required:
      "Cochez la case confirmant que vous avez effectué le paiement avant de débloquer.",
    pay_modal_receipt_saved: "Enregistré sur cet appareil : {{tier}} le {{date}}.",
    pay_modal_receipt_note:
      "Votre confirmation est enregistrée sur cet appareil avec un horodatage afin que l'assistance puisse la comparer à votre historique de paiement.",
    select_tier: "Choisir la formule",
    payment_modal_opened:
      "Fenêtre de paiement ouverte. Choisissez une formule et un mode de paiement.",
    promo_code_hint: "Saisissez votre code au format PAL-XXXX-XXXX",
    pay_tier_mismatch_error:
      "La formule payée ne correspond pas au forfait demandé. Contactez l'assistance.",
    redeem_title: "Utiliser un code promotionnel",
    redeem_desc:
      "Saisissez votre code de bon WPL pour activer le Party Pack à vie ou l'accès Pro temporaire.",
    redeem_code: "Utiliser le code",
    redeem_verifying: "Vérification...",
    redeem_preview_lifetime: "🌟 Party Pack à vie — À utiliser avant le {{date}}",
    redeem_preview_giveaway: "⏳ Offre ({{plan}}) — Se termine le {{date}}",
    redeem_preview_campaign: "Campagne : {{campaign}} • Prêt à être utilisé",
    uv_advice_low:
      "Danger solaire minimal. Possible de rester dehors sans protection sauf près d'une eau ou d'une neige réfléchissante.",
    uv_advice_moderate:
      "Risque modéré. Portez chapeau et lunettes de soleil et appliquez un SPF 30+ si vous restez dehors longtemps.",
    uv_advice_high:
      "Risque élevé de lésions cutanées. Recherchez l'ombre entre 10 h et 16 h, portez des vêtements couvrants et remettez de la crème toutes les 2 heures.",
    uv_advice_very_high:
      "Risque très élevé. Une peau non protégée peut brûler en 10-15 minutes. Éliminez toute exposition au soleil de midi.",
    uv_advice_extreme:
      "Danger extrême. Prenez toutes les précautions : restez à l'intérieur, chapeau à larges bords, lunettes UV400 et protection maximale.",
    aqi_desc_good:
      "La qualité de l'air est satisfaisante et la pollution représente peu ou pas de risque.",
    aqi_desc_moderate:
      "Qualité acceptable. Un très petit nombre de personnes inhabituellement sensibles peuvent avoir des symptômes légers.",
    aqi_desc_sensitive:
      "Enfants, personnes âgées et personnes souffrant de maladies respiratoires ou cardiaques doivent réduire l'effort prolongé dehors.",
    aqi_desc_unhealthy:
      "Tout le monde peut commencer à ressentir des effets sur la santé. Les groupes sensibles peuvent être plus gravement touchés. Portez un masque N95.",
    aqi_desc_very_unhealthy:
      "Alerte sanitaire : tout le monde peut subir des effets plus graves. Évitez les activités physiques extérieures.",
    aqi_desc_hazardous:
      "Avertissements d'urgence sanitaire. Toute la population est susceptible d'être touchée. Gardez les fenêtres fermées avec des purificateurs HEPA.",
    wind_band_calm: "Calme / Air léger",
    wind_band_light_breeze: "Brisée légère à petite brise",
    wind_band_moderate: "Petite brise à brise fraîche",
    wind_band_strong: "Fraîche à forte brise (tempête proche)",
    wind_band_gale: "Coup de vent à violent coup de vent",
    wind_band_storm: "Tempête à ouragan",
    wind_desc_calm:
      "La fumée monte à la verticale. Les feuilles sont immobiles. L'eau est lisse comme un miroir.",
    wind_desc_light_breeze:
      "Le vent se sent sur le visage. Les feuilles bruissent. Les girouettes ordinaires tournent.",
    wind_desc_moderate:
      "Les petits arbres oscillent. Poussière et papier s'envolent. Des vaguelettes apparaissent sur les eaux intérieures.",
    wind_desc_strong:
      "Les grosses branches bougent. Les câbles sifflent. Les parapluies deviennent difficiles.",
    wind_desc_gale:
      "Les brindilles cassent. La marche est gênée. De légers dégâts structurels apparaissent.",
    wind_desc_storm:
      "Les arbres sont déracinés. Dégâts structurels importants. Pannes de courant et destructions étendues.",
    pressure_low_label: "Basse pression (< 1008 hPa)",
    pressure_mean_label: "Moyenne standard (1013.25 hPa)",
    pressure_high_label: "Haute pression (> 1020 hPa)",
    pressure_low_desc:
      "L'air ascendant se refroidit et condense l'humidité en nuages épais, précipitations, rafales et systèmes frontaux orageux.",
    pressure_mean_desc:
      "Référence standard au niveau de la mer. Transitions stables avec flux équilibré et conditions saisonnières modérées.",
    pressure_high_desc:
      "L'air descendant comprime l'atmosphère, empêche la formation de nuages et maintient un temps sec, ensoleillé et calme.",
    humidity_relative_label: "Humidité relative (%)",
    humidity_dew_point_label: "Point de rosée",
    humidity_relative_desc:
      "Pourcentage d'humidité que l'air retient par rapport à sa capacité maximale à cette température. 35 %–55 % est idéal pour la santé intérieure et le confort respiratoire.",
    humidity_dew_point_desc:
      "La vraie mesure de l'air lourd. Un point de rosée sous 15 °C paraît sec et vif ; 16 °C–20 °C confortable ; au-dessus de 21 °C, oppressant et tropical.",
    wallpaper_gallery_title: "Galerie de fonds d'écran",
    wallpaper_close: "Fermer la galerie",
    wallpaper_prev: "Fond précédent",
    wallpaper_next: "Fond suivant",
    wallpaper_share: "Partager",
    wallpaper_set_bg: "Définir en fond",
    wallpaper_saving: "Enregistrement…",
    wallpaper_save_ios: "Enregistrer dans Photos / Fichiers",
    wallpaper_save_downloads: "Enregistrer dans Téléchargements",
    wallpaper_position: "{{current}} sur {{total}}",
    wallpaper_tap_save_hint: "Touchez Enregistrer — fonctionne sur iPhone et Android",
    wallpaper_hint_ios:
      "iPhone : touchez Enregistrer → feuille de partage → Enregistrer l'image ou Enregistrer dans Fichiers. Safari ne télécharge pas directement.",
    wallpaper_hint_android:
      "Android / Ordinateur : enregistre directement dans Téléchargements. Si un onglet s'ouvre, appui long → Télécharger l'image.",
    wallpaper_save_failed_long:
      "Enregistrement impossible. Appui long sur l'image → Enregistrer l'image.",
    wallpaper_controls_aria: "Commandes du fond d'écran",
    ai_painter_desc:
      "Peignez des fonds aquarelle lumineux personnalisés pour {{city}} et la météo du moment.",
    scene_prompt_placeholder:
      "ex. Longtails en bois flottant dans la brume de l'aube, falaises calcaires en fond...",
    gallery_modal_opened:
      "Galerie d'art ouverte. Parcourez les monuments de la ville, les emplacements de fond ou créez une œuvre.",
    watch_ad_unlock_aria:
      "Regarder une publicité pour débloquer l'emplacement {{slot}} pendant 24 heures",
    slot_alt: "{{title}} — Emplacement {{slot}}",
    save_no_image: "Aucune image à enregistrer.",
    save_opened_ios:
      "Ouvert dans un nouvel onglet. Appui long sur l'image → Enregistrer dans Photos.",
    save_opened_android:
      "Ouvert dans un nouvel onglet. Appui long sur l'image → Télécharger l'image / Enregistrer.",
    save_saved_all: "Enregistré ! Vérifiez Photos / Galerie / Téléchargements.",
    save_share_sheet_ios:
      "Feuille de partage ouverte. Touchez Enregistrer l'image ou Enregistrer dans Fichiers.",
    save_share_sheet_android:
      "Feuille de partage ouverte. Touchez Enregistrer dans Téléchargements / Fichiers.",
    save_opened_iframe_ios:
      "Ouvert dans un nouvel onglet (l'aperçu bloque le téléchargement). Appui long → Enregistrer dans Photos.",
    save_opened_iframe_android:
      "Ouvert dans un nouvel onglet (l'aperçu bloque le téléchargement). Appui long → Télécharger l'image.",
    save_saved_downloads:
      "Enregistré dans Téléchargements ! Vérifiez votre dossier Téléchargements.",
    low: "Faible",
    sky_condition: "Condition",
    guide_action_uv: "Ouvrir le guide : indice UV et protection",
    guide_action_aqi: "Ouvrir le guide : qualité de l'air et PM2.5",
    guide_action_icons: "Ouvrir le guide : icônes météo et codes OMM",
    guide_action_wind: "Ouvrir le guide : vitesse du vent et échelle de Beaufort",
    guide_action_pressure: "Ouvrir le guide : pression atmosphérique et tendances",
    guide_action_humidity: "Ouvrir le guide : humidité et point de rosée",
    loading: "Chargement...",
    current_conditions_aria: "Conditions actuelles pour {{city}}",
    outfit_style_tabs_label: "Contexte vestimentaire",
    mascot_badge_tip: "{{name}} ({{species}}) — Touchez pour un conseil",
    clear_cache_note: "Libère les fonds et cartes en cache tout en conservant vos préférences.",
  },
  de: {
    pay_modal_acknowledge: "Ich bestätige, dass die Zahlung über {{provider}} erfolgt ist.",
    pay_modal_ack_required:
      "Bitte bestätigen Sie per Ankreuzen, dass die Zahlung erfolgt ist, bevor Sie freischalten.",
    pay_modal_receipt_saved: "Auf diesem Gerät gespeichert: {{tier}} am {{date}}.",
    pay_modal_receipt_note:
      "Ihre Bestätigung wird auf diesem Gerät mit Zeitstempel gespeichert, damit der Support sie mit Ihrem Zahlungsverlauf abgleichen kann.",
    select_tier: "Stufe auswählen",
    payment_modal_opened: "Zahlungsdialog geöffnet. Stufe und Zahlungsverfahren wählen.",
    promo_code_hint: "Promo-Code im Format PAL-XXXX-XXXX eingeben",
    pay_tier_mismatch_error:
      "Die bezahlte Stufe stimmt nicht mit dem angeforderten Paket überein. Bitte den Support kontaktieren.",
    redeem_title: "Gutschein einlösen",
    redeem_desc:
      "WPL-Gutscheincode eingeben, um den Party Pack dauerhaft oder Pro zeitweise freizuschalten.",
    redeem_code: "Code einlösen",
    redeem_verifying: "Überprüfung...",
    redeem_preview_lifetime: "🌟 Party Pack dauerhaft — Einlösen bis {{date}}",
    redeem_preview_giveaway: "⏳ Aktion ({{plan}}) — Endet am {{date}}",
    redeem_preview_campaign: "Kampagne: {{campaign}} • Einlösbar",
    uv_advice_low:
      "Geringste Sonnenbelastung. Ohne Sonnenschutz im Freien möglich, außer nahe reflektierendem Wasser oder Schnee.",
    uv_advice_moderate:
      "Mittleres Risiko. Bei längem Aufenthalt im Freien Hut, Sonnenbrille und Sonnenschutz SPF 30+ verwenden.",
    uv_advice_high:
      "Hohes Hautschädigungsrisiko. Meiden Sie die Mittagssonne (10–16 Uhr), tragen Sie Schutzkleidung und tragen Sie Sonnenschutz alle 2 Stunden erneut auf.",
    uv_advice_very_high:
      "Sehr hohes Risiko. Ungeschützte Haut verbrennt in 10–15 Minuten. Mittagssonne völlig meiden.",
    uv_advice_extreme:
      "Extreme Gefahr. Alle Vorkehrungen treffen: möglichst drinnen bleiben, Hut mit breiter Krempe, UV400-Brille, maximaler Schutz.",
    aqi_desc_good:
      "Die Luftqualität gilt als zufriedenstellend, Verschmutzung bedeutet kaum oder kein Risiko.",
    aqi_desc_moderate:
      "Akzeptable Qualität. Eine sehr kleine Zahl ungewöhnlich empfindlicher Personen kann leichte Symptome spüren.",
    aqi_desc_sensitive:
      "Kinder, Ältere und Menschen mit Atemwegs- oder Herzerkrankungen sollten lange körperliche Anstrengung im Freien reduzieren.",
    aqi_desc_unhealthy:
      "Alle können beginnende Gesundheitswirkungen spüren. Empfindliche Gruppen stärker. N95-Maske tragen.",
    aqi_desc_very_unhealthy:
      "Gesundheitsalarm: Alle können ernstere Wirkungen erfahren. Körperliche Aktivitäten im Freien vermeiden.",
    aqi_desc_hazardous:
      "Gesundheitswarnung vor einem Notstand. Die gesamte Bevölkerung ist wahrscheinlich betroffen. Fenster geschlossen halten, HEPA-Reiniger nutzen.",
    wind_band_calm: "Ruhe / Leichte Luft",
    wind_band_light_breeze: "Leichte bis schwache Brise",
    wind_band_moderate: "Mäßige bis frische Brise",
    wind_band_strong: "Frische bis stürmische Brise",
    wind_band_gale: "Sturm bis schwerer Sturm",
    wind_band_storm: "Sturm bis Orkan",
    wind_desc_calm: "Rauch steigt senkrecht. Blätter reglos. Wasseroberfläche spiegelglatt.",
    wind_desc_light_breeze:
      "Wind im Gesicht spürbar. Blätter rascheln leise. Windfahnen bewegen sich.",
    wind_desc_moderate:
      "Kleine Bäume schwanken. Staub und Papier werden hochgewirbelt. Auf Binnengewässern entstehen Wellen.",
    wind_desc_strong:
      "Große Äste bewegen sich. Drähte pfeifen. Regenschirme sind schwer zu halten.",
    wind_desc_gale: "Zweige brechen ab. Gehen erschwert. Leichte strukturelle Schäden entstehen.",
    wind_desc_storm:
      "Bäume werden entwurzelt. Erhebliche strukturelle Schäden. Flächendeckende Stromausfälle und Zerstörung.",
    pressure_low_label: "Niedriger Druck (< 1008 hPa)",
    pressure_mean_label: "Standardmittel (1013.25 hPa)",
    pressure_high_label: "Hoher Druck (> 1020 hPa)",
    pressure_low_desc:
      "Aufsteigende Luft kühlt ab und kondensiert Feuchtigkeit zu dichten Wolken, Niederschlag, Böen und Sturmfronten.",
    pressure_mean_desc:
      "Standardwert auf Meereshöhe. Stabile Übergänge mit ausgeglichener Luftströmung und moderaten Jahreszeiten.",
    pressure_high_desc:
      "Absinkende Luft komprimiert die Atmosphäre, verhindert Wolkenbildung und hält trockenes, sonniges, ruhiges Wetter.",
    humidity_relative_label: "Relative Feuchtigkeit (%)",
    humidity_dew_point_label: "Taupunkt",
    humidity_relative_desc:
      "Anteil der Feuchtigkeit, die die Luft im Verhältnis zu ihrer maximalen Kapazität bei dieser Temperatur hält. 35 %–55 % sind ideal für Raumgesundheit und Atemkomfort.",
    humidity_dew_point_desc:
      "Das eigentliche Maß für Schwüle. Ein Taupunkt unter 15 °C fühlt sich trocken an; 16 °C–20 °C angenehm; über 21 °C drückend und tropisch.",
    wallpaper_gallery_title: "Hintergrundgalerie",
    wallpaper_close: "Galerie schließen",
    wallpaper_prev: "Vorheriger Hintergrund",
    wallpaper_next: "Nächster Hintergrund",
    wallpaper_share: "Teilen",
    wallpaper_set_bg: "Als Hintergrund",
    wallpaper_saving: "Speichern…",
    wallpaper_save_ios: "In Fotos / Dateien speichern",
    wallpaper_save_downloads: "In Downloads speichern",
    wallpaper_position: "{{current}} von {{total}}",
    wallpaper_tap_save_hint: "Speichern antippen — funktioniert auf iPhone und Android",
    wallpaper_hint_ios:
      "iPhone: Speichern antippen → Teilen-Menü → Bild sichern oder in Dateien sichern. Safari lädt nicht direkt herunter.",
    wallpaper_hint_android:
      "Android / Desktop: speichert direkt in Downloads. Falls ein neuer Tab aufgeht: lange drücken → Bild herunterladen.",
    wallpaper_save_failed_long:
      "Speichern fehlgeschlagen. Lange auf das Bild drücken → Bild sichern.",
    wallpaper_controls_aria: "Hintergrundsteuerung",
    ai_painter_desc:
      "Leuchte Aquarell-Hintergründe speziell für {{city}} und das aktuelle Wetter malen.",
    scene_prompt_placeholder:
      "z. B. Holz-Longtailboote im Morgenneblicht, Kalkfelsen im Hintergrund …",
    gallery_modal_opened:
      "Artgalerie geöffnet. Stadtsehenswürdigkeiten, Hintergrundplätze ansehen oder neues Werk erstellen.",
    watch_ad_unlock_aria: "Werbung ansehen, um Platz {{slot}} für 24 Stunden freizuschalten",
    slot_alt: "{{title}} — Platz {{slot}}",
    save_no_image: "Kein Bild zum Speichern.",
    save_opened_ios: "In neuem Tab geöffnet. Lange auf das Bild drücken → In Fotos sichern.",
    save_opened_android:
      "In neuem Tab geöffnet. Lange auf das Bild drücken → Bild herunterladen / Sichern.",
    save_saved_all: "Gespeichert! In Fotos / Galerie / Downloads nachsehen.",
    save_share_sheet_ios:
      "Teilen-Menü geöffnet. Auf „Bild sichern“ oder „In Dateien sichern“ tippen.",
    save_share_sheet_android: "Teilen-Menü geöffnet. Auf In Downloads / In Dateien sichern tippen.",
    save_opened_iframe_ios:
      "In neuem Tab geöffnet (Vorschau blockiert den Download). Lange drücken → In Fotos sichern.",
    save_opened_iframe_android:
      "In neuem Tab geöffnet (Vorschau blockiert den Download). Lange drücken → Bild herunterladen.",
    save_saved_downloads: "In Downloads gespeichert! Downloads-Ordner prüfen.",
    low: "Niedrig",
    sky_condition: "Lage",
    guide_action_uv: "Ratgeber öffnen: UV-Index und Schutz",
    guide_action_aqi: "Ratgeber öffnen: Luftqualität und PM2.5",
    guide_action_icons: "Ratgeber öffnen: Wetter-Symbole und WMO-Codes",
    guide_action_wind: "Ratgeber öffnen: Windgeschwindigkeit und Beaufort-Skala",
    guide_action_pressure: "Ratgeber öffnen: Luftdruck und Wetterschwankungen",
    guide_action_humidity: "Ratgeber öffnen: Feuchtigkeit und Taupunkt",
    loading: "Wird geladen...",
    current_conditions_aria: "Aktuelle Bedingungen für {{city}}",
    outfit_style_tabs_label: "Outfit-Kontext",
    mascot_badge_tip: "{{name}} ({{species}}) — Tippen für einen Tipp",
    clear_cache_note:
      "Gibt gespeicherte Hintergründe und Karten frei, Einstellungen bleiben erhalten.",
  },
  pt: {
    pay_modal_acknowledge: "Confirmo que o pagamento foi concluído em {{provider}}.",
    pay_modal_ack_required:
      "Marque a caixa confirmando que concluiu o pagamento antes de desbloquear.",
    pay_modal_receipt_saved: "Registrado neste dispositivo: {{tier}} em {{date}}.",
    pay_modal_receipt_note:
      "Sua confirmação é guardada neste dispositivo com data e hora para que o suporte possa compará-la com seu histórico de pagamentos.",
    select_tier: "Selecionar plano",
    payment_modal_opened: "Janela de pagamento aberta. Selecione um plano e um método.",
    promo_code_hint: "Digite seu código promocional no formato PAL-XXXX-XXXX",
    pay_tier_mismatch_error:
      "O plano pago não corresponde ao solicitado. Entre em contato com o suporte.",
    redeem_title: "Resgatar código promocional",
    redeem_desc:
      "Digite seu código de voucher WPL para ativar o Party Pack vitalício ou o acesso Pro temporário.",
    redeem_code: "Resgatar código",
    redeem_verifying: "Verificando...",
    redeem_preview_lifetime: "🌟 Party Pack vitalício — Resgate até {{date}}",
    redeem_preview_giveaway: "⏳ Brinde ({{plan}}) — Termina em {{date}}",
    redeem_preview_campaign: "Campanha: {{campaign}} • Pronto para resgatar",
    uv_advice_low:
      "Risco solar mínimo. Dá para ficar fora sem protetor, exceto perto de água ou neve refletoras.",
    uv_advice_moderate:
      "Risco moderado. Use chapéu, óculos de sol e protetor SPF 30+ se ficar muito tempo ao ar livre.",
    uv_advice_high:
      "Risco alto de dano à pele. Procure sombra entre 10h e 16h, use roupa protetora e reaplique o protetor a cada 2 horas.",
    uv_advice_very_high:
      "Risco muito alto. Pele sem proteção pode queimar em 10-15 minutos. Evite totalmente o sol do meio-dia.",
    uv_advice_extreme:
      "Perigo extremo. Tome todas as precauções: fique em ambiente interno, use chapéu de aba larga, óculos UV400 e proteção máxima.",
    aqi_desc_good:
      "A qualidade do ar é considerada satisfatória e a poluição representa pouco ou nenhum risco.",
    aqi_desc_moderate:
      "Qualidade aceitável. Um número muito pequeno de pessoas muito sensíveis pode ter sintomas leves.",
    aqi_desc_sensitive:
      "Crianças, idosos e pessoas com doenças respiratórias ou cardíacas devem reduzir esforço prolongado ao ar livre.",
    aqi_desc_unhealthy:
      "Todos podem começar a sentir efeitos na saúde. Grupos sensíveis podem ser afetados com mais gravidade. Use máscara N95.",
    aqi_desc_very_unhealthy:
      "Alerta de saúde: todos podem sofrer efeitos mais graves. Evite atividades físicas ao ar livre.",
    aqi_desc_hazardous:
      "Advertências de emergência sanitária. Toda a população provavelmente será afetada. Mantenha janelas fechadas com purificadores HEPA.",
    wind_band_calm: "Calmaria / Ar leve",
    wind_band_light_breeze: "Brisa leve a suave",
    wind_band_moderate: "Brisa moderada a fresca",
    wind_band_strong: "Brisa forte quase temporal",
    wind_band_gale: "Temporal a temporal forte",
    wind_band_storm: "Tempestade a força de furacão",
    wind_desc_calm: "A fumaça sobe na vertical. Folhas imóveis. A água lisa como um espelho.",
    wind_desc_light_breeze:
      "Sente-se o vento no rosto. Folhas sussurram. Weletas comuns começam a girar.",
    wind_desc_moderate:
      "Árvores pequenas balançam. Poeira e papel levantam. Formam-se ondulas nas águas interiores.",
    wind_desc_strong: "Galhos grandes se movem. Cabos assobiam. Guarda-chuvas ficam difíceis.",
    wind_desc_gale: "Raminhos quebram. Caminhar fica difícil. Ocorrem danos estruturais leves.",
    wind_desc_storm:
      "Árvores são arrancadas. Danos estruturais consideráveis. Apagões e destruição generalizados.",
    pressure_low_label: "Baixa pressão (< 1008 hPa)",
    pressure_mean_label: "Média padrão (1013.25 hPa)",
    pressure_high_label: "Alta pressão (> 1020 hPa)",
    pressure_low_desc:
      "O ar ascendente esfria e condensa a umidade em nuvens densas, precipitação, rajadas e frentes tempestuosas.",
    pressure_mean_desc:
      "Valor padrão ao nível do mar. Transições estáveis com fluxo equilibrado e condições sazonais moderadas.",
    pressure_high_desc:
      "O ar descendente comprime a atmosfera, impede a formação de nuvens e mantém tempo seco, ensolarado e tranquilo.",
    humidity_relative_label: "Umidade relativa (%)",
    humidity_dew_point_label: "Ponto de orvalho",
    humidity_relative_desc:
      "Percentual de umidade que o ar retém em relação à sua capacidade máxima naquela temperatura. 35%–55% é ideal para a saúde interna e o conforto respiratório.",
    humidity_dew_point_desc:
      "A medida real do abafamento. Ponto de orvalho abaixo de 15 °C parece seco e fresco; 16 °C–20 °C confortável; acima de 21 °C opressivo e tropical.",
    wallpaper_gallery_title: "Galeria de papéis de parede",
    wallpaper_close: "Fechar galeria",
    wallpaper_prev: "Papel de parede anterior",
    wallpaper_next: "Papel de parede seguinte",
    wallpaper_share: "Partilhar",
    wallpaper_set_bg: "Definir como fundo",
    wallpaper_saving: "Salvando…",
    wallpaper_save_ios: "Salvar em Fotos / Arquivos",
    wallpaper_save_downloads: "Salvar em Downloads",
    wallpaper_position: "{{current}} de {{total}}",
    wallpaper_tap_save_hint: "Toque em Salvar — funciona no iPhone e Android",
    wallpaper_hint_ios:
      "iPhone: toque em Salvar → folha de compartilhamento → Salvar Imagem ou Salvar em Arquivos. O Safari não baixa diretamente.",
    wallpaper_hint_android:
      "Android / Desktop: salva direto em Downloads. Se abrir uma nova aba, pressione e segure → Baixar imagem.",
    wallpaper_save_failed_long:
      "Não foi possível salvar. Pressione e segure a imagem → Salvar Imagem.",
    wallpaper_controls_aria: "Controles do papel de parede",
    ai_painter_desc:
      "Pinte papéis de parede de aquarela luminosos personalizados para {{city}} e o clima atual.",
    scene_prompt_placeholder:
      "ex.: barcos longtail de madeira flutuando na névoa do amanhecer, falésias calcárias ao fundo...",
    gallery_modal_opened:
      "Galeria de arte aberta. Explore monumentos da cidade, espaços de fundo ou crie novas obras.",
    watch_ad_unlock_aria: "Assista a um anúncio para desbloquear o espaço {{slot}} por 24 horas",
    slot_alt: "{{title}} — Espaço {{slot}}",
    save_no_image: "Nenhuma imagem para salvar.",
    save_opened_ios: "Aberto em nova aba. Pressione e segure a imagem → Salvar em Fotos.",
    save_opened_android:
      "Aberto em nova aba. Pressione e segure a imagem → Baixar imagem / Salvar.",
    save_saved_all: "Salvo! Verifique Fotos / Galeria / Downloads.",
    save_share_sheet_ios:
      "Folha de compartilhamento aberta. Toque em Salvar Imagem ou Salvar em Arquivos.",
    save_share_sheet_android:
      "Folha de compartilhamento aberta. Toque em Salvar em Downloads / Arquivos.",
    save_opened_iframe_ios:
      "Aberto em nova aba (a pré-visualização bloqueia o download). Pressione e segure → Salvar em Fotos.",
    save_opened_iframe_android:
      "Aberto em nova aba (a pré-visualização bloqueia o download). Pressione e segure → Baixar imagem.",
    save_saved_downloads: "Salvo em Downloads! Verifique sua pasta Downloads.",
    low: "Baixo",
    sky_condition: "Condição",
    guide_action_uv: "Abrir o guia: índice UV e proteção",
    guide_action_aqi: "Abrir o guia: qualidade do ar e PM2.5",
    guide_action_icons: "Abrir o guia: ícones meteorológicos e códigos OMM",
    guide_action_wind: "Abrir o guia: velocidade do vento e escala Beaufort",
    guide_action_pressure: "Abrir o guia: pressão barométrica e tendências",
    guide_action_humidity: "Abrir o guia: umidade e ponto de orvalho",
    loading: "Carregando...",
    current_conditions_aria: "Condições atuais de {{city}}",
    outfit_style_tabs_label: "Contexto da roupa",
    mascot_badge_tip: "{{name}} ({{species}}) — Toque para uma dica",
    clear_cache_note: "Libera papéis de parede e mapas em cache mantendo suas preferências.",
  },
  ru: {
    pay_modal_acknowledge: "Подтверждаю, что оплата прошла через {{provider}}.",
    pay_modal_ack_required: "Отметьте подтверждение оплаты, прежде чем разблокировать.",
    pay_modal_receipt_saved: "Записано на этом устройстве: {{tier}} {{date}}.",
    pay_modal_receipt_note:
      "Ваше подтверждение хранится на этом устройстве с отметкой времени, чтобы поддержка могла сверить его с историей платежей.",
    select_tier: "Выбрать тариф",
    payment_modal_opened: "Окно оплаты открыто. Выберите тариф и способ оплаты.",
    promo_code_hint: "Введите промокод в формате PAL-XXXX-XXXX",
    pay_tier_mismatch_error: "Оплаченный тариф не совпадает с запрошенным. Обратитесь в поддержку.",
    redeem_title: "Активировать промокод",
    redeem_desc:
      "Введите код ваучера WPL, чтобы активировать Party Pack навсегда или временный Pro-доступ.",
    redeem_code: "Активировать",
    redeem_verifying: "Проверка...",
    redeem_preview_lifetime: "🌟 Party Pack навсегда — активировать до {{date}}",
    redeem_preview_giveaway: "⏳ Акция ({{plan}}) — заканчивается {{date}}",
    redeem_preview_campaign: "Кампания: {{campaign}} • Готов к активации",
    uv_advice_low:
      "Минимальная опасность солнца. Можно находиться снаружи без крема, кроме близости отражающей воды или снега.",
    uv_advice_moderate:
      "Умеренный риск. Надевайте шляпу, солнцезащитные очки и крем SPF 30+ при долгом пребывании на улице.",
    uv_advice_high:
      "Высокий риск повреждения кожи. Ищите тень с 10 до 16 часов, носите защитную одежду и обновляйте крем каждые 2 часа.",
    uv_advice_very_high:
      "Очень высокий риск. Незащищённая кожа обгорает за 10–15 минут. Полностью исключите солнце в полдень.",
    uv_advice_extreme:
      "Экстремальная опасность. Принимайте все меры: по возможности оставайтесь в помещении, широкополая шляпа, очки UV400, максимальная защита.",
    aqi_desc_good:
      "Качество воздуха считается удовлетворительным, загрязнение создаёт минимальный риск.",
    aqi_desc_moderate:
      "Допустимое качество. Очень немногие необычно чувствительные люди могут испытывать лёгкие симптомы.",
    aqi_desc_sensitive:
      "Детям, пожилым и людям с болезнями дыхания или сердца следует снизить длительные нагрузки на улице.",
    aqi_desc_unhealthy:
      "У всех могут начать проявляться эффекты для здоровья, у чувствительных групп — серьёзнее. Носите маску N95.",
    aqi_desc_very_unhealthy:
      "Медицинское предупреждение: у всех возможны более серьёзные эффекты. Избегайте физических нагрузок на улице.",
    aqi_desc_hazardous:
      "Предупреждения о чрезвычайной ситуации. Вероятно пострадает всё население. Держите окна закрытыми, используйте HEPA-очистители.",
    wind_band_calm: "Штиль / Слабый ветер",
    wind_band_light_breeze: "Слабый ветер / лёгкий бриз",
    wind_band_moderate: "Умеренный / свежий ветер",
    wind_band_strong: "Сильный ветер / крепчающий",
    wind_band_gale: "Шторм / сильный шторм",
    wind_band_storm: "Буря / ураганная сила",
    wind_desc_calm: "Дым поднимается вертикально. Листья неподвижны. Вода гладкая, как зеркало.",
    wind_desc_light_breeze:
      "Ветер чувствуется на лице. Листья слегка шелестят. Обычные флюгеры двигаются.",
    wind_desc_moderate:
      "Маленькие деревья качаются. Поднимается пыль и бумага. На внутренних водоёмах появляются барашки.",
    wind_desc_strong: "Крупные ветви движутся. Провода свистят. Зонтом пользоваться трудно.",
    wind_desc_gale:
      "Ломаются веточки. Ходьба затруднена. Возникают небольшие повреждения конструкций.",
    wind_desc_storm:
      "Деревья вырваны с корнем. Значительные повреждения конструкций. Массовые отключения электричества.",
    pressure_low_label: "Низкое давление (< 1008 hPa)",
    pressure_mean_label: "Стандартное среднее (1013.25 hPa)",
    pressure_high_label: "Высокое давление (> 1020 hPa)",
    pressure_low_desc:
      "Восходящий воздух охлаждается и конденсирует влагу в плотные облака, осадки, порывы ветра и штормовые фронты.",
    pressure_mean_desc:
      "Стандартное значение на уровне моря. Стабильные переходы со сбалансированным воздушным потоком и умеренными сезонными условиями.",
    pressure_high_desc:
      "Нисходящий воздух сжимает атмосферу, препятствует образованию облаков и сохраняет сухую, ясную, спокойную погоду.",
    humidity_relative_label: "Относительная влажность (%)",
    humidity_dew_point_label: "Точка росы",
    humidity_relative_desc:
      "Процент влаги, который воздух удерживает относительно максимальной ёмкости при данной температуре. 35 %–55 % идеальны для здоровья в помещении и дыхательного комфорта.",
    humidity_dew_point_desc:
      "Настоящая мера духоты. Точка росы ниже 15 °C ощущается сухо; 16 °C–20 °C комфортно; выше 21 °C — тяжело и тропически.",
    wallpaper_gallery_title: "Галерея обоев",
    wallpaper_close: "Закрыть галерею",
    wallpaper_prev: "Предыдущие обои",
    wallpaper_next: "Следующие обои",
    wallpaper_share: "Поделиться",
    wallpaper_set_bg: "Сделать фоном",
    wallpaper_saving: "Сохранение…",
    wallpaper_save_ios: "Сохранить в Фото / Файлы",
    wallpaper_save_downloads: "Сохранить в Загрузки",
    wallpaper_position: "{{current}} из {{total}}",
    wallpaper_tap_save_hint: "Нажмите «Сохранить» — работает на iPhone и Android",
    wallpaper_hint_ios:
      "iPhone: нажмите «Сохранить» → лист отправки → «Сохранить изображение» или «Сохранить в Файлы». Safari не скачивает напрямую.",
    wallpaper_hint_android:
      "Android / компьютер: сохраняет напрямую в «Загрузки». Если открылась новая вкладка — долгое нажатие → Скачать изображение.",
    wallpaper_save_failed_long:
      "Не удалось сохранить. Долгое нажатие на изображение → Сохранить изображение.",
    wallpaper_controls_aria: "Управление обоями",
    ai_painter_desc: "Рисуйте светящиеся акварельные обои для {{city}} с учётом текущей погоды.",
    scene_prompt_placeholder:
      "напр. Деревянные лонгтейлы в утреннем тумане, известняковые утесы на заднем плане...",
    gallery_modal_opened:
      "Галерея открыта. Просматривайте достопримечательности, слои обоев или создавайте новые работы.",
    watch_ad_unlock_aria: "Посмотрите рекламу, чтобы разблокировать слот {{slot}} на 24 часа",
    slot_alt: "{{title}} — слот {{slot}}",
    save_no_image: "Нет изображения для сохранения.",
    save_opened_ios: "Открыто в новой вкладке. Долгое нажатие на изображение → Сохранить в «Фото».",
    save_opened_android:
      "Открыто в новой вкладке. Долгое нажатие на изображение → Скачать изображение / Сохранить.",
    save_saved_all: "Сохранено! Проверьте «Фото» / «Галерея» / «Загрузки».",
    save_share_sheet_ios:
      "Открыт лист отправки. Нажмите «Сохранить изображение» или «Сохранить в Файлы».",
    save_share_sheet_android: "Открыт лист отправки. Нажмите Сохранить в «Загрузки» / «Файлы».",
    save_opened_iframe_ios:
      "Открыто в новой вкладке (предпросмотр блокирует загрузку). Долгое нажатие → Сохранить в «Фото».",
    save_opened_iframe_android:
      "Открыто в новой вкладке (предпросмотр блокирует загрузку). Долгое нажатие → Скачать изображение.",
    save_saved_downloads: "Сохранено в «Загрузки»! Проверьте папку «Загрузки».",
    low: "Низкий",
    sky_condition: "Состояние",
    guide_action_uv: "Открыть справочник: УФ-индекс и защита",
    guide_action_aqi: "Открыть справочник: качество воздуха и PM2.5",
    guide_action_icons: "Открыть справочник: погодные значки и коды ВМО",
    guide_action_wind: "Открыть справочник: скорость ветра и шкала Бофорта",
    guide_action_pressure: "Открыть справочник: атмосферное давление и тренды погоды",
    guide_action_humidity: "Открыть справочник: влажность и точка росы",
    loading: "Загрузка...",
    current_conditions_aria: "Текущие условия для {{city}}",
    outfit_style_tabs_label: "Контекст одежды",
    mascot_badge_tip: "{{name}} ({{species}}) — Нажмите для совета",
    clear_cache_note: "Освобождает кэш обоев и карт, сохраняя ваши настройки.",
  },
  ar: {
    pay_modal_acknowledge: "أؤكد أن عملية الدفع قد تمت عبر {{provider}}.",
    pay_modal_ack_required: "يرجى تحديد المربع الذي يؤكد إتمام الدفع قبل فتح المزايا.",
    pay_modal_receipt_saved: "تم التسجيل على هذا الجهاز: {{tier}} في {{date}}.",
    pay_modal_receipt_note:
      "يُحفظ تأكيدك على هذا الجهاز مع طابع زمني حتى يتمكن الدعم من مطابقته مع سجل مدفوعاتك.",
    select_tier: "اختر الباقة",
    payment_modal_opened: "فُتح نافذة الدفع. اختر الباقة وطريقة الدفع.",
    promo_code_hint: "أدخل الرمز الترويجي بالصيغة PAL-XXXX-XXXX",
    pay_tier_mismatch_error: "الباقة المدفوعة لا تطابق الحزمة المطلوبة. يرجى التواصل مع الدعم.",
    redeem_title: "استرداد رمز ترويجي",
    redeem_desc: "أدخل رمز قسيمة WPL لتفعيل Party Pack مدى الحياة أو وصول Pro مؤقت.",
    redeem_code: "استرداد الرمز",
    redeem_verifying: "جارٍ التحقق...",
    redeem_preview_lifetime: "🌟 Party Pack مدى الحياة — استرداده قبل {{date}}",
    redeem_preview_giveaway: "⏳ هدية ({{plan}}) — تنتهي في {{date}}",
    redeem_preview_campaign: "الحملة: {{campaign}} • جاهز للاسترداد",
    uv_advice_low: "خطر الشمس ضئيل. يمكن البقاء خارجًا بدون واقٍ شمسي ما لم تكن قرب ماء أو ثلج عاكس.",
    uv_advice_moderate:
      "خطر متوسط. ارتدِ قبّعة ونظارات شمسية واستخدم واقٍ شمسي SPF 30+ إذا بقيت خارجًا لفترة طويلة.",
    uv_advice_high:
      "خطر عالٍ لتلف الجلد. ابحث عن الظل بين الساعة 10 و4، وارتدِ ملابس واقية وأعد وضع الواقي كل ساعتين.",
    uv_advice_very_high:
      "خطر مرتفع جدًا. الجلد غير المحمي قد يحترق خلال 10-15 دقيقة. قلّل التعرض لشمس الظهيرة بالكامل.",
    uv_advice_extreme:
      "خطر أقصى. اتخذ كل الاحتياطات: ابقَ داخل الأماكن قدر الإمكان، قبّعة عريضة، نظارات UV400، وحماية قصوى.",
    aqi_desc_good: "جودة الهواء مقبولة والتلوث لا يشكّل خطرًا يُذكر.",
    aqi_desc_moderate: "جودة مقبولة. عدد قليل جدًا من شديدي الحساسية قد يصاب بأعراض بسيطة.",
    aqi_desc_sensitive:
      "الأطفال وكبار السن ومرضى الجهاز التنفسي أو القلب ينبغي أن يقللوا المجهود الخارجي المطوّل.",
    aqi_desc_unhealthy:
      "قد يبدأ الجميع بالشعور بتأثيرات صحية، والفئات الحساسة قد تتأثر بشكل أخطر. ارتدِ كمامة N95.",
    aqi_desc_very_unhealthy:
      "تنبيه صحي: قد يعاني الجميع من تأثيرات أخطر. تجنّب الأنشطة البدنية الخارجية.",
    aqi_desc_hazardous:
      "تحذيرات صحية في مستوى الطوارئ. من المرجح أن يتأثر السكان جميعًا. أبقِ النوافذ مغلقة مع منقّيات HEPA.",
    wind_band_calm: "هدوء / هواء خفيف",
    wind_band_light_breeze: "نسيم خفيف إلى لطيف",
    wind_band_moderate: "نسيم معتدل إلى منعش",
    wind_band_strong: "نسيم قوي قرب العاصفة",
    wind_band_gale: "عاصفة إلى عاصفة شديدة",
    wind_band_storm: "عاصفة بقوة الإعصار",
    wind_desc_calm: "الدخان يصعد عموديًا والأوراق ساكنة وسطح الماء أملس كالمرآة.",
    wind_desc_light_breeze: "يُحسّ بالريح على الوجه وتتحرك الأوراق بهدوء وتدور مؤشرات الاتجاه.",
    wind_desc_moderate:
      "تتأرجح الأشجار الصغيرة ويرت الغبار والورق وتتكون موجات صغيرة على المياه الداخلية.",
    wind_desc_strong: " تتحرك الأغصان الكبيرة ويصدر صفير في الأسلاك ويصعب استخدام المظلات.",
    wind_desc_gale: "تنكسر الأغصان الصغيرة ويعيق المشي وتحدث أضرار إنشائية طفيفة.",
    wind_desc_storm: "تُقتلع الأشجار وتحدث أضرار إنشائية كبيرة وانقطاعات واسعة للكهرباء والدمار.",
    pressure_low_label: "منخفض الضغط (< 1008 hPa)",
    pressure_mean_label: "المتوسط القياسي (1013.25 hPa)",
    pressure_high_label: "مرتفع الضغط (> 1020 hPa)",
    pressure_low_desc:
      "الهواء الصاعد يبرد ويكثّف الرطوبة إلى غيوم سميكة وهطول وأمطار متقطعة وأنظمة جبهية عاصفة.",
    pressure_mean_desc:
      "المرجع القياسي عند مستوى سطح البحر. انتقالات مستقرة مع تدفق متوازن وأحوال موسمية معتدلة.",
    pressure_high_desc:
      "الهواء الهابط يولّد انضغاطًا في الغلاف الجوي ويمنع تكوّن الغيوم ويحافظ على طقس جاف ومشمس وهادئ.",
    humidity_relative_label: "الرطوبة النسبية (%)",
    humidity_dew_point_label: "درجة نقطة الندى",
    humidity_relative_desc:
      "نسبة الرطوبة التي يحملها الهواء مقارنة بالسعة القصوى عند تلك الحرارة. 35%–55% مثالية لصحة الأماكن الداخلية وراحة التنفس.",
    humidity_dew_point_desc:
      "المقياس الحقيقي لثقل الجو. نقطة الندى تحت 15°م تبدو جافة ومنعشة؛ 16°م–20°م مريحة؛ فوق 21°م خانقة واستوائية.",
    wallpaper_gallery_title: "معرض الخلفيات",
    wallpaper_close: "إغلاق المعرض",
    wallpaper_prev: "الخلفية السابقة",
    wallpaper_next: "الخلفية التالية",
    wallpaper_share: "مشاركة",
    wallpaper_set_bg: "تعيين كخلفية",
    wallpaper_saving: "جارٍ الحفظ…",
    wallpaper_save_ios: "حفظ إلى الصور / الملفات",
    wallpaper_save_downloads: "حفظ إلى التنزيلات",
    wallpaper_position: "{{current}} من {{total}}",
    wallpaper_tap_save_hint: "انقر حفظ — يعمل على iPhone و Android",
    wallpaper_hint_ios:
      "iPhone: انقر حفظ → ورقة المشاركة → حفظ الصورة أو حفظ في الملفات. لا يستطيع Safari التنزيل مباشرة.",
    wallpaper_hint_android:
      "Android / الحاسوب: يحفظ مباشرة في التنزيلات. إذا فتح تبويب جديد، اضغط مطولًا → تنزيل الصورة.",
    wallpaper_save_failed_long: "تعذّر الحفظ. اضغط مطولًا على الصورة → حفظ الصورة.",
    wallpaper_controls_aria: "أدوات التحكم بالخلفية",
    ai_painter_desc: "ارسم خلفيات مائية مضيئة مخصصة لـ {{city}} حسب الأحوال الحالية.",
    scene_prompt_placeholder:
      "مثال: قوارب لونغتايل خشبية تطفو في ضوء الفجر الضبابي، منحدرات جيرية في الخلفية...",
    gallery_modal_opened:
      "فُتح معرض الفنون. تصفّح معالم المدينة أو خانات الخلفيات أو أنشئ أعمالًا جديدة.",
    watch_ad_unlock_aria: "شاهد إعلانًا لفتح الخانة {{slot}} لمدة 24 ساعة",
    slot_alt: "{{title}} — الخانة {{slot}}",
    save_no_image: "لا توجد صورة للحفظ.",
    save_opened_ios: "فُتح في تبويب جديد. اضغط مطولًا على الصورة → حفظ في الصور.",
    save_opened_android: "فُتح في تبويب جديد. اضغط مطولًا على الصورة → تنزيل الصورة / حفظ.",
    save_saved_all: "تم الحفظ! راجع الصور / المعرض / التنزيلات.",
    save_share_sheet_ios: "فُتحت ورقة المشاركة. انقر حفظ الصورة أو حفظ في الملفات.",
    save_share_sheet_android: "فُتحت ورقة المشاركة. انقر حفظ في التنزيلات / الملفات.",
    save_opened_iframe_ios: "فُتح في تبويب جديد (المعاينة تمنع التنزيل). اضغط مطولًا → حفظ في الصور.",
    save_opened_iframe_android:
      "فُتح في تبويب جديد (المعاينة تمنع التنزيل). اضغط مطولًا → تنزيل الصورة.",
    save_saved_downloads: "تم الحفظ في التنزيلات! راجع مجلد التنزيلات.",
    low: "منخفض",
    sky_condition: "الأحوال",
    guide_action_uv: "افتح الدليل: مؤشر الأشعة فوق البنفسجية والوقاية",
    guide_action_aqi: "افتح الدليل: جودة الهواء وجسيمات PM2.5",
    guide_action_icons: "افتح الدليل: أيقونات الطقس ورموز WMO",
    guide_action_wind: "افتح الدليل: سرعة الرياح ومقياس بوفورت",
    guide_action_pressure: "افتح الدليل: الضغط الجوي واتجاهات الطقس",
    guide_action_humidity: "افتح الدليل: الرطوبة ونقطة الندى",
    loading: "جارٍ التحميل...",
    current_conditions_aria: "الأحوال الحالية لـ {{city}}",
    outfit_style_tabs_label: "سياق الملابس",
    mascot_badge_tip: "{{name}} ({{species}}) — انقر لنصيحة",
    clear_cache_note: "يفرّغ ذاكرة الخلفيات والخرائط المؤقتة مع الحفاظ على إعداداتك.",
  },
  ko: {
    pay_modal_acknowledge: "{{provider}}에서 결제가 완료되었음을 확인합니다.",
    pay_modal_ack_required: "해제하기 전에 결제를 완료했음을 확인하는 칸에 체크해 주세요.",
    pay_modal_receipt_saved: "이 기기에 기록됨: {{tier}}, {{date}}.",
    pay_modal_receipt_note:
      "확인 정보는 타임스탬프와 함께 이 기기에 저장되어 지원 팀이 결제 내역과 대조할 수 있습니다.",
    select_tier: "등급 선택",
    payment_modal_opened: "결제 창이 열렸습니다. 등급과 결제 수단을 선택하세요.",
    promo_code_hint: "프로모션 코드를 PAL-XXXX-XXXX 형식으로 입력하세요",
    pay_tier_mismatch_error:
      "결제된 등급이 요청한 패키지와 일치하지 않습니다. 지원 팀에 문의하세요.",
    redeem_title: "프로모션 코드 교환",
    redeem_desc: "WPL 바우처 코드를 입력하면 종신 Party Pack 또는 일시적 Pro가 활성화됩니다.",
    redeem_code: "코드 교환",
    redeem_verifying: "확인 중...",
    redeem_preview_lifetime: "🌟 종신 Party Pack — {{date}}까지 교환",
    redeem_preview_giveaway: "⏳ 행사({{plan}}) — {{date}} 종료",
    redeem_preview_campaign: "캠페인: {{campaign}} • 교환 가능",
    uv_advice_low:
      "자외선 위험이 매우 낮음. 반사되는 물이나 눈 근처가 아니라면 자외선차단제 없이 야외에 있어도 안전합니다.",
    uv_advice_moderate:
      "위험이 중간 수준입니다. 오래 야외에 있을 때는 모자를 쓰고 선글라스를 착용하며 SPF 30+ 자외선차단제를 바르세요.",
    uv_advice_high:
      "피부 손상 위험이 높음. 낮 시간(10시~16시)에는 그늘을 찾고 보호 옷을 입으며 2시간마다 자외선차단제를 다시 바르세요.",
    uv_advice_very_high:
      "매우 높은 위험. 보호하지 않은 피부는 10~15분 내에 화상을 입습니다. 한낮의 햇볕을 완전히 피하세요.",
    uv_advice_extreme:
      "위험 최상. 모든 예방 조치를 하세요. 가능하면 실내에 있고 넓은 챙 모자, UV400 안경, 최대한의 차단을 사용하세요.",
    aqi_desc_good: "대기질이 양호하다고 평가되며 대기오염 위험은 거의 없습니다.",
    aqi_desc_moderate:
      "수용 가능한 수준. 매우 예민한 소수의 사람에게 가벼운 증상이 나타날 수 있습니다.",
    aqi_desc_sensitive: "어린이, 노인, 호흡기 또는 심장 질환자는 장시간 야외 활동을 줄여야 합니다.",
    aqi_desc_unhealthy:
      "모든 사람에게 건강 영향이 시작될 수 있으며 민감군은 더 심각할 수 있습니다. N95 마스크를 착용하세요.",
    aqi_desc_very_unhealthy:
      "건강 경보: 모든 사람에게 더 심각한 영향이 나타날 수 있습니다. 야외 신체 활동을 피하세요.",
    aqi_desc_hazardous:
      "비상 수준의 건강 경보. 인구 전반이 영향을 받을 가능성이 높습니다. 창문을 닫고 HEPA 공기청정기를 사용하세요.",
    wind_band_calm: "무풍 / 잔바람",
    wind_band_light_breeze: "가벼운 산들바람",
    wind_band_moderate: "보통 산들바람",
    wind_band_strong: " 강한 산들바람",
    wind_band_gale: "폭풍에서 강한 폭풍",
    wind_band_storm: "폭풍에서 허리케인급",
    wind_desc_calm: "연기가 수직으로 오르고 나뭇잎은 움직이지 않으며 물결은 거울처럼 매끄럽다.",
    wind_desc_light_breeze: "얼굴에 바람이 느껴지고 나뭇잎이 은밀히 흔들리며 풍향계가 돌아간다.",
    wind_desc_moderate: "작은 나무가 흔들리고 먼지와 종이가 날리며 내수면에 잔물결이 일어난다.",
    wind_desc_strong: "큰 가지가 움직이고 전선에서 휘파람 소리가 나며 우산을 쓰기 어렵다.",
    wind_desc_gale: "잔가지가 부러지고 걷기가 어려워며 가벼운 구조적 손상이 발생한다.",
    wind_desc_storm: "나무가 뿌리째 뽑히고 구조적 피해가 크며 정전과 파손이 광범위하다.",
    pressure_low_label: "저기압 (< 1008 hPa)",
    pressure_mean_label: "표준 평균 (1013.25 hPa)",
    pressure_high_label: "고기압 (> 1020 hPa)",
    pressure_low_desc:
      "상승한 공기가 냉각되어 수분을 응결시키며 두꺼운 구름, 강수, 돌풍, 불안정한 전선계를 만든다.",
    pressure_mean_desc: "해수면 표준 기압 기준. 기류가 균형한 안정적 이행과 중간 계절 조건.",
    pressure_high_desc:
      "하강하는 공기가 대기를 압축하여 구름 형성을 막고 건조하고 맑고 안정적인 날씨를 유지한다.",
    humidity_relative_label: "상대 습도 (%)",
    humidity_dew_point_label: "이슬점 온도",
    humidity_relative_desc:
      "해당 온도에서 공기가 보유할 수 있는 최대량 대비 수분의 비율. 실내 건강과 호흡 편안함에는 35%–55%가 이상적입니다.",
    humidity_dew_point_desc:
      "불쾌함을 재는 실질적 지표. 이슬점이 15°C 미만이면 건조하고 상쾌하게 느껴지며, 16°C–20°C는 쾌적하고, 21°C 이상이면 무겁고 열대적입니다.",
    wallpaper_gallery_title: "배경화면 갤러리",
    wallpaper_close: "갤러리 닫기",
    wallpaper_prev: "이전 배경화면",
    wallpaper_next: "다음 배경화면",
    wallpaper_share: "공유",
    wallpaper_set_bg: "배경으로 설정",
    wallpaper_saving: "저장 중…",
    wallpaper_save_ios: "사진 / 파일에 저장",
    wallpaper_save_downloads: "다운로드에 저장",
    wallpaper_position: "전체 {{total}} 중 {{current}}",
    wallpaper_tap_save_hint: "저장을 탭하세요 — iPhone과 Android 모두에서 작동",
    wallpaper_hint_ios:
      "iPhone: 저장을 탭 → 공유 시트 → 이미지 저장 또는 파일에 저장. Safari는 직접 다운로드하지 못합니다.",
    wallpaper_hint_android:
      "Android / PC: 다운로드에 바로 저장됩니다. 새 탭이 열리면 길게 누르기 → 이미지 다운로드.",
    wallpaper_save_failed_long: "저장하지 못했습니다. 이미지를 길게 누르기 → 이미지 저장.",
    wallpaper_controls_aria: "배경화면 제어",
    ai_painter_desc: "{{city}}와 현재 날씨에 맞춘 나만의 발광 수채화 벽화를 그릴 수 있습니다.",
    scene_prompt_placeholder:
      "예: 안개 낀 새벽 빛에 떠 있는 나무 롱테일 보트, 배경은 석회암 절벽...",
    gallery_modal_opened:
      "아트 갤러리가 열렸습니다. 도시 랜드마크, 벽지 슬롯을 보거나 새 작품을 만들 수 있습니다.",
    watch_ad_unlock_aria: "광고를 보고 슬롯 {{slot}}을 24시간 해제",
    slot_alt: "{{title}} — 슬롯 {{slot}}",
    save_no_image: "저장할 이미지가 없습니다.",
    save_opened_ios: "새 탭에서 열렸습니다. 이미지를 길게 누르기 → 사진에 저장.",
    save_opened_android: "새 탭에서 열렸습니다. 이미지를 길게 누르기 → 이미지 다운로드 / 저장.",
    save_saved_all: "저장 완료! 사진 / 갤러리 / 다운로드를 확인하세요.",
    save_share_sheet_ios: "공유 시트가 열렸습니다. 이미지 저장 또는 파일에 저장을 탭하세요.",
    save_share_sheet_android: "공유 시트가 열렸습니다. 다운로드에 저장 / 파일에 저장을 탭하세요.",
    save_opened_iframe_ios:
      "새 탭에서 열렸습니다 (미리보기가 다운로드를 차단). 길게 누르기 → 사진에 저장.",
    save_opened_iframe_android:
      "새 탭에서 열렸습니다 (미리보기가 다운로드를 차단). 길게 누르기 → 이미지 다운로드.",
    save_saved_downloads: "다운로드에 저장했습니다. 다운로드 폴더를 확인하세요.",
    low: "낮음",
    sky_condition: "상태",
    guide_action_uv: "가이드 열기: 자외선 지수와 보호",
    guide_action_aqi: "가이드 열기: 대기질과 PM2.5",
    guide_action_icons: "가이드 열기: 날씨 아이콘과 WMO 코드",
    guide_action_wind: "가이드 열기: 풍속과 보포르 척도",
    guide_action_pressure: "가이드 열기: 기압과 날씨 추세",
    guide_action_humidity: "가이드 열기: 습도와 이슬점",
    loading: "로드 중...",
    current_conditions_aria: "{{city}}의 현재 조건",
    outfit_style_tabs_label: "복장 상황",
    mascot_badge_tip: "{{name}}({{species}}) — 탭하여 팁",
    clear_cache_note: "설정 유지한 채 캐시된 배경화면과 지도를 삭제합니다.",
  },
  id: {
    pay_modal_acknowledge: "Saya mengonfirmasi bahwa pembayaran telah berhasil di {{provider}}.",
    pay_modal_ack_required:
      "Centang kotak konfirmasi bahwa Anda telah menyelesaikan pembayaran sebelum membuka.",
    pay_modal_receipt_saved: "Tercatat di perangkat ini: {{tier}} pada {{date}}.",
    pay_modal_receipt_note:
      "Konfirmasi Anda disimpan di perangkat ini bersama stempel waktu agar dukungan dapat mencocokkannya dengan riwayat pembayaran Anda.",
    select_tier: "Pilih tingkatan",
    payment_modal_opened: "Jendela pembayaran terbuka. Pilih tingkatan dan metode bayar.",
    promo_code_hint: "Masukkan kode promo Anda dengan format PAL-XXXX-XXXX",
    pay_tier_mismatch_error:
      "Tingkatan pembayaran tidak sesuai paket yang diminta. Hubungi dukungan.",
    redeem_title: "Tukarkan kode promo",
    redeem_desc:
      "Masukkan kode voucer WPL Anda untuk mengaktifkan Party Pack seumur hidup atau akses Pro sementara.",
    redeem_code: "Tukarkan kode",
    redeem_verifying: "Memverifikasi...",
    redeem_preview_lifetime: "🌟 Party Pack seumur hidup — Tukarkan sebelum {{date}}",
    redeem_preview_giveaway: "⏳ Giveaway ({{plan}}) — Berakhir pada {{date}}",
    redeem_preview_campaign: "Kampanye: {{campaign}} • Siap ditukarkan",
    uv_advice_low:
      "Bahaya matahari sangat kecil. Aman berada di luar tanpa tabir surya kecuali di dekat air atau salju yang memantulkan cahaya.",
    uv_advice_moderate:
      "Risiko sedang. Gunakan topi, kacamata hitam, dan tabir surya SPF 30+ jika lama berada di luar.",
    uv_advice_high:
      "Risiko kerusakan kulit tinggi. Cari naungan pada jam 10.00–16.00, kenakan pelindung, dan oleskan ulang tabir surya tiap 2 jam.",
    uv_advice_very_high:
      "Risiko sangat tinggi. Kulit tanpa pelindung dapat terbakar dalam 10–15 menit. Hindari matahari siang sepenuhnya.",
    uv_advice_extreme:
      "Bahaya ekstrem. Ambil semua pencegahan: tetap di dalam ruang bila mungkin, topi bertepi lebar, kacamata UV400, dan perlindungan maksimal.",
    aqi_desc_good:
      "Kualitas udara dinilai memuaskan dan polusi menimbulkan risiko kecil atau tidak sama sekali.",
    aqi_desc_moderate:
      "Kualitas dapat diterima. Sangat sedikit orang yang sangat sensitif mungkin mengalami gejala ringan.",
    aqi_desc_sensitive:
      "Anak, lansia, dan penderita penyakit pernapasan atau jantung sebaiknya mengurangi aktivitas berat lama di luar.",
    aqi_desc_unhealthy:
      "Semua orang mungkin mulai merasakan dampak kesehatan; kelompok sensitif lebih parah. Gunakan masker N95.",
    aqi_desc_very_unhealthy:
      "Peringatan kesehatan: semua orang mungkin mengalami dampak lebih serius. Hindari aktivitas fisik di luar.",
    aqi_desc_hazardous:
      "Peringatan darurat kesehatan. Seluruh populasi kemungkinan terdampak. Tutup jendela dan gunakan pemurni HEPA.",
    wind_band_calm: "Tenang / Udara ringan",
    wind_band_light_breeze: "Angin sepoi-sepoi ringan",
    wind_band_moderate: "Angin sedang hingga segar",
    wind_band_strong: "Angin kencang mendekati badai",
    wind_band_gale: "Badai hingga badai parah",
    wind_band_storm: "Badai hingga kekuatan hurikan",
    wind_desc_calm: "Asap naik tegak. Daun tidak bergerak. Permukaan air mulus seperti cermin.",
    wind_desc_light_breeze:
      "Angin terasa di wajah. Daun bergesek pelan penunjuk angin mulai bergerak.",
    wind_desc_moderate:
      "Pohon kecil bergoyang. Debu dan kertas terbang. Ombak kecil muncul di perairan darat.",
    wind_desc_strong: "Dahan besar bergerak. Kabel bersiul. Payung sulit digunakan.",
    wind_desc_gale: "Ranting patah. Berjalan terhambat. Kerusakan struktur ringan terjadi.",
    wind_desc_storm:
      "Pohon tercabut. Kerusakan struktur besar. Pemadaman listrik dan kerusakan meluas.",
    pressure_low_label: "Tekanan rendah (< 1008 hPa)",
    pressure_mean_label: "Rata-rata standar (1013.25 hPa)",
    pressure_high_label: "Tekanan tinggi (> 1020 hPa)",
    pressure_low_desc:
      "Udara naik mendingin dan mengembun menjadi awan tebal, hujan, angin kencang, dan sistem front badai.",
    pressure_mean_desc:
      "Nilai standar permukaan laut. Transisi stabil dengan aliran seimbang dan kondisi musiman sedang.",
    pressure_high_desc:
      "Udara turun memampatkan atmosfer, mencegah pembentukan awan dan menjaga cuaca kering, cerah, tenang.",
    humidity_relative_label: "Kelembapan relatif (%)",
    humidity_dew_point_label: "Titik embun",
    humidity_relative_desc:
      "Persentase kelembapan yang disimpan udara dibanding kapasitas maksimum pada suhu itu. 35%–55% ideal untuk kesehatan dalam ruang dan kenyamanan napas.",
    humidity_dew_point_desc:
      "Ukuran sebenarnya dari pengap. Titik embun di bawah 15°C terasa kering dan sejuk; 16°C–20°C nyaman; di atas 21°C terasa pengap dan tropis.",
    wallpaper_gallery_title: "Galeri wallpaper",
    wallpaper_close: "Tutup galeri",
    wallpaper_prev: "Wallpaper sebelumnya",
    wallpaper_next: "Wallpaper berikutnya",
    wallpaper_share: "Bagikan",
    wallpaper_set_bg: "Jadikan latar",
    wallpaper_saving: "Menyimpan…",
    wallpaper_save_ios: "Simpan ke Foto / File",
    wallpaper_save_downloads: "Simpan ke Unduhan",
    wallpaper_position: "{{current}} dari {{total}}",
    wallpaper_tap_save_hint: "Tekan Simpan — berfungsi di iPhone dan Android",
    wallpaper_hint_ios:
      "iPhone: tekan Simpan → lembar berbagi → Simpan Gambar atau Simpan ke File. Safari tidak dapat mengunduh langsung.",
    wallpaper_hint_android:
      "Android / Desktop: langsung disimpan ke Unduhan. Jika tab baru terbuka, tekan lama → Unduh gambar.",
    wallpaper_save_failed_long: "Gagal menyimpan. Tekan lama gambar → Simpan Gambar.",
    wallpaper_controls_aria: "Kontrol wallpaper",
    ai_painter_desc: "Lukis wallpaper cat air bercahaya khusus untuk {{city}} dan cuaca saat ini.",
    scene_prompt_placeholder:
      "mis. Perahu longtail kayu melayang dalam kabut fajar, tebing batu kapur di latar...",
    gallery_modal_opened:
      "Galeri seni terbuka. Telusuri landmark kota, slot wallpaper, atau buat karya baru.",
    watch_ad_unlock_aria: "Tonton iklan untuk membuka Slot {{slot}} selama 24 jam",
    slot_alt: "{{title}} — Slot {{slot}}",
    save_no_image: "Tidak ada gambar untuk disimpan.",
    save_opened_ios: "Dibuka di tab baru. Tekan lama gambar → Simpan ke Foto.",
    save_opened_android: "Dibuka di tab baru. Tekan lama gambar → Unduh gambar / Simpan.",
    save_saved_all: "Tersimpan! Cek Foto / Galeri / Unduhan.",
    save_share_sheet_ios: "Lembar berbagi terbuka. Tekan Simpan Gambar atau Simpan ke File.",
    save_share_sheet_android: "Lembar berbagi terbuka. Tekan Simpan ke Unduhan / File.",
    save_opened_iframe_ios:
      "Dibuka di tab baru (pratinjau menghalangi unduhan). Tekan lama → Simpan ke Foto.",
    save_opened_iframe_android:
      "Dibuka di tab baru (pratinjau menghalangi unduhan). Tekan lama → Unduh gambar.",
    save_saved_downloads: "Tersimpan ke Unduhan! Cek folder Unduhan Anda.",
    low: "Rendah",
    sky_condition: "Kondisi",
    guide_action_uv: "Buka panduan: indeks UV dan perlindungan",
    guide_action_aqi: "Buka panduan: kualitas udara dan PM2.5",
    guide_action_icons: "Buka panduan: ikon cuaca dan kode WMO",
    guide_action_wind: "Buka panduan: kecepatan angin dan skala Beaufort",
    guide_action_pressure: "Buka panduan: tekanan barometrik dan tren cuaca",
    guide_action_humidity: "Buka panduan: kelembapan dan titik embun",
    loading: "Memuat...",
    current_conditions_aria: "Kondisi saat ini di {{city}}",
    outfit_style_tabs_label: "Konteks pakaian",
    mascot_badge_tip: "{{name}} ({{species}}) — Tekan untuk tips",
    clear_cache_note: "Mengosongkan cache wallpaper dan peta tanpa mengubah preferensi Anda.",
  },
  vi: {
    pay_modal_acknowledge: "Tôi xác nhận đã thanh toán thành công trên {{provider}}.",
    pay_modal_ack_required:
      "Vui lòng tích vào ô xác nhận đã hoàn tất thanh toán trước khi mở khóa.",
    pay_modal_receipt_saved: "Đã ghi trên thiết bị này: {{tier}} vào {{date}}.",
    pay_modal_receipt_note:
      "Xác nhận của bạn được lưu trên thiết bị này kèm mốc thời gian để bộ phận hỗ trợ đối chiếu với lịch sử thanh toán của bạn.",
    select_tier: "Chọn gói",
    payment_modal_opened: "Đã mở hộp thanh toán. Chọn gói và phương thức thanh toán.",
    promo_code_hint: "Nhập mã khuyến mãi theo định dạng PAL-XXXX-XXXX",
    pay_tier_mismatch_error:
      "Gói đã thanh toán không khớp với gói đã yêu cầu. Vui lòng liên hệ hỗ trợ.",
    redeem_title: "Đổi mã khuyến mãi",
    redeem_desc: "Nhập mã voucher WPL để kích hoạt Party Pack vĩnh viễn hoặc quyền Pro tạm thời.",
    redeem_code: "Đổi mã",
    redeem_verifying: "Đang xác minh...",
    redeem_preview_lifetime: "🌟 Party Pack vĩnh viễn — Đổi trước {{date}}",
    redeem_preview_giveaway: "⏳ Quà tặng ({{plan}}) — Kết thúc vào {{date}}",
    redeem_preview_campaign: "Chiến dịch: {{campaign}} • Sẵn sàng đổi",
    uv_advice_low:
      "Mức hại từ nắng rất thấp. Có thể ở ngoài trời mà không cần kem chống nắng trừ khi ở gần mặt nước hoặc tuyết phản chiếu.",
    uv_advice_moderate:
      "Nguy cơ trung bình. Đội mũ, đeo kính râm và bôi kem chống nắng SPF 30+ nếu ở ngoài trời lâu.",
    uv_advice_high:
      "Nguy cơ tổn thương da cao. Tìm bóng râm buổi trưa (10h–16h), mặc đồ bảo hộ và bôi lại kem sau mỗi 2 giờ.",
    uv_advice_very_high:
      "Nguy cơ rất cao. Da không được bảo vệ có thể cháy nắng trong 10–15 phút. Hạn chế hoàn toàn nắng buổi trưa.",
    uv_advice_extreme:
      "Nguy hiểm cực độ. Thực hiện mọi biện pháp: ở trong nhà nếu có thể, đội mũ rộng vành, đeo kính UV400 và chống nắng tối đa.",
    aqi_desc_good:
      "Chất lượng không khí được đánh giá là đạt yêu cầu, ô nhiễm gây rủi ro rất nhỏ hoặc không đáng kể.",
    aqi_desc_moderate:
      "Chất lượng chấp nhận được. Rất ít người quá nhạy cảm có thể có triệu chứng nhẹ.",
    aqi_desc_sensitive:
      "Trẻ em, người cao tuổi và người bệnh hô hấp hoặc tim mạch nên giảm hoạt động mạnh kéo dài ngoài trời.",
    aqi_desc_unhealthy:
      "Mọi người đều có thể bắt đầu chịu ảnh hưởng sức khỏe; nhóm nhạy cảm chịu nặng hơn. Hãy đeo khẩu trang N95.",
    aqi_desc_very_unhealthy:
      "Cảnh báo sức khỏe: tất cả mọi người có thể chịu ảnh hưởng nặng hơn. Tránh hoạt động thể chất ngoài trời.",
    aqi_desc_hazardous:
      "Cảnh báo sức khỏe khẩn cấp. Toàn bộ dân cư có khả năng bị ảnh hưởng. Đóng cửa sổ và dùng máy lọc HEPA.",
    wind_band_calm: "Lặng gió / Gió nhẹ",
    wind_band_light_breeze: "Gió nhẹ đến gió nhè nhẹ",
    wind_band_moderate: "Gió vừa đến gió mát",
    wind_band_strong: "Gió mạnh gần bão",
    wind_band_gale: "Bão đến bão dữ",
    wind_band_storm: "Bão đến sức mạnh cuồng phong",
    wind_desc_calm: "Khói bay thẳng đứng, lá cây bất động, mặt nước phẳng như gương.",
    wind_desc_light_breeze:
      "Gió cảm nhận được trên mặt, lá cây xào xạc nhẹ, cột chỉ hướng bắt đầu quay.",
    wind_desc_moderate:
      "Cây nhỏ đung đưa, bụi và giấy bay lên, trên mặt nước nội địa xuất hiện gợn sóng.",
    wind_desc_strong: "Cành lớn đung đưa, dây điện rít lên, khó sử dụng ô.",
    wind_desc_gale: "Cành nhỏ gãy, việc đi lại bị cản trở, có hư hại kết cấu nhẹ.",
    wind_desc_storm: "Cây bị bật gốc, hư hại kết cấu đáng kể, mất điện và phá hủy trên diện rộng.",
    pressure_low_label: "Áp suất thấp (< 1008 hPa)",
    pressure_mean_label: "Trung bình chuẩn (1013.25 hPa)",
    pressure_high_label: "Áp suất cao (> 1020 hPa)",
    pressure_low_desc:
      "Không khí bốc lên lạnh đi và ngưng tụ hơi ẩm thành mây dày, mưa, gió giật và front bão.",
    pressure_mean_desc:
      "Mốc chuẩn ở mực nước biển. Chuyển tiếp ổn định với dòng khí cân bằng và điều kiện mùa vừa phải.",
    pressure_high_desc:
      "Không khí chìm nén khí quyển, ngăn hình thành mây và duy trì thời tiết khô, nắng, yên tĩnh.",
    humidity_relative_label: "Độ ẩm tương đối (%)",
    humidity_dew_point_label: "Điểm sương",
    humidity_relative_desc:
      "Tỷ lệ hơi ẩm mà không khí giữ so với khả năng tối đa ở nhiệt độ đó. 35%–55% là lý tưởng cho sức khỏe trong nhà và sự thoải mái hô hấp.",
    humidity_dew_point_desc:
      "Thước đo thực sự của sự oi bức. Điểm sương dưới 15°C cảm thấy khô ráo và mát; 16°C–20°C thoải mái; trên 21°C ngột ngạt và mang tính nhiệt đới.",
    wallpaper_gallery_title: "Thư viện hình nền",
    wallpaper_close: "Đóng thư viện",
    wallpaper_prev: "Hình nền trước",
    wallpaper_next: "Hình nền tiếp",
    wallpaper_share: "Chia sẻ",
    wallpaper_set_bg: "Đặt làm nền",
    wallpaper_saving: "Đang lưu…",
    wallpaper_save_ios: "Lưu vào Ảnh / Tệp",
    wallpaper_save_downloads: "Lưu vào Tải xuống",
    wallpaper_position: "{{current}} / {{total}}",
    wallpaper_tap_save_hint: "Nhấn Lưu — hoạt động trên iPhone và Android",
    wallpaper_hint_ios:
      "iPhone: nhấn Lưu → bảng chia sẻ → Lưu Ảnh hoặc Lưu vào Tệp. Safari không tải trực tiếp được.",
    wallpaper_hint_android:
      "Android / Máy tính: lưu thẳng vào Tải xuống. Nếu tab mới mở, nhấn giữ → Tải hình ảnh.",
    wallpaper_save_failed_long: "Không lưu được. Nhấn giữ hình ảnh → Lưu Ảnh.",
    wallpaper_controls_aria: "Điều khiển hình nền",
    ai_painter_desc: "Vẽ hình nền màu nước phát sáng riêng cho {{city}} và thời tiết hiện tại.",
    scene_prompt_placeholder:
      "vd. Thuyền longtail gỗ trôi trong ánh sương ban mai, vách đá vôi phía sau...",
    gallery_modal_opened:
      "Đã mở phòng trưng bày nghệ thuật. Xem landmark thành phố, ô hình nền hoặc tạo tác phẩm mới.",
    watch_ad_unlock_aria: "Xem quảng cáo để mở ô {{slot}} trong 24 giờ",
    slot_alt: "{{title}} — ô {{slot}}",
    save_no_image: "Không có ảnh để lưu.",
    save_opened_ios: "Đã mở ở tab mới. Nhấn giữ ảnh → Lưu vào Ảnh.",
    save_opened_android: "Đã mở ở tab mới. Nhấn giữ ảnh → Tải ảnh / Lưu.",
    save_saved_all: "Đã lưu! Kiểm tra Ảnh / Thư viện / Tải xuống.",
    save_share_sheet_ios: "Đã mở bảng chia sẻ. Nhấn Lưu Ảnh hoặc Lưu vào Tệp.",
    save_share_sheet_android: "Đã mở bảng chia sẻ. Nhấn Lưu vào Tải xuống / Tệp.",
    save_opened_iframe_ios: "Đã mở ở tab mới (xem trước chặn tải về). Nhấn giữ → Lưu vào Ảnh.",
    save_opened_iframe_android: "Đã mở ở tab mới (xem trước chặn tải về). Nhấn giữ → Tải ảnh.",
    save_saved_downloads: "Đã lưu vào Tải xuống! Kiểm tra thư mục Tải xuống.",
    low: "Thấp",
    sky_condition: "Trạng thái",
    guide_action_uv: "Mở hướng dẫn: chỉ số UV và biện pháp bảo vệ",
    guide_action_aqi: "Mở hướng dẫn: chất lượng không khí và PM2.5",
    guide_action_icons: "Mở hướng dẫn: biểu tượng thời tiết và mã WMO",
    guide_action_wind: "Mở hướng dẫn: tốc độ gió và thang Beaufort",
    guide_action_pressure: "Mở hướng dẫn: áp suất khí quyển và xu hướng thời tiết",
    guide_action_humidity: "Mở hướng dẫn: độ ẩm và điểm sương",
    loading: "Đang tải...",
    current_conditions_aria: "Điều kiện hiện tại của {{city}}",
    outfit_style_tabs_label: "Ngữ cảnh trang phục",
    mascot_badge_tip: "{{name}} ({{species}}) — Nhấn để xem mẹo",
    clear_cache_note: "Giải phóng hình nền và bản đồ đã lưu bộ nhớ đệm, vẫn giữ tùy chọn của bạn.",
  },
};
