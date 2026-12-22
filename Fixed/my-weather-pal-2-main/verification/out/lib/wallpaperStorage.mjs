// src/lib/wallpaperStorage.ts
// Native IndexedDB Storage for My Weather Pal Gallery & Wallpapers with integrated save utilities
// Keeps all IndexedDB methods intact for gallery.tsx, index.tsx & AiGalleryModal.tsx while wrapping saveWallpaperToDownloads
import { saveWallpaperToDownloads } from "./saveWallpaper.mjs";
import { isPlainObject, stripControlChars } from "./inputGuards.mjs";
import { isSafeImageRef } from "./storageSchema.mjs";
import { logWarn } from "./errorHandling.mjs";
// 2026-12-21 (item 4): the applied-wallpaper keys and the change event now come from
// lib/wallpaperState.ts. They used to be spelled by hand here and re-spelled by hand in
// src/routes/index.tsx, with nothing checking that the writer's keys were the reader's keys.
// One-directional dependency: wallpaperState imports nothing from this file.
import { APPLIED_WALLPAPER_KEYS, WALLPAPER_CHANGE_EVENT } from "./wallpaperState.mjs";
const DB_NAME = "MyWeatherPalDB";
const DB_VERSION = 1;
const STORE_NAME = "wallpapers";
const memoryCache = new Map();
function openDB() {
    return new Promise((resolve, reject) => {
        if (typeof window === "undefined" || !window.indexedDB) {
            return reject(new Error("IndexedDB is not supported"));
        }
        const request = window.indexedDB.open(DB_NAME, DB_VERSION);
        request.onupgradeneeded = () => {
            const db = request.result;
            if (!db.objectStoreNames.contains(STORE_NAME)) {
                db.createObjectStore(STORE_NAME);
            }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}
export async function getWallpaperItem(key) {
    if (memoryCache.has(key)) {
        return memoryCache.get(key) || null;
    }
    if (typeof window === "undefined")
        return null;
    try {
        const db = await openDB();
        return await new Promise((resolve) => {
            const tx = db.transaction(STORE_NAME, "readonly");
            const store = tx.objectStore(STORE_NAME);
            const req = store.get(key);
            req.onsuccess = () => {
                const result = req.result || null;
                if (result) {
                    memoryCache.set(key, result);
                    resolve(result);
                }
                else {
                    try {
                        const fallback = localStorage.getItem(key);
                        if (fallback) {
                            memoryCache.set(key, fallback);
                            resolve(fallback);
                            return;
                        }
                    }
                    catch {
                        /* intentionally ignored */
                    }
                    resolve(null);
                }
            };
            req.onerror = () => {
                try {
                    resolve(localStorage.getItem(key));
                }
                catch {
                    resolve(null);
                }
            };
        });
    }
    catch {
        try {
            return localStorage.getItem(key);
        }
        catch {
            return null;
        }
    }
}
export const getWallpaper = getWallpaperItem;
/** Returns true when the value was persisted in IndexedDB. */
export async function setWallpaperItem(key, value) {
    memoryCache.set(key, value);
    if (typeof window === "undefined")
        return false;
    try {
        const db = await openDB();
        await new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, "readwrite");
            const store = tx.objectStore(STORE_NAME);
            const req = store.put(value, key);
            req.onsuccess = () => resolve();
            req.onerror = () => reject(req.error);
        });
        return true;
    }
    catch {
        try {
            localStorage.setItem(key, value);
        }
        catch {
            /* intentionally ignored */
        }
        return false;
    }
}
export const saveWallpaper = setWallpaperItem;
export async function deleteWallpaperItem(key) {
    memoryCache.delete(key);
    if (typeof window === "undefined")
        return;
    try {
        const db = await openDB();
        await new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, "readwrite");
            const store = tx.objectStore(STORE_NAME);
            const req = store.delete(key);
            req.onsuccess = () => resolve();
            req.onerror = () => reject(req.error);
        });
    }
    catch {
        /* intentionally ignored */
    }
    try {
        localStorage.removeItem(key);
    }
    catch {
        /* intentionally ignored */
    }
}
export const deleteWallpaper = deleteWallpaperItem;
/**
 * Validate one decoded record before it is handed to the gallery.
 *
 * WHY: `parsed as SavedItem[]` is a type assertion, not a check — it convinces the
 * compiler a value is a SavedItem without proving anything about it. Both readers
 * below did exactly that, so an entry whose `url` was `javascript:...`, `http:...`,
 * `data:text/html,...` or a protocol-relative `//host/x.png` travelled straight to
 * the live sinks: GallerySlotsTab renders it in `<img src>` / `<source srcSet>` via
 * resolveAssetUrl() and getPictureSources() (which pass any scheme through — cdn.ts),
 * and saveWallpaper.ts fetches it with mode:"cors".
 *
 * The app already has the right validator — lib/storageSchema.ts isSafeImageRef(),
 * which the hero-wallpaper path uses. It simply was never applied to this path. This
 * closes it at the read boundary, so every caller is safe without changing a single
 * gallery component.
 *
 * An item with a bad url is dropped rather than sanitised: there is no safe version
 * of an unsafe reference, and silently rewriting one would make the gallery show
 * something other than what the user saved.
 */
