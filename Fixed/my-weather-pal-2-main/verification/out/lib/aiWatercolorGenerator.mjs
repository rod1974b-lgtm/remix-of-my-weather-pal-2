// src/lib/aiWatercolorGenerator.ts
import { isSafeImageRef, readImageRef, readImageRefArray } from "./storageSchema.mjs";
// ============================================================================
// 1. CURATED WORLDWIDE CITY & LANDMARK WATERCOLORS
// ============================================================================
// NOTE: External CDN links (Unsplash, Wikimedia) are kept as fallbacks only.
// Primary assets should be served from local /public directory or CDN.
// This ensures offline capability and avoids hotlinking/rate limiting issues.
// Local asset base paths for primary artwork (to be populated with local files)
const LOCAL_ASSETS_BASE = "/backgrounds/vibrant";
const LOCAL_ICONS_BASE = "/icons/watercolor";
// Map of external URLs to their local fallback paths for graceful degradation
const EXTERNAL_TO_LOCAL_FALLBACK = {
    // Wikimedia fallbacks → local gradient backgrounds
    "https://upload.wikimedia.org/wikipedia/commons/thumb/7/74/%E0%B9%80%E0%B8%97%E0%B8%B7%E0%B8%AD%E0%B8%81%E0%B9%80%E0%B8%82%E0%B8%B2%E0%B8%87%E0%B8%B9_%E0%B8%AD.%E0%B9%80%E0%B8%A1%E0%B8%B7%E0%B8%AD%E0%B8%87_%E0%B8%88.%E0%B8%A3%E0%B8%B2%E0%B8%8A%E0%B8%9A%E0%B8%B8%E0%B8%A3%E0%B8%B5_%2811%29.jpg/1280px-%E0%B9%80%E0%B8%97%E0%B8%B7%E0%B8%AD%E0%B8%81%E0%B9%80%E0%B8%82%E0%B8%B2%E0%B8%87%E0%B8%B9_%E0%B8%AD.%E0%B9%80%E0%B8%A1%E0%B8%B7%E0%B8%AD%E0%B8%87_%E0%B8%88.%E0%B8%A3%E0%B8%B2%E0%B8%8A%E0%B8%9A%E0%B8%B8%E0%B8%A3%E0%B8%B5_%2811%29.jpg": LOCAL_ASSETS_BASE + "/ratchaburi_haze.jpg",
    "https://upload.wikimedia.org/wikipedia/commons/thumb/9/9a/Understanding_the_%22floating_market%22_%2815801439261%29.jpg/1280px-Understanding_the_%22floating_market%22_%2815801439261%29.jpg": LOCAL_ASSETS_BASE + "/bangkok_sunny.jpg",
    "https://upload.wikimedia.org/wikipedia/commons/thumb/8/83/NationalMuseumRatchaburi1.JPG/1280px-NationalMuseumRatchaburi1.JPG": LOCAL_ASSETS_BASE + "/ratchaburi_haze.jpg",
    "https://upload.wikimedia.org/wikipedia/commons/thumb/1/14/Kaengsommaew_02.jpg/1280px-Kaengsommaew_02.jpg": LOCAL_ASSETS_BASE + "/bangkok_sunny.jpg",
    "https://upload.wikimedia.org/wikipedia/commons/thumb/2/24/From_Kean_Chandra_Hill_to_Ratchaburi_Downtown_-_panoramio.jpg/1280px-From_Kean_Chandra_Hill_to_Ratchaburi_Downtown_-_panoramio.jpg": LOCAL_ASSETS_BASE + "/ratchaburi_haze.jpg",
    // Unsplash fallbacks → map to appropriate local vibrant backgrounds
    "https://images.unsplash.com/photo-1508009603885-50cf7c579365?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/bangkok_sunny.jpg",
    "https://images.unsplash.com/photo-1583417319070-4a69db38a482?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/bangkok_sunny.jpg",
    "https://images.unsplash.com/photo-1582510003544-4d00b7f74220?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/bangkok_sunny.jpg",
    "https://images.unsplash.com/photo-1528181304800-259b08848526?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/kyoto_sunny.jpg",
    "https://images.unsplash.com/photo-1512553353614-82a7370096dc?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/kyoto_sunny.jpg",
    "https://images.unsplash.com/photo-1589394815804-964ed0be2eb5?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/kyoto_sunny.jpg",
    "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/kyoto_sunny.jpg",
    "https://images.unsplash.com/photo-1552465011-b4e21bf6e79a?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/kyoto_sunny.jpg",
    "https://images.unsplash.com/photo-1525625293386-3f8f99389edd?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/kyoto_sunny.jpg",
    "https://images.unsplash.com/photo-1506351421178-63b52a2d2562?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/kyoto_sunny.jpg",
    "https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/kyoto_sunny.jpg",
    "https://images.unsplash.com/photo-1518548419970-58e3b4079ab2?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/kyoto_sunny.jpg",
    "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/kyoto_sunny.jpg",
    "https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/kyoto_sunny.jpg",
    "https://images.unsplash.com/photo-1538485399081-7191377e8241?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/kyoto_sunny.jpg",
    "https://images.unsplash.com/photo-1517154421773-0529f29ea451?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/kyoto_sunny.jpg",
    "https://images.unsplash.com/photo-1467269204594-9661b134dd2b?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/kyoto_sunny.jpg",
    "https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/kyoto_sunny.jpg",
    "https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/kyoto_sunny.jpg",
    "https://images.unsplash.com/photo-1499856871958-5b9627545d1a?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/kyoto_sunny.jpg",
    "https://images.unsplash.com/photo-1552832230-c0197dd311b5?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/kyoto_sunny.jpg",
    "https://images.unsplash.com/photo-1531572753322-ad063cecc140?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/kyoto_sunny.jpg",
    "https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/kyoto_sunny.jpg",
    "https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/kyoto_sunny.jpg",
    "https://images.unsplash.com/photo-1518391846015-55a9cc003b25?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/kyoto_sunny.jpg",
    "https://images.unsplash.com/photo-1501594907352-04cda38ebc29?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/kyoto_sunny.jpg",
    "https://images.unsplash.com/photo-1449034446853-66c86144b0ad?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/kyoto_sunny.jpg",
    "https://images.unsplash.com/photo-1506973035872-a4ec16b8e8d9?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/kyoto_sunny.jpg",
    "https://images.unsplash.com/photo-1523482580672-f109ba8cb9be?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/kyoto_sunny.jpg",
    // Additional Unsplash fallbacks added to eliminate unmapped external URLs
    "https://images.unsplash.com/photo-1605721911519-3dfeb3be25e7?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/storm.jpg",
    "https://images.unsplash.com/photo-1534274988757-a28bf1a57c17?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/rain_skopje.jpg",
    "https://images.unsplash.com/photo-1515694346937-94d85e41e6f0?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/rain_skopje.jpg",
    "https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/snow_swiss.jpg",
    "https://images.unsplash.com/photo-1483921020237-2ff51e8e4b22?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/snow_swiss.jpg",
    "https://images.unsplash.com/photo-1487621167305-5d248087c724?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/ratchaburi_haze.jpg",
    "https://images.unsplash.com/photo-1509114397022-ed747cca3f65?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/ratchaburi_haze.jpg",
    "https://images.unsplash.com/photo-1495616811223-4d98c6e9c869?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/bangkok_sunny.jpg",
    "https://images.unsplash.com/photo-1533174072545-7a4b6ad7a6c3?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/rain_skopje.jpg",
    "https://images.unsplash.com/photo-1548839140-29a749e1cf4d?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/rain_skopje.jpg",
    "https://images.unsplash.com/photo-1595886769974-5c3e0c6b3a0d?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/kyoto_sunny.jpg",
    "https://images.unsplash.com/photo-1484762112625-56178f6f24e7?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/kyoto_sunny.jpg",
    "https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/kyoto_sunny.jpg",
    "https://images.unsplash.com/photo-1501630834273-4b5604d2ee31?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/kyoto_sunny.jpg",
    "https://images.unsplash.com/photo-1534088568595-a066f410bcda?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/kyoto_sunny.jpg",
    "https://images.unsplash.com/photo-1512081200461-a659837467df?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/kyoto_sunny.jpg",
    // Final 9 URLs from LANDMARK_WATERCOLORS / WEATHER_WATERCOLORS
    "https://images.unsplash.com/photo-1485871981521-5b1fd3805eee?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/bangkok_sunny.jpg",
    "https://images.unsplash.com/photo-1486325212027-8081e485255e?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/bangkok_sunny.jpg",
    "https://images.unsplash.com/photo-1534430480872-3498386e7856?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/rain_skopje.jpg",
    "https://images.unsplash.com/photo-1526374964631-8f8a0d3b1723?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/kyoto_sunny.jpg",
    "https://images.unsplash.com/photo-1552519507-da3b142c6e3d?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/rain_skopje.jpg",
    "https://images.unsplash.com/photo-1541014741259-de529411b96a?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/bangkok_sunny.jpg",
    "https://images.unsplash.com/photo-1511289081-d06dda19034d?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/storm.jpg",
    "https://images.unsplash.com/photo-1514895883268-4e1869623134?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/kyoto_sunny.jpg",
    "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=800&q=75": LOCAL_ASSETS_BASE + "/kyoto_sunny.jpg",
};
// Helper to get local fallback for any external URL
function getLocalFallback(externalUrl) {
    return EXTERNAL_TO_LOCAL_FALLBACK[externalUrl] || LOCAL_ASSETS_BASE + "/storm.jpg";
}
// Curated catalog with local-first approach
export const LANDMARK_WATERCOLORS = {
    // Thailand & Southeast Asia
    ratchaburi: [
        getLocalFallback("https://upload.wikimedia.org/wikipedia/commons/thumb/7/74/%E0%B9%80%E0%B8%97%E0%B8%B7%E0%B8%AD%E0%B8%81%E0%B9%80%E0%B8%82%E0%B8%B2%E0%B8%87%E0%B8%B9_%E0%B8%AD.%E0%B9%80%E0%B8%A1%E0%B8%B7%E0%B8%AD%E0%B8%87_%E0%B8%88.%E0%B8%A3%E0%B8%B2%E0%B8%8A%E0%B8%9A%E0%B8%B8%E0%B8%A3%E0%B8%B5_%2811%29.jpg/1280px-%E0%B9%80%E0%B8%97%E0%B8%B7%E0%B8%AD%E0%B8%81%E0%B9%80%E0%B8%82%E0%B8%B2%E0%B8%87%E0%B8%B9_%E0%B8%AD.%E0%B9%80%E0%B8%A1%E0%B8%B7%E0%B8%AD%E0%B8%87_%E0%B8%88.%E0%B8%A3%E0%B8%B2%E0%B8%8A%E0%B8%9A%E0%B8%B8%E0%B8%A3%E0%B8%B5_%2811%29.jpg"),
        getLocalFallback("https://upload.wikimedia.org/wikipedia/commons/thumb/9/9a/Understanding_the_%22floating_market%22_%2815801439261%29.jpg/1280px-Understanding_the_%22floating_market%22_%2815801439261%29.jpg"),
        getLocalFallback("https://upload.wikimedia.org/wikipedia/commons/thumb/8/83/NationalMuseumRatchaburi1.JPG/1280px-NationalMuseumRatchaburi1.JPG"),
        getLocalFallback("https://upload.wikimedia.org/wikipedia/commons/thumb/1/14/Kaengsommaew_02.jpg/1280px-Kaengsommaew_02.jpg"),
        getLocalFallback("https://upload.wikimedia.org/wikipedia/commons/thumb/2/24/From_Kean_Chandra_Hill_to_Ratchaburi_Downtown_-_panoramio.jpg/1280px-From_Kean_Chandra_Hill_to_Ratchaburi_Downtown_-_panoramio.jpg"),
    ],
    bangkok: [
        LOCAL_ASSETS_BASE + "/bangkok_sunny.jpg",
        getLocalFallback("https://images.unsplash.com/photo-1508009603885-50cf7c579365?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1583417319070-4a69db38a482?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1582510003544-4d00b7f74220?auto=format&fit=crop&w=800&q=75"),
    ],
    "chiang mai": [
        getLocalFallback("https://images.unsplash.com/photo-1528181304800-259b08848526?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1512553353614-82a7370096dc?auto=format&fit=crop&w=800&q=75"),
    ],
    phuket: [
        getLocalFallback("https://images.unsplash.com/photo-1589394815804-964ed0be2eb5?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=800&q=75"),
    ],
    krabi: [
        getLocalFallback("https://images.unsplash.com/photo-1589394815804-964ed0be2eb5?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1552465011-b4e21bf6e79a?auto=format&fit=crop&w=800&q=75"),
    ],
    pattaya: [
        getLocalFallback("https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1582510003544-4d00b7f74220?auto=format&fit=crop&w=800&q=75"),
    ],
    singapore: [
        getLocalFallback("https://images.unsplash.com/photo-1525625293386-3f8f99389edd?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1506351421178-63b52a2d2562?auto=format&fit=crop&w=800&q=75"),
    ],
    "kuala lumpur": [
        getLocalFallback("https://images.unsplash.com/photo-1525625293386-3f8f99389edd?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1582510003544-4d00b7f74220?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1595886769974-5c3e0c6b3a0d?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1583417319070-4a69db38a482?auto=format&fit=crop&w=800&q=75"),
    ],
    bali: [
        getLocalFallback("https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1518548419970-58e3b4079ab2?auto=format&fit=crop&w=800&q=75"),
    ],
    // East Asia
    tokyo: [
        getLocalFallback("https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=800&q=75"),
    ],
    kyoto: [
        LOCAL_ASSETS_BASE + "/kyoto_sunny.jpg",
        getLocalFallback("https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=800&q=75"),
    ],
    osaka: [
        getLocalFallback("https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=800&q=75"),
    ],
    seoul: [
        getLocalFallback("https://images.unsplash.com/photo-1538485399081-7191377e8241?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1517154421773-0529f29ea451?auto=format&fit=crop&w=800&q=75"),
    ],
    taipei: [
        getLocalFallback("https://images.unsplash.com/photo-1538485399081-7191377e8241?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=800&q=75"),
    ],
    "hong kong": [
        getLocalFallback("https://images.unsplash.com/photo-1506351421178-63b52a2d2562?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1582510003544-4d00b7f74220?auto=format&fit=crop&w=800&q=75"),
    ],
    // Europe
    london: [
        getLocalFallback("https://images.unsplash.com/photo-1467269204594-9661b134dd2b?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?auto=format&fit=crop&w=800&q=75"),
    ],
    paris: [
        getLocalFallback("https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1499856871958-5b9627545d1a?auto=format&fit=crop&w=800&q=75"),
    ],
    rome: [
        getLocalFallback("https://images.unsplash.com/photo-1552832230-c0197dd311b5?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1531572753322-ad063cecc140?auto=format&fit=crop&w=800&q=75"),
    ],
    barcelona: [
        getLocalFallback("https://images.unsplash.com/photo-1552832230-c0197dd311b5?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=800&q=75"),
    ],
    amsterdam: [
        getLocalFallback("https://images.unsplash.com/photo-1467269204594-9661b134dd2b?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?auto=format&fit=crop&w=800&q=75"),
    ],
    berlin: [
        getLocalFallback("https://images.unsplash.com/photo-1467269204594-9661b134dd2b?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=800&q=75"),
    ],
    vienna: [
        getLocalFallback("https://images.unsplash.com/photo-1467269204594-9661b134dd2b?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1552832230-c0197dd311b5?auto=format&fit=crop&w=800&q=75"),
    ],
    prague: [
        getLocalFallback("https://images.unsplash.com/photo-1467269204594-9661b134dd2b?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?auto=format&fit=crop&w=800&q=75"),
    ],
    athens: [
        getLocalFallback("https://images.unsplash.com/photo-1552832230-c0197dd311b5?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?auto=format&fit=crop&w=800&q=75"),
    ],
    skopje: [
        LOCAL_ASSETS_BASE + "/rain_skopje.jpg",
        getLocalFallback("https://images.unsplash.com/photo-1467269204594-9661b134dd2b?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?auto=format&fit=crop&w=800&q=75"),
    ],
    // Americas & Worldwide
    "new york": [
        getLocalFallback("https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1518391846015-55a9cc003b25?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1485871981521-5b1fd3805eee?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1534430480872-3498386e7856?auto=format&fit=crop&w=800&q=75"),
    ],
    "san francisco": [
        getLocalFallback("https://images.unsplash.com/photo-1501594907352-04cda38ebc29?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1449034446853-66c86144b0ad?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1512081200461-a659837467df?auto=format&fit=crop&w=800&q=75"),
    ],
    "los angeles": [
        getLocalFallback("https://images.unsplash.com/photo-1501594907352-04cda38ebc29?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1486325212027-8081e485255e?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1533174072545-7a4b6ad7a6c3?auto=format&fit=crop&w=800&q=75"),
    ],
    chicago: [
        getLocalFallback("https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1518391846015-55a9cc003b25?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1484762112625-56178f6f24e7?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1541014741259-de529411b96a?auto=format&fit=crop&w=800&q=75"),
    ],
    toronto: [
        getLocalFallback("https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1518391846015-55a9cc003b25?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1548839140-29a749e1cf4d?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1526374964631-8f8a0d3b1723?auto=format&fit=crop&w=800&q=75"),
    ],
    sydney: [
        getLocalFallback("https://images.unsplash.com/photo-1506973035872-a4ec16b8e8d9?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1523482580672-f109ba8cb9be?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1506973035872-a4ec16b8e8d9?auto=format&fit=crop&w=800&q=75"),
    ],
    melbourne: [
        getLocalFallback("https://images.unsplash.com/photo-1506973035872-a4ec16b8e8d9?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1523482580672-f109ba8cb9be?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1514895883268-4e1869623134?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1552519507-da3b142c6e3d?auto=format&fit=crop&w=800&q=75"),
    ],
};
/**
 * Friendly titles for prominent landmarks & cities.
 *
 * Keys are either an artwork URL (value is one string) or a city slug such as
 * "chiang mai" (value is a list of titles for that city). The union is spelled
 * out so no `any` is needed; `landmarkTitleFor()` narrows it to a single string
 * for callers that just need a caption.
 */