function toSafeSavedItem(value) {
    if (!isPlainObject(value))
        return null;
    const { id, url, title, timestamp, city, slotIndex, artist, license, pageUrl } = value;
    if (typeof url !== "string" || !isSafeImageRef(url))
        return null;
    if (typeof title !== "string")
        return null;
    if (typeof timestamp !== "number" || !Number.isFinite(timestamp))
        return null;
    const item = {
        id: typeof id === "string" ? id : String(timestamp),
        url: url.trim(),
        // Titles land in `alt` text and in filenames, so cap and strip control chars.
        title: stripControlChars(title).slice(0, 200),
        timestamp,
    };
    if (typeof city === "string") {
        const cleanCity = stripControlChars(city).slice(0, 120);
        if (cleanCity.length > 0)
            item.city = cleanCity;
    }
    if (typeof slotIndex === "number" && Number.isInteger(slotIndex) && slotIndex >= 0) {
        item.slotIndex = slotIndex;
    }
    // Preserve attribution metadata so a saved Commons photograph keeps its credit.
    if (artist === null || (typeof artist === "string" && artist.trim().length > 0)) {
        item.artist = typeof artist === "string" ? stripControlChars(artist).slice(0, 200) : null;
    }
    if (license === null || (typeof license === "string" && license.trim().length > 0)) {
        item.license = typeof license === "string" ? stripControlChars(license).slice(0, 200) : null;
    }
    if (typeof pageUrl === "string" && pageUrl.trim().length > 0) {
        item.pageUrl = stripControlChars(pageUrl).slice(0, 400);
    }
    return item;
}
export async function getSavedArtworks() {
    try {
        const raw = await getWallpaperItem("weather:custom-art-saved");
        if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
                return parsed.map(toSafeSavedItem).filter((x) => x !== null);
            }
        }
    }
    catch (err) {
        logWarn("wallpaperStorage:getSavedArtworks", "IndexedDB artwork read failed", {
            error: err,
        });
    }
    try {
        const local = localStorage.getItem("weather:custom-art-saved") ||
            localStorage.getItem("weather:saved_wallpapers");
        if (local) {
            const parsed = JSON.parse(local);
            if (Array.isArray(parsed)) {
                return parsed.map(toSafeSavedItem).filter((x) => x !== null);
            }
        }
    }
    catch (err) {
        logWarn("wallpaperStorage:getSavedArtworks", "localStorage artwork read failed", {
            error: err,
        });
    }
    return [];
}
export const loadSavedArtworks = getSavedArtworks;
export async function saveSavedArtworks(items) {
    const json = JSON.stringify(items);
    const storedInIndexedDB = await setWallpaperItem("weather:custom-art-saved", json);
    // IndexedDB holds the saved artwork, so localStorage keeps at most one small
    // mirror for the synchronous getSavedArtworks fallback. Writing it under two
    // names duplicated the entire saved-artwork list in the quota-limited store.
    mirrorLocally("weather:custom-art-saved", json, storedInIndexedDB);
}
export async function clearAllArtworksFromDB() {
    memoryCache.delete("weather:custom-art-saved");
    await deleteWallpaperItem("weather:custom-art-saved");
}
/**
 * Free the applied-wallpaper payloads from the wallpaper store.
 *
 * The app opens two IndexedDB databases: "my-weather-pal-db" (storage.ts, stores
 * wallpapers / ai-art / custom-bg) and "MyWeatherPalDB" (this file, store
 * "wallpapers"). Every "Clear Cache" path previously called only
 * clearIndexedDBExceptEssential(), which empties the first - so the payloads
 * actually written here by setWallpaperItem were never cleared and the button
 * freed almost nothing.
 *
 * Saved artwork slots (weather:custom-art-saved) are deliberately KEPT: the
 * clear-cache control promises to preserve preferences, and those slots are data
 * the user created rather than a cache that can be refetched.
 */