export const LANDMARK_TITLES = {
    // Direct URL titles
    "https://upload.wikimedia.org/wikipedia/commons/thumb/7/74/%E0%B9%80%E0%B8%97%E0%B8%B7%E0%B8%AD%E0%B8%81%E0%B9%80%E0%B8%82%E0%B8%B2%E0%B8%87%E0%B8%B9_%E0%B8%AD.%E0%B9%80%E0%B8%A1%E0%B8%B7%E0%B8%AD%E0%B8%87_%E0%B8%88.%E0%B8%A3%E0%B8%B2%E0%B8%8A%E0%B8%9A%E0%B8%B8%E0%B8%A3%E0%B8%B5_%2811%29.jpg/1280px-%E0%B9%80%E0%B8%97%E0%B8%B7%E0%B8%AD%E0%B8%81%E0%B9%80%E0%B8%82%E0%B8%B2%E0%B8%87%E0%B8%B9_%E0%B8%AD.%E0%B9%80%E0%B8%A1%E0%B8%B7%E0%B8%AD%E0%B8%87_%E0%B8%88.%E0%B8%A3%E0%B8%B2%E0%B8%8A%E0%B8%9A%E0%B8%B8%E0%B8%A3%E0%B8%B5_%2811%29.jpg": "Khao Ngu Stone Park (อุทยานหินเขางู)",
    "https://upload.wikimedia.org/wikipedia/commons/thumb/9/9a/Understanding_the_%22floating_market%22_%2815801439261%29.jpg/1280px-Understanding_the_%22floating_market%22_%2815801439261%29.jpg": "Damnoen Saduak Floating Market (ตลาดน้ำดำเนินสะดวก)",
    "https://upload.wikimedia.org/wikipedia/commons/thumb/8/83/NationalMuseumRatchaburi1.JPG/1280px-NationalMuseumRatchaburi1.JPG": "Ratchaburi National Museum (พิพิธภัณฑสถานแห่งชาติ ราชบุรี)",
    "https://upload.wikimedia.org/wikipedia/commons/thumb/1/14/Kaengsommaew_02.jpg/1280px-Kaengsommaew_02.jpg": "Suan Phueng Nature Garden (สวนผึ้ง)",
    "https://upload.wikimedia.org/wikipedia/commons/thumb/2/24/From_Kean_Chandra_Hill_to_Ratchaburi_Downtown_-_panoramio.jpg/1280px-From_Kean_Chandra_Hill_to_Ratchaburi_Downtown_-_panoramio.jpg": "Khao Kaen Chan Viewpoint (จุดชมวิวเขาแก่นจันทร์)",
    "/backgrounds/vibrant/bangkok_sunny.jpg": "Bangkok — Sunny Skyline",
    "/backgrounds/vibrant/kyoto_sunny.jpg": "Kyoto — Traditional Gardens",
    "/backgrounds/vibrant/rain_skopje.jpg": "Skopje — Rainy Stone Bridge",
    "/backgrounds/vibrant/snow_swiss.jpg": "Swiss Alps — Snow Vista",
    "/backgrounds/vibrant/storm.jpg": "Dramatic Atmospheric Storm",
    // City array index titles for AiGalleryModal
    ratchaburi: [
        "Khao Ngu Stone Park (อุทยานหินเขางู)",
        "Damnoen Saduak Floating Market (ตลาดน้ำดำเนินสะดวก)",
        "Ratchaburi National Museum (พิพิธภัณฑสถานแห่งชาติ)",
        "Suan Phueng Nature Garden (สวนผึ้ง)",
        "Khao Kaen Chan Viewpoint (จุดชมวิวเขาแก่นจันทร์)",
        "Baan Hatthai Ratchaburi (ศาลเจ้าพ่อหลักเมือง) — City Pillar Shrine",
    ],
    bangkok: [
        "Bangkok — Sunny Skyline",
        "Wat Arun & Chao Phraya (วัดอรุณ)",
        "Grand Palace Golden Stupa (พระบรมมหาราชวัง)",
        "Bangkok Riverfront Skyline",
        "Wat Suthat Bhaktaram (วัดสุทัศน์) — Giant Swing Temple",
        "Jim Thompson House — Traditional Teak House Museum",
        "Chinatown Yaowarat Street Food (เยาวราช)",
        "Lumpini Park Sunset (สวนลุมพินี)",
        "ICONSIAM Riverside Mall",
        "Bangkok Art & Culture Centre",
    ],
    "chiang mai": [
        "Doi Suthep Misty Mountain (ดอยสุเทพ)",
        "Lanna Ancient Temple (วัดเชียงใหม่)",
        "Wat Chedi Luang (วัดเชดิหลวง) — ruined great stupa",
        "Wat Phra Singh (วัดพระศรีวสุธาราม) — Lanna temple",
        "Elephant Nature Park — ethical elephant sanctuary",
        "Mae Sa Waterfalls (แม่สาย瀑布) — national park",
        "Nimmanhaemin Creative District (นิมมานเหมินท์)",
        "Chiang Mai Night Bazaar (ตลาดกลางคืน)",
        "Bua Thong Sticky Waterfalls (น้ำตกบัวทอง)",
        "Wat Umong Tunnel Temple (วัดอุโมงค์)",
    ],
    phuket: [
        "Patong Beach Sunset (หาดป่าตอง)",
        "Big Buddha Phuket (พระพุทธมิ่งมงคล)",
        "Old Phuket Town Sino-Portuguese (เมืองเก่าภูเก็ต)",
        "Phi Phi Islands View (หมู่เกาะพีพี)",
        "Promthep Cape Sunset (แหลมพรหมเทพ)",
        "Bangla Road Nightlife (ถนนบางลา)",
        "Kata Beach Crystal Water (หาดกะตะ)",
        "Wat Chalong Temple (วัดฉลอง)",
        "Phang Nga Bay Limestone Karsts (อ่าวพังงา)",
        "Karon Viewpoint Three Beaches (จุดชมวิวหาดกะรน)",
    ],
    krabi: [
        "Railay Beach Limestone Cliffs (หาดไรลีย์)",
        "Ao Nang Beach Sunset (หาดอ่าวนาง)",
        "Phi Phi Islands from Krabi (หมู่เกาะพีพี)",
        "Emerald Pool Hot Springs (สระมรกต)",
        "Tiger Cave Temple (วัดถ้ำเสือ)",
        "Hong Islands Lagoon (หมู่เกาะหงส์)",
        "Krabi Town Riverside (เมืองกระบี่)",
        "Klong Muang Beach (หาดคลองหมวด)",
        "Than Bok Khorani National Park (อุทยานแห่งชาติธารโบกขรณี)",
        "Ao Thalane Mangrove Kayaking (อ่าวทะเลน)",
    ],
    pattaya: [
        "Pattaya Beach View (หาดพัทยา)",
        "Sanctuary of Truth Wood Temple (ปราสาทสัจธรรม)",
        "Coral Island Koh Larn (เกาะล้าน)",
        "Walking Street Nightlife (ถนนคนเดิน)",
        "Nong Nooch Tropical Garden (สวนนงนุช)",
        "Pattaya Viewpoint (จุดชมวิวพัทยา)",
        "Jomtien Beach Sunrise (หาดโจมเทียน)",
        "Art in Paradise 3D Museum",
        "Million Years Stone Park (อุทยานหินล้านปี)",
        "Tiffany's Show Pattaya",
    ],
    singapore: [
        "Marina Bay Sands SkyPark (มารีนา เบย์ แซนด์ส)",
        "Gardens by the Bay Supertrees (สวนเหยื่อทะเล)",
        "Merlion Park Statue (เมอร์ไลออน)",
        "Singapore Botanic Gardens (สวนพฤกษศาสตร์)",
        "Chinatown Heritage (จีนทาวน์)",
        "Little India Colorful Streets (ลิตเติล อินเดีย)",
        "Sentosa Island Beaches (เซ็นโตซ่า)",
        "Hawker Center Food Culture (ฮอคเกอร์ เซ็นเตอร์)",
        "Orchard Road Shopping (ออร์ชาร์ด โรด)",
        "Clarke Quay Riverside Nightlife (คลาร์ก ควาย)",
    ],
    "kuala lumpur": [
        "Petronas Twin Towers (ทาวเวอร์ ทวินส์)",
        "Batu Caves Temple (gua Batu)",
        "Merdeka Square Colonial (ดาตาран เมอร์เดก้า)",
        "KL Tower View (เคแอล ทาวเวอร์)",
        "Thean Hou Temple (โรงฉลองเถ่าหลวง)",
        "Central Market Arts (ปาสาตรากลาง)",
        "Chinatown Petaling Street (ถนนเพตาลิง)",
        "Lake Gardens Bird Park (สวนนกเลก การ์เดนส์)",
        "Bukit Bintang Shopping (บูกิต บินตัง)",
        "National Mosque Architecture (มัสยิด 네가รา)",
    ],
    bali: [
        "Ubud Rice Terraces (ทุ่งข้าวอูบูด)",
        "Tanah Lot Sea Temple (พระราชวังตะนะ ล็อต)",
        "Uluwatu Cliff Temple (วัดอูลุวาตู)",
        "Mount Batur Sunrise Volcano (กุนตุง บาตูร)",
        "Seminyak Beach Clubs (เซมิเนียก)",
        "Tegallalang Rice Terraces (ทุ่งข้าวเตงกาลลอง)",
        "Sacred Monkey Forest (ป่าลิงศักดิ์สิทธิ์)",
        "Nusa Penida Kelingking Beach (นูซ่า เพนิดา)",
        "Tirta Empul Holy Spring (ตีรตา เอมพูล)",
        "Canggu Surf Culture (จังกู)",
    ],
    hanoi: [
        "Hoan Kiem Lake Turtle Tower (หอคอยเต่า)",
        "Old Quarter 36 Streets (เขตเก่า 36 ถนน)",
        "Temple of Literature (วัดวรรณมิตร)",
        "Ho Chi Minh Mausoleum (สุสานโฮจิมิน)",
        "West Lake Sunset (ทะเลสาบเวสต์)",
        "Train Street Cafe (ถนนรถไฟ)",
        "One Pillar Pagoda (โป๊กนั่งค้ำ)",
        "Vietnam Museum of Ethnology (พิพิธภัณฑ์ชาติพันธุ์)",
        "Long Bien Bridge (สะพานลองบี้เอ็น)",
        "Bat Trang Ceramic Village (หมู่บ้านเซรามิก)",
    ],
    tokyo: [
        "Shibuya Crossing Scramble (ชิบูยะ ครอสซิ่ง)",
        "Mount Fuji View from Tokyo (มานฟูจิ)",
        "Senso-ji Temple Asakusa (เซ็นโซจิ)",
        "Tokyo Tower Night Lights (โตเกียว ทาวเวอร์)",
        "Meiji Shrine Forest (เมจิ ชไรน)",
        "Shinjuku Neon Nightlife (ชินจูคุ)",
        "Imperial Palace Gardens (พระราชวังโตเกียว)",
        "Akihabara Electric Town (อากิฮาบาระ)",
        "Tsukiji Outer Market (ตลาดอากาชิ)",
        "Odaiba Rainbow Bridge (ออดายบะ)",
    ],
    kyoto: [
        "Kinkaku-ji Golden Pavilion (กินคาคุจิ)",
        "Fushimi Inari Torii Gates (ฟูชิมิ อินาริ)",
        "Arashiyama Bamboo Grove (อาราชิยามะ)",
        "Gion Geisha District (จิยอน)",
        "Kiyomizu-dera Temple (คิโยมิซุเดะระ)",
        "Philosopher's Path Cherry Blossoms (ทางของนักปรัชญา)",
        "Nijo Castle Shogun Palace (นิโจโจ)",
        "Nishiki Market Kitchen (ตลาดนิชิกิ)",
        "Ryoan-ji Zen Rock Garden (ริโอนจิ)",
        "Byodo-in Phoenix Hall (บิโยโดอิน)",
    ],
    osaka: [
        "Dotonbori Canal Night (ดอตงโบริ)",
        "Osaka Castle Park (โจสะกะโจ)",
        "Umeda Sky Building (อูเมดะ สกายบิลดิ่ง)",
        "Kuromon Ichiba Market (กุโรมอน อิจิบะ)",
        "Shinsekai Retro District (ชินเซคาย)",
        "Universal Studios Japan (ยูนิเวอร์ซัล สตูดิโอ)",
        "Sumiyoshi Taisha Shrine (สุมิโยชิ ไทชะ)",
        "Tennoji Zoo Park (เทนโนจิ โซ)",
        "Namba Yasaka Shrine (นัมบะ ยาซากะ)",
        "Abeno Harukas Tallest (อาเบโน ฮารุกาส)",
    ],
    seoul: [
        "Gyeongbokgung Palace (gyeongbokgung)",
        "Bukchon Hanok Village (북촌한옥마을)",
        "N Seoul Tower Namsan (엔서울타워)",
        "Myeongdong Shopping (명동)",
        "Hongdae Youth Culture (홍대)",
        "Changdeokgung Secret Garden (창덕궁후원)",
        "Dongdaemun Design Plaza (동대문디자인플라자)",
        "Insadong Traditional Street (인사동)",
        "Cheonggyecheon Stream (청계천)",
        "Lotte World Tower (롯데월드타워)",
    ],
    taipei: [
        "Taipei 101 Observatory (台北101)",
        "Chiang Kai-shek Memorial (中正紀念堂)",
        "Longshan Temple (龍山寺)",
        "Shilin Night Market (士林夜市)",
        "Elephant Mountain Hike (象山)",
        "Jiufen Old Street (九份老街)",
        "National Palace Museum (國立故宮博物院)",
        "Ximending Shopping (西門町)",
        "Beitou Hot Springs (北投溫泉)",
        "Yangmingshan National Park (陽明山國家公園)",
    ],
    "hong kong": [
        "Victoria Peak Tram (維多利亞山)",
        "Star Ferry Victoria Harbour (天星小輪)",
        "Tian Tan Buddha Po Lin (天壇大佛)",
        "Mong Kok Neon Streets (旺角)",
        "Temple Street Night Market (廟街夜市)",
        "Lantau Island Cable Car (昂坪360)",
        "Central Skyscrapers (中環)",
        "Repulse Bay Beach (淺水灣)",
        "Wong Tai Sin Temple (黃大仙祠)",
        "Tai O Fishing Village (大澳漁村)",
    ],
    london: [
        "Big Ben & Parliament (บิ๊ก เบน)",
        "Tower Bridge Thames (ทาวเวอร์บริดจ์)",
        "Buckingham Palace Guards (บัคกิงแฮมแพแลส)",
        "London Eye River View (ลอนดอน ไอ)",
        "Westminster Abbey Gothic (เวสต์มินสเตอร์แอ็บบี้)",
        "Camden Market Alternative (คาเมน มาร์เก็ต)",
        "Covent Garden Piazza (โคเวนท์ การ์เดน)",
        "Hyde Park Serpentine (ไฮด์ ปาร์ค)",
        "Tate Modern Turbine Hall (เทท มอเดิร์น)",
        "Borough Market Food (บอโร่ มาร์เก็ต)",
    ],
    paris: [
        "Eiffel Tower Sparkle (ไอเฟล ทาวเวอร์)",
        "Louvre Pyramid Glass (ลูฟร์ พีระมิด)",
        "Notre-Dame Cathedral (นอทร์ดาม)",
        "Montmartre Sacré-Cœur (มองมาร์ทร์)",
        "Champs-Élysées Arc Triomphe (แชมป์เซลิเซอ)",
        "Seine River Cruise (แม่น้ำเซน)",
        "Versailles Palace Gardens (วอร์แซย์)",
        "Le Marais Historic (ลอ มาเร)",
        "Latin Quarter Bookshops (ลาติน ควอเตอร์)",
        "Père Lachaise Cemetery (เพร์ ลาเชส)",
    ],
    rome: [
        "Colosseum Ancient Arena (โคลอสเซียม)",
        "Vatican St. Peter's Basilica (วาซิการ)",
        "Trevi Fountain Coins (ทรีวิ ฟาวน์เทน)",
        "Pantheon Dome Oculus (พานเทียง)",
        "Spanish Steps Piazza (สเปนิช สเตปส์)",
        "Roman Forum Ruins (โรมัน ฟอรั่ม)",
        "Piazza Navona Fountains (เพียซซ่า นาวอนา)",
        "Trastevere Cobblestone (ทราสเตเวเร)",
        "Villa Borghese Gardens (วิลล่า บอร์เกส)",
        "Castel Sant'Angelo Bridge (คาสเทล แซน แองเจโล)",
    ],
    barcelona: [
        "Sagrada Familia Spires (ซากราดา ฟาเมเลีย)",
        "Park Güell Mosaics (ปาร์ค กueel)",
        "Las Ramblas Boulevard (ลาส รัมแบลส)",
        "Gothic Quarter Medieval (ควอเตอร์ โกธิก)",
        "Casa Batlló Dragon Roof (คาซ่า บัตลอ)",
        "Camp Nou Stadium (แคมป์ นู)",
        "Barceloneta Beach (บาร์เซโลเนตา)",
        "Montjuïc Magic Fountain (มองจูอิค)",
        "El Born Cultural (เอล บอร์น)",
        "Tibidabo Amusement Park (ทิบิดาโบ)",
    ],
    amsterdam: [
        "Canal Ring UNESCO (แคนอล ริง)",
        "Anne Frank House (แอน فرانค์)",
        "Rijksmuseum Night Watch (ริคส์มิวเซียม)",
        "Van Gogh Museum (วาน โก๊ะ)",
        "Jordaan District (จอร์ดาน)",
        "Red Light District (เรด ไลท์)",
        "Vondelpark Cycling (фонเดลปาร์ค)",
        "Dam Square Palace (ดัม สแควร์)",
        "Heineken Experience (ไฮเนเคน)",
        "Albert Cuyp Market (แอลเบิร์ต คุยป์)",
    ],
    berlin: [
        "Brandenburg Gate (บรันเดนบูร์ก เกท)",
        "Reichstag Dome (ไร히์สตาค์)",
        "Berlin Wall East Side (เบอร์ลิน วอลล์)",
        "Museum Island UNESCO (มิวเซียม ไอแลนด์)",
        "Alexanderplatz TV Tower (อเล็กซานเดอร์พลัทซ์)",
        "Checkpoint Charlie (เช็คพอยต์ ชาร์ลี)",
        "Tiergarten Park (ทีร์การ์เท็น)",
        "Potsdamer Platz Modern (พอทส์ดามเมอร์ พลัทซ์)",
        "Charlottenburg Palace (ชาร์ลอตเธนเบิร์ก)",
        "Kreuzberg Street Art (ครอยซ์เบิร์ก)",
    ],
    vienna: [
        "Schönbrunn Palace Gardens (ชอนบรุนน์)",
        "St. Stephen's Cathedral (เซนต์ สตีเฟนส์)",
        "Hofburg Imperial Palace (ฮอฟบูร์ก)",
        "Belvedere Klimt Kiss (เบลเวเดเร่)",
        "Prater Ferris Wheel (พราเตอร์)",
        "Vienna State Opera (วีน่า สเตท โอเปร่า)",
        "Naschmarkt Food (นาซมาร์คเก็ต)",
        "Kunsthistorisches Museum (คอนสติอริชิช)",
        "Stadtpark Strauss (สตัดปาร์ค)",
        "Danube Tower View (ดอนาอ์ ทาวเวอร์)",
    ],
    prague: [
        "Charles Bridge Statues (ชาร์ลสบริดจ์)",
        "Prague Castle Complex (ปรากองปราเก)",
        "Old Town Square Clock (โอลด์ทาวน์ สแควร์)",
        "Astronomical Clock Orloj (อัสตรอนอมิคอล คล็อก)",
        "Jewish Quarter Josefov (ยูดี้ช ควอเตอร์)",
        "Petrin Hill Tower (เพตริน ฮิลล์)",
        "Vltava River Cruise (แม่น้ำวลตาวา)",
        "Dancing House Fred Ginger (ดานซิ่ง เฮาส์)",
        "Strahov Monastery Library (สตราฮอฟ)",
        "Lennon Wall Graffiti (เลน่น วอลล์)",
    ],
    athens: [
        "Acropolis Parthenon (อักรอโพลิส)",
        "Plaka Old Neighborhood (พลากา)",
        "Ancient Agora Ruins (เอนเซียน อะกอร่า)",
        "Syntagma Square Guards (ซินทากม่า)",
        "Temple of Olympian Zeus (เทมเพิล ออฟ ซีอัส)",
        "Panathenaic Stadium (พานาเธไนค สเตเดียม)",
        "Monastiraki Flea Market (โมนาสติราคี)",
        "Lycabettus Hill Sunset (ลิคาเบตตัส)",
        "National Archaeological Museum (พิพิธภัณฑ์โบราณ)",
        "Cape Sounion Poseidon (เคป ซูเนี่ยน)",
    ],
    skopje: [
        "Stone Bridge Ottoman (สะพานหิน)",
        "Warrior on Horseback Statue (ผู้สู้บนม้า)",
        "Old Bazaar Ottoman (โอลด์ บาซาร์)",
        "Kale Fortress Walls (เคล ฟอร์ตรส)",
        "Macedonia Square Fountain (มาซิโดเนีย สแควร์)",
        "Mother Teresa Memorial (มอธเธอร์ เทเรซ่า)",
        "Matka Canyon Kayaking (มัทกา แคนยอน)",
        "Vodno Mountain Cross (วอดโน มาน์ท์เทน)",
        "Archaeological Museum (พิพิธภัณฑ์โบราณคดี)",
        "City Park Lake (ซิตี้ ปาร์ค เลก)",
    ],
    "new york": [
        "Statue of Liberty Harbor (สเตจออฟ ลิเบอร์ตี้)",
        "Central Park Manhattan (เซ็นทรัล ปาร์ค)",
        "Times Square Neon (ไทม์ส สแควร์)",
        "Empire State Building (เอ็มไพร์ สเตท)",
        "Brooklyn Bridge Walk (บรูคลินบริดจ์)",
        "9/11 Memorial Pools (9/11 เมมโมเรียล)",
        "High Line Elevated Park (ไฮไลน์)",
        "Metropolitan Museum Art (เมทโทรปอลิทัน)",
        "Grand Central Terminal (กรานด์ เซ็นทรัล)",
        "Broadway Theater District (บรอดเวย์)",
    ],
    "san francisco": [
        "Golden Gate Bridge Fog (โกลเดน เกท)",
        "Alcatraz Island Prison (อัลคาทราซ)",
        "Fisherman's Wharf Pier (ฟิชเชอร์แม่น วอร์ฟ)",
        "Lombard Street Crooked (ลอมบาร์ด สตรีท)",
        "Painted Ladies Victorian (เพนท์ท์เลดี้)",
        "Chinatown Gate (ไชนาทาวน์ เกท)",
        "Cable Car Powell Street (เคเบิ้ล คาร์)",
        "Twin Peaks View (ทวิน พีคส์)",
        "Palace of Fine Arts (พาแลส ออฟ ไฟนด์ อาร์ท)",
        "Muir Woods Redwoods (มิวอร์ วูดส์)",
    ],
    "los angeles": [
        "Hollywood Sign Hills (ฮอลลีวูด ไซน์)",
        "Santa Monica Pier (ซานตา โมนิกา)",
        "Griffith Observatory View (กริฟฟิธ ออบเซอร์เวทอรี)",
        "Venice Beach Boardwalk (เวนิส บีช)",
        "Beverly Hills Rodeo Drive (เบเวอร์ลี ฮิลล์ส)",
        "Getty Center Art (เก็ตตี้ เซ็นเตอร์)",
        "Downtown LA Skyline (ดาวน์ทาวน์ แอลเอ)",
        "Universal Studios Hollywood (ยูนิเวอร์ซัล สตูดิโอ)",
        "Malibu Beach Coast (มาลิบู บีช)",
        "LACMA Urban Light (แอลซีเอ็มเอ)",
    ],
    chicago: [
        "Willis Tower Skydeck (วิลลิส ทาวเวอร์)",
        "Millennium Park Bean (มิลเลนเนียม ปาร์ค)",
        "Navy Pier Ferris Wheel (เนวี้ พีเออร์)",
        "Art Institute Lions (อาร์ท อินสติتيวท์)",
        "Chicago River Architecture (ชิคาโก ริเวอร์)",
        "Magnificent Mile Shopping (แมกนิฟิเซนต์ ไมล์)",
        "Lincoln Park Zoo (ลิงคอล์น ปาร์ค)",
        "Wrigley Field Baseball (ริกเลย์ ฟิลด์)",
        "360 CHICAGO Observatory (360 ชิคาโก)",
        "Garfield Park Conservatory (การ์ฟิลด์ ปาร์ค)",
    ],
    toronto: [
        "CN Tower EdgeWalk (ซีเอ็น ทาวเวอร์)",
        "Niagara Falls Day Trip (니아가라 폭포)",
        "Royal Ontario Museum (โรยัล ออนแทรีโอ)",
        "Distillery District Cobblestone (ดิสทิลเลอรี่ ดิสทริกต์)",
        "St. Lawrence Market (เซนต์ ลอเรนซ์)",
        "High Park Cherry Blossoms (ไฮ ปาร์ค)",
        "Kensington Market Vintage (เคนซิงตัน มาร์เก็ต)",
        "Toronto Islands Ferry (ทอโรนโต ไอแลนด์)",
        "Casa Loma Castle (คาซ่า โลมา)",
        "Graffiti Alley Art (กราฟฟิทตี้ แอลลีย์)",
    ],
    sydney: [
        "Sydney Opera House Sails (ซิดนีย์ โอเพร่า)",
        "Harbour Bridge Climb (ฮาร์เบอร์บริดจ์)",
        "Bondi Beach Surf (บอนได บีช)",
        "The Rocks Historic (เดอะ ร็อกส์)",
        "Royal Botanic Garden (โรยัล โบแทนิก)",
        "Manly Ferry Scenic (แมนลีย์ เฟอร์รี่)",
        "Darling Harbour Night (ดาร์ลิง ฮาร์เบอร์)",
        "Taronga Zoo Animals (ทาโรงกา ซู)",
        "Blue Mountains Day Trip (บลู มานท์เทนส์)",
        "Queen Victoria Building (ควีน วิกตอเรีย)",
    ],
    melbourne: [
        "Federation Square Modern (เฟดเดอเรชัน สแควร์)",
        "Royal Botanic Gardens (โรยัล โบแทนิก)",
        "Hosier Lane Street Art (ฮอสิเออร์ เลน)",
        "Queen Victoria Market (ควีน วิกตอเรีย มาร์เก็ต)",
        "St. Paul's Cathedral (เซนต์ พอลส์ แคธีดรัล)",
        "National Gallery Victoria (เนชั่นนอล แกลเลอรี่)",
        "Brighton Beach Boxes (ไบรทัน บีช)",
        "Great Ocean Road Trip (กรีท โอเชียน โรด)",
        "Melbourne Cricket Ground (เมลเบิร์น คริกเก็ต)",
        "Laneway Coffee Culture (เลนเวย์ คอฟฟี่)",
    ],
};
/**
 * Narrow a LANDMARK_TITLES entry to a single caption. City slugs hold a list of
 * titles; an artwork URL holds one. Returns undefined when nothing matches so
 * callers can supply their own fallback.
 */
export function landmarkTitleFor(key) {
    const entry = LANDMARK_TITLES[key];
    if (Array.isArray(entry))
        return entry[0];
    return entry;
}
// ============================================================================
// 2. WEATHER CONDITION ARTWORKS
// ============================================================================
// Updated with local-first approach: primary local assets, external URLs as fallbacks
export const WEATHER_WATERCOLORS = {
    thunderstorm: [
        LOCAL_ASSETS_BASE + "/storm.jpg",
        getLocalFallback("https://images.unsplash.com/photo-1605721911519-3dfeb3be25e7?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1511289081-d06dda19034d?auto=format&fit=crop&w=800&q=75"),
    ],
    rain: [
        LOCAL_ASSETS_BASE + "/rain_skopje.jpg",
        getLocalFallback("https://images.unsplash.com/photo-1534274988757-a28bf1a57c17?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1515694346937-94d85e41e6f0?auto=format&fit=crop&w=800&q=75"),
    ],
    snow: [
        LOCAL_ASSETS_BASE + "/snow_swiss.jpg",
        getLocalFallback("https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1483921020237-2ff51e8e4b22?auto=format&fit=crop&w=800&q=75"),
    ],
    fog: [
        LOCAL_ASSETS_BASE + "/ratchaburi_haze.jpg",
        getLocalFallback("https://images.unsplash.com/photo-1487621167305-5d248087c724?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1509114397022-ed747cca3f65?auto=format&fit=crop&w=800&q=75"),
    ],
    clear: [
        LOCAL_ASSETS_BASE + "/bangkok_sunny.jpg",
        getLocalFallback("https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1495616811223-4d98c6e9c869?auto=format&fit=crop&w=800&q=75"),
    ],
    clouds: [
        LOCAL_ASSETS_BASE + "/kyoto_sunny.jpg",
        getLocalFallback("https://images.unsplash.com/photo-1534088568595-a066f410bcda?auto=format&fit=crop&w=800&q=75"),
        getLocalFallback("https://images.unsplash.com/photo-1501630834273-4b5604d2ee31?auto=format&fit=crop&w=800&q=75"),
    ],
};
// Regional townscape fallback (local-first)
export function getRegionalArtwork(city, country) {
    const text = `${city} ${country || ""}`.toLowerCase();
    // Each region gets distinct local artwork so the fallback isn't identical everywhere
    if (/thailand|vietnam|laos|cambodia|indonesia|malaysia|philippines|myanmar|siam/.test(text)) {
        return [LOCAL_ASSETS_BASE + "/bangkok_sunny.jpg", LOCAL_ASSETS_BASE + "/kyoto_sunny.jpg"];
    }
    if (/japan|korea|taiwan|china/.test(text)) {
        return [LOCAL_ASSETS_BASE + "/kyoto_sunny.jpg", LOCAL_ASSETS_BASE + "/bangkok_sunny.jpg"];
    }
    if (/france|italy|germany|spain|uk|england|britain|europe|austria|switzerland|macedonia|greece/.test(text)) {
        return [LOCAL_ASSETS_BASE + "/bangkok_sunny.jpg", LOCAL_ASSETS_BASE + "/rain_skopje.jpg"];
    }
    if (/australia|new zealand/.test(text)) {
        return [LOCAL_ASSETS_BASE + "/kyoto_sunny.jpg", LOCAL_ASSETS_BASE + "/snow_swiss.jpg"];
    }
    if (/united states|canada|mexico|america/.test(text)) {
        return [LOCAL_ASSETS_BASE + "/rain_skopje.jpg", LOCAL_ASSETS_BASE + "/snow_swiss.jpg"];
    }
    if (/south america|brazil|argentina|chile|colombia|peru/.test(text)) {
        return [LOCAL_ASSETS_BASE + "/bangkok_sunny.jpg", LOCAL_ASSETS_BASE + "/rain_skopje.jpg"];
    }
    if (/africa|egypt|south africa|kenya|morocco/.test(text)) {
        return [LOCAL_ASSETS_BASE + "/bangkok_sunny.jpg", LOCAL_ASSETS_BASE + "/storm.jpg"];
    }
    if (/middle east|arab|dubai|uae|qatar|saudi|oman/.test(text)) {
        return [LOCAL_ASSETS_BASE + "/bangkok_sunny.jpg", LOCAL_ASSETS_BASE + "/storm.jpg"];
    }
    return [LOCAL_ASSETS_BASE + "/bangkok_sunny.jpg", LOCAL_ASSETS_BASE + "/kyoto_sunny.jpg"];
}
// In-memory cache for instant switching during the active session
const loadedImageCache = new Set();
// Preload helper with referrer policy to prevent CDN blocks
export function preloadImage(url, timeoutMs = 8000) {
    if (typeof window === "undefined" || !url)
        return Promise.resolve(false);
    if (loadedImageCache.has(url))
        return Promise.resolve(true);
    return new Promise((resolve) => {
        let resolved = false;
        const img = new Image();
        img.referrerPolicy = "no-referrer";
        const timer = setTimeout(() => {
            if (!resolved) {
                resolved = true;
                resolve(false);
            }
        }, timeoutMs);
        img.onload = () => {
            if (!resolved) {
                resolved = true;
                clearTimeout(timer);
                loadedImageCache.add(url);
                resolve(true);
            }
        };
        img.onerror = () => {
            if (!resolved) {
                resolved = true;
                clearTimeout(timer);
                resolve(false);
            }
        };
        img.src = url;
    });
}
// Instant atmospheric CSS gradients (0ms load time)
export function getInstantBackground(weatherCodeOrIcon) {
    const code = Number(weatherCodeOrIcon);
    if (code >= 95) {
        return "linear-gradient(135deg, #1d1238 0%, #171d3d 50%, #0d1e2e 100%)";
    }
    if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
        return "linear-gradient(135deg, #0f2838 0%, #15384d 50%, #1a4a5e 100%)";
    }
    if (code >= 71 && code <= 77) {
        return "linear-gradient(135deg, #1e293b 0%, #334155 50%, #475569 100%)";
    }
    if (code === 45 || code === 48) {
        return "linear-gradient(135deg, #2b363c 0%, #3f4c54 50%, #5a6b75 100%)";
    }
    if (code === 0 || code === 1) {
        return "linear-gradient(135deg, #1a3c61 0%, #2563eb 50%, #c2691e 100%)";
    }
    if (code >= 2 && code <= 3) {
        return "linear-gradient(135deg, #1e2631 0%, #2d3b4b 50%, #3e4f61 100%)";
    }
    return "linear-gradient(135deg, #131c26 0%, #1e2c3c 50%, #2f3e50 100%)";
}
// ============================================================================
// 3. LIVE WIKIPEDIA LANDMARK LOOKUP (Client-Side, Free, Covers All Locations)
// ============================================================================
export async function scanWikipediaLandmarks(lat, lon, cityName) {
    if (typeof window === "undefined" || !lat || !lon)
        return [];
    const cacheKey = `weather:wiki-art:${cityName.toLowerCase().trim()}`;
    // readImageRefArray parses, checks every element is a safe image reference and
    // returns [] for anything malformed. The old code returned the parsed array
    // whatever it contained, straight to <img src>.
    const cached = readImageRefArray(cacheKey, 15, "scanWikipediaLandmarks:cache");
    if (cached.length > 0)
        return cached;
    try {
        const geoUrl = `https://en.wikipedia.org/w/api.php?action=query&list=geosearch&gsradius=15000&gscoord=${lat}|${lon}&gslimit=15&format=json&origin=*`;
        const geoRes = await fetch(geoUrl, { signal: AbortSignal.timeout(5000) });
        if (!geoRes.ok)
            return [];
        const geoData = await geoRes.json();
        const pages = geoData?.query?.geosearch;
        if (!Array.isArray(pages) || pages.length === 0)
            return [];
        const positiveWords = /wat|temple|palace|cathedral|church|basilica|castle|fort|tower|bridge|monument|museum|park|sanctuary|pagoda|shrine|ruins|historical|waterfall|mountain|peak|viewpoint|plaza|square/i;
        const negativeWords = /station|railway|hospital|clinic|highway|school|college|university|airport|cemetery|substation|office|district|constituency|company|factory|jail|prison/i;
        const ranked = pages
            .filter((p) => !negativeWords.test(p.title))
            .sort((a, b) => {
            const aScore = positiveWords.test(a.title) ? 2 : 1;
            const bScore = positiveWords.test(b.title) ? 2 : 1;
            return bScore - aScore;
        })
            .slice(0, 5);
        if (ranked.length === 0)
            return [];
        const titles = ranked.map((p) => encodeURIComponent(p.title)).join("|");
        const imgUrl = `https://en.wikipedia.org/w/api.php?action=query&titles=${titles}&prop=pageimages&pithumbsize=800&format=json&origin=*`;
        const imgRes = await fetch(imgUrl, { signal: AbortSignal.timeout(5000) });
        if (!imgRes.ok)
            return [];
        const imgData = await imgRes.json();
        const imgPages = imgData?.query?.pages;
        const imageUrls = [];
        if (imgPages) {
            for (const key of Object.keys(imgPages)) {
                const source = imgPages[key]?.thumbnail?.source;
                if (typeof source !== "string")
                    continue;
                // The Wikipedia API still returns a few http:// thumbnails, which the CSP's
                // img-src (https only) used to block - a silently broken image. Upgrading
                // here instead of storing the http:// copy means the cached value is valid
                // on its own terms, not only once the browser rewrites it.
                const candidate = source.startsWith("http://")
                    ? `https://${source.slice("http://".length)}`
                    : source;
                if (isSafeImageRef(candidate))
                    imageUrls.push(candidate.trim());
            }
        }
        if (imageUrls.length > 0) {
            try {
                localStorage.setItem(cacheKey, JSON.stringify(imageUrls));
            }
            catch {
                /* intentionally ignored */
            }
            return imageUrls;
        }
    }
    catch {
        /* intentionally ignored */
    }
    return [];
}
// Client-side Custom User Photo Storage
export function getSavedUserPhoto(cityName) {
    if (!cityName)
        return null;
    // The value is rendered as a background image, so it is checked on the way out
    // as well as on the way in - storage on a device is not a trusted writer.
    return readImageRef(`weather:custom-bg:${cityName.toLowerCase().trim()}`, "getSavedUserPhoto");
}
export function saveUserPhoto(cityName, dataUrl) {
    if (typeof window === "undefined" || !cityName)
        return false;
    // compressImageFile() produces a data:image/... URL from canvas. Anything else
    // is not something this function should be persisting.
    if (!isSafeImageRef(dataUrl))
        return false;
    try {
        localStorage.setItem(`weather:custom-bg:${cityName.toLowerCase().trim()}`, dataUrl.trim());
        return true;
    }
    catch {
        return false;
    }
}
export function clearUserPhoto(cityName) {
    if (typeof window === "undefined" || !cityName)
        return;
    try {
        localStorage.removeItem(`weather:custom-bg:${cityName.toLowerCase().trim()}`);
    }
    catch {
        /* intentionally ignored */
    }
}
// Canvas-based image compression
export function compressImageFile(file, maxDim = 1200, quality = 0.82) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                let width = img.width;
                let height = img.height;
                if (width > height) {
                    if (width > maxDim) {
                        height = Math.round((height * maxDim) / width);
                        width = maxDim;
                    }
                }
                else {
                    if (height > maxDim) {
                        width = Math.round((width * maxDim) / height);
                        height = maxDim;
                    }
                }
                const canvas = document.createElement("canvas");
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext("2d");
                if (!ctx) {
                    reject(new Error("Canvas context unavailable"));
                    return;
                }
                ctx.drawImage(img, 0, 0, width, height);
                const compressedDataUrl = canvas.toDataURL("image/jpeg", quality);
                resolve(compressedDataUrl);
            };
            img.onerror = reject;
            img.src = e.target?.result;
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}
// ============================================================================
// 4. RETRIEVE ALL AVAILABLE ARTWORKS (Curated + Wikipedia + Weather + Regional)
// ============================================================================
export function getAllAvailableArtworks(cityName, weatherCode = 0, weatherDesc = "clear", country, _lat, _lon) {
    const cityKey = (cityName || "").toLowerCase().trim();
    const descKey = (typeof weatherDesc === "string" ? weatherDesc : "").toLowerCase();
    const code = Number(weatherCode) || 0;
    const list = [];
    // 1. Check curated catalog matches (Authentic city landmarks first)
    for (const [name, urls] of Object.entries(LANDMARK_WATERCOLORS)) {
        if (cityKey.includes(name)) {
            list.push(...urls);
            break;
        }
    }
    // 2. Check cached Wikipedia scanned landmarks
    {
        const cachedWiki = readImageRefArray(`weather:wiki-art:${cityKey}`, 15, "getCityArtworks:wikiCache");
        if (cachedWiki.length > 0)
            list.push(...cachedWiki);
    }
    // 3. Weather condition artworks
    if (code >= 95 || descKey.includes("thunder") || descKey.includes("storm")) {
        list.push(...WEATHER_WATERCOLORS.thunderstorm);
    }
    else if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || descKey.includes("rain")) {
        list.push(...WEATHER_WATERCOLORS.rain);
    }
    else if ((code >= 71 && code <= 77) || descKey.includes("snow")) {
        list.push(...WEATHER_WATERCOLORS.snow);
    }
    else if (code === 45 || code === 48 || descKey.includes("fog") || descKey.includes("mist")) {
        list.push(...WEATHER_WATERCOLORS.fog);
    }
    else if (code === 0 || code === 1) {
        list.push(...WEATHER_WATERCOLORS.clear);
    }
    else if (code >= 2 && code <= 3) {
        list.push(...WEATHER_WATERCOLORS.clouds);
    }
    // 4. Regional townscape artworks
    list.push(...getRegionalArtwork(cityName, country));
    // Deduplicate preserving priority order
    return Array.from(new Set(list));
}
// User-chosen AI art persistence
// (This is the per-city "use this artwork" preference, not the gallery data
// source - LANDMARK_WATERCOLORS / WEATHER_WATERCOLORS are untouched.)
export function getSavedCustomArtChoice(cityName) {
    if (!cityName)
        return null;
    return readImageRef(`weather:custom-art:${cityName.toLowerCase().trim()}`, "getSavedCustomArtChoice");
}
export function saveCustomArtChoice(cityName, url) {
    if (typeof window === "undefined" || !cityName)
        return;
    if (!isSafeImageRef(url))
        return;
    try {
        localStorage.setItem(`weather:custom-art:${cityName.toLowerCase().trim()}`, url.trim());
    }
    catch {
        /* intentionally ignored */
    }
}
// ============================================================================
// 5. HYBRID CITY WEATHER BACKGROUND RESOLVER
// ============================================================================
export async function getCityWeatherBackground(city, weatherDesc, weatherCode, _temp, onGenerated, country, lat, lon) {
    const fallbackGradient = getInstantBackground(weatherCode);
    // 1. Check if user uploaded their own photo
    const userPhoto = getSavedUserPhoto(city);
    if (userPhoto) {
        return { initialBg: userPhoto, isAi: true };
    }
    // 2. Check if user previously chose a specific art piece
    const savedArtChoice = getSavedCustomArtChoice(city);
    if (savedArtChoice) {
        preloadImage(savedArtChoice, 6000).then((ok) => {
            if (ok && onGenerated)
                onGenerated(savedArtChoice);
        });
        return {
            initialBg: loadedImageCache.has(savedArtChoice) ? savedArtChoice : fallbackGradient,
            isAi: loadedImageCache.has(savedArtChoice),
        };
    }
    // 3. Check curated catalog
    const artOptions = getAllAvailableArtworks(city, weatherCode, weatherDesc, country, lat, lon);
    const targetArtwork = artOptions[0] || "";
    if (targetArtwork) {
        preloadImage(targetArtwork, 6000).then((ok) => {
            if (ok && onGenerated)
                onGenerated(targetArtwork);
        });
        return {
            initialBg: loadedImageCache.has(targetArtwork) ? targetArtwork : fallbackGradient,
            isAi: loadedImageCache.has(targetArtwork),
        };
    }
    // 4. Live Wikipedia Landmark Lookup (runs if coordinates are available)
    if (lat && lon) {
        scanWikipediaLandmarks(lat, lon, city).then((wikiUrls) => {
            const firstWiki = wikiUrls[0];
            if (firstWiki) {
                preloadImage(firstWiki, 6000).then((ok) => {
                    if (ok && onGenerated)
                        onGenerated(firstWiki);
                });
            }
        });
    }
    return { initialBg: fallbackGradient, isAi: false };
}