export async function clearWallpaperStore() {
    if (typeof window === "undefined" || !window.indexedDB) {
        memoryCache.clear();
        return;
    }
    const KEEP = "weather:custom-art-saved";
    try {
        const db = await openDB();
        if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.close();
            return;
        }
        const keysToDelete = [];
        const cursorReq = db
            .transaction(STORE_NAME, "readonly")
            .objectStore(STORE_NAME)
            .openKeyCursor();
        await new Promise((resolve) => {
            cursorReq.onsuccess = () => {
                const cursor = cursorReq.result;
                if (cursor) {
                    if (cursor.key !== KEEP)
                        keysToDelete.push(String(cursor.key));
                    cursor.continue();
                }
                else {
                    resolve();
                }
            };
            cursorReq.onerror = () => resolve();
        });
        if (keysToDelete.length > 0) {
            const tx = db.transaction(STORE_NAME, "readwrite");
            const store = tx.objectStore(STORE_NAME);
            for (const key of keysToDelete)
                store.delete(key);
            await new Promise((resolve) => {
                tx.oncomplete = () => resolve();
                tx.onerror = () => resolve();
            });
        }
        db.close();
    }
    catch {
        /* intentionally ignored */
    }
    for (const key of Array.from(memoryCache.keys())) {
        if (key !== KEEP)
            memoryCache.delete(key);
    }
}
/**
 * localStorage mirror limit, in characters.
 *
 * A saved wallpaper is either a short asset path ("/backgrounds/vibrant/storm.jpg")
 * or a base64 data: URL from an upload or AI generation. A 150-350 KB image becomes
 * 200-470 KB of base64 characters, and this function used to copy that payload into
 * five separate localStorage keys - 2-4.7 MB of the ~5 MB mobile Safari quota from a
 * single save, with only one copy actually needed.
 *
 * Large payloads therefore live in IndexedDB only, and the synchronous localStorage
 * read paths deliberately return null so callers fall through to getWallpaperItem().
 */
const LOCAL_MIRROR_LIMIT_CHARS = 32 * 1024;
function mirrorLocally(key, value, storedInIndexedDB) {
    if (typeof window === "undefined")
        return;
    try {
        if (value.length <= LOCAL_MIRROR_LIMIT_CHARS) {
            localStorage.setItem(key, value);
            return;
        }
        if (storedInIndexedDB) {
            // Drop any older mirror for this key. Leaving a stale copy behind would
            // both waste quota and let a synchronous reader return a superseded
            // wallpaper.
            localStorage.removeItem(key);
            return;
        }
        // IndexedDB was unavailable, so localStorage is the only available copy.
        // Keep it even though it is oversized rather than lose the wallpaper.
        try {
            localStorage.setItem(key, value);
        }
        catch {
            /* intentionally ignored */
        }
    }
    catch {
        /* intentionally ignored */
    }
}
export async function applyCustomWallpaper(targetOrCity, currentCityName, imageUrl) {
    let targetUrl = targetOrCity;
    let city = currentCityName || "";
    let currentCity = currentCityName || "";
    if (imageUrl) {
        city = targetOrCity;
        currentCity = currentCityName || targetOrCity;
        targetUrl = imageUrl;
    }
    // Item 4 (2026-12-21): validate on the way IN, not only on the way out.
    // Every reader of these keys already runs isSafeImageRef (routes/index.tsx,
    // getSavedUserPhoto, getCustomArtChoice), so an unsafe reference was already unable to render —
    // but it was still stored, and the caller reported "Wallpaper updated successfully!" for an
    // image that could never paint. Rejecting here means the gallery shows its real failure toast
    // instead of a success message over a background that stays empty.
    if (!isSafeImageRef(targetUrl)) {
        logWarn("wallpaperStorage:applyCustomWallpaper", "refused to apply an unsafe image reference", {
            city,
        });
        throw new Error("applyCustomWallpaper: unsafe image reference");
    }
    const cityKey = city ? `weather:custom-bg:${city.toLowerCase().trim()}` : null;
    const currentCityKey = currentCity
        ? `weather:custom-bg:${currentCity.toLowerCase().trim()}`
        : null;
    // IndexedDB is the source of truth for the payload.
    const writes = [
        {
            key: APPLIED_WALLPAPER_KEYS.current,
            value: targetUrl,
            promise: setWallpaperItem(APPLIED_WALLPAPER_KEYS.current, targetUrl),
        },
        {
            key: APPLIED_WALLPAPER_KEYS.legacyMirror,
            value: targetUrl,
            promise: setWallpaperItem(APPLIED_WALLPAPER_KEYS.legacyMirror, targetUrl),
        },
        {
            key: APPLIED_WALLPAPER_KEYS.legacyHero,
            value: targetUrl,
            promise: setWallpaperItem(APPLIED_WALLPAPER_KEYS.legacyHero, targetUrl),
        },
    ];
    if (cityKey)
        writes.push({ key: cityKey, value: targetUrl, promise: setWallpaperItem(cityKey, targetUrl) });
    if (currentCityKey && currentCityKey !== cityKey) {
        writes.push({
            key: currentCityKey,
            value: targetUrl,
            promise: setWallpaperItem(currentCityKey, targetUrl),
        });
    }
    const storedFlags = await Promise.all(writes.map((w) => w.promise));
    if (typeof window !== "undefined") {
        // Mirror only the keys IndexedDB actually holds, and only when the payload is
        // small enough to be worth the quota. When setWallpaperItem() already fell
        // back to localStorage, the copy exists and mirroring it again is pointless.
        writes.forEach((w, index) => {
            if (storedFlags[index])
                mirrorLocally(w.key, w.value, true);
        });
        window.dispatchEvent(new CustomEvent(WALLPAPER_CHANGE_EVENT, {
            detail: { city, currentCity, url: targetUrl },
        }));
    }
}
/**
 * Remove the applied wallpaper and go back to the live sky gradient.
 *
 * WHY (item 4, 2026-12-21): every "Set Wallpaper" / "Apply" button in the app painted the whole
 * screen and there was no way back except AppMenu → Clear Cache, which also drops the forecast
 * cache and the radar/map tiles. A wallpaper the user applied by accident was effectively
 * permanent. This clears exactly the applied-wallpaper keys and nothing else: the saved gallery
 * slots, favorites and the forecast cache stay where they are.
 *
 * It deletes the per-city key too. Leaving `weather:custom-bg:<city>` behind would mean the city
 * still had a saved photo (which getSavedUserPhoto would offer again in the studio) while the
 * screen showed the sky — the user would have to re-find the photo they just removed. If you want
 * "remove from the screen but keep it in the gallery", delete the artwork slot instead.
 */
export async function removeCustomWallpaper(cityName) {
    // Typed string[] on purpose: APPLIED_WALLPAPER_KEYS is `as const`, so an un-annotated
    // array here infers as the union of those three literal keys and the per-city key
    // added below (`weather:custom-bg:<city>`) is not assignable to it.
    const keys = [
        APPLIED_WALLPAPER_KEYS.current,
        APPLIED_WALLPAPER_KEYS.legacyMirror,
        APPLIED_WALLPAPER_KEYS.legacyHero,
    ];
    const city = (cityName || "").toLowerCase().trim();
    if (city)
        keys.push(`weather:custom-bg:${city}`);
    await Promise.all(keys.map((key) => deleteWallpaperItem(key)));
    if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent(WALLPAPER_CHANGE_EVENT, {
            detail: { city, currentCity: city, url: null },
        }));
    }
}
function fileNameFromUrl(url, prefix = "weather-pal") {
    try {
        const clean = url.split("?")[0] || "";
        const last = clean.split("/").pop() || "";
        const base = last.replace(/\.[a-zA-Z0-9]+$/, "") || "wallpaper";
        return `${prefix}-${base}`;
    }
    catch {
        return `${prefix}-wallpaper`;
    }
}
export async function downloadArtwork(imageUrl, fileName) {
    const name = fileName || fileNameFromUrl(imageUrl, "weather-pal");
    return await saveWallpaperToDownloads(imageUrl, name);
}
export async function shareArtwork(imageUrl, _title) {
    const name = fileNameFromUrl(imageUrl, "weather-pal");
    return await saveWallpaperToDownloads(imageUrl, name);
}
export async function saveArtwork(imageUrl) {
    return await downloadArtwork(imageUrl);
}
export async function saveArtImageToDevice(imageUrl, fileName, _title = "Weather Wallpaper") {
    try {
        const res = await downloadArtwork(imageUrl, fileName);
        const methodMap = {
            saved: "download",
            shared: "share",
            opened: "tab",
            error: "failed",
        };
        return {
            success: res.status !== "error",
            method: methodMap[res.status] || "download",
        };
    }
    catch {
        return { success: false, method: "failed" };
    }
}
export const downloadWallpaper = downloadArtwork;
export const shareWallpaper = shareArtwork;
export async function migrateLegacyLocalStorage() {
    if (typeof window === "undefined")
        return;
    try {
        const legacySlots = localStorage.getItem("weather:custom-art-saved");
        if (legacySlots) {
            await setWallpaperItem("weather:custom-art-saved", legacySlots);
            localStorage.removeItem("weather:custom-art-saved");
        }
        const keysToMigrate = [];
        for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k && (k.startsWith("weather:custom-bg:") || k.startsWith("weather:custom-art:"))) {
                keysToMigrate.push(k);
            }
        }
        for (const key of keysToMigrate) {
            const val = localStorage.getItem(key);
            if (val) {
                await setWallpaperItem(key, val);
                localStorage.removeItem(key);
            }
        }
    }
    catch {
        /* intentionally ignored */
    }
}
export default {
    saveWallpaper,
    getWallpaper,
    deleteWallpaper,
    getWallpaperItem,
    setWallpaperItem,
    deleteWallpaperItem,
    getSavedArtworks,
    loadSavedArtworks,
    saveSavedArtworks,
    applyCustomWallpaper,
    downloadWallpaper,
    saveArtImageToDevice,
    migrateLegacyLocalStorage,
};
