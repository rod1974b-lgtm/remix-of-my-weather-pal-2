// src/lib/storage.ts
// Storage quota and persistence utility for My Weather Pal.
import { useState, useEffect } from "react";
// The wallpaper store lives in a separate IndexedDB database owned by
// wallpaperStorage.ts; clearCache() below must empty both. There is no import
// cycle: wallpaperStorage only imports saveWallpaper, which imports nothing.
import { clearWallpaperStore } from "./wallpaperStorage.mjs";
const STORAGE_KEY_INFO = [
    { key: "weather:favorites", estimatedSize: 2000, prefersIndexedDB: false },
    { key: "weather:alert_watcher_config", estimatedSize: 500, prefersIndexedDB: false },
    { key: "weather:alert_watcher_last_sent", estimatedSize: 100, prefersIndexedDB: false },
    { key: "weather:sky-scheme", estimatedSize: 50, prefersIndexedDB: false },
    { key: "weather:wallpaper_cache", estimatedSize: 100000, prefersIndexedDB: true },
    { key: "weather:custom_bg", estimatedSize: 5000, prefersIndexedDB: true },
    { key: "weather:custom-hero-art", estimatedSize: 5000, prefersIndexedDB: true },
    { key: "weather:font-size", estimatedSize: 20, prefersIndexedDB: false },
    { key: "weather:gallery-ad-bonus-time", estimatedSize: 50, prefersIndexedDB: false },
];
const BASE64_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
function manualBtoa(str) {
    let result = "";
    let i = 0;
    const len = str.length;
    while (i < len) {
        const a = str.charCodeAt(i++);
        const b = str.charCodeAt(i++);
        const c = str.charCodeAt(i++);
        const buffer = (a << 16) | (b << 8) | c;
        result += BASE64_CHARS[(buffer >> 18) & 0x3f];
        result += BASE64_CHARS[(buffer >> 12) & 0x3f];
        result += BASE64_CHARS[(buffer >> 6) & 0x3f];
        result += BASE64_CHARS[buffer & 0x3f];
    }
    const remainder = len % 3;
    if (remainder === 1) {
        result = result.slice(0, -2) + "==";
    }
    else if (remainder === 2) {
        result = result.slice(0, -1) + "=";
    }
    return result;
}
function manualAtob(str) {
    str = str.replace(/=+$/, "");
    let result = "";
    let i = 0;
    const len = str.length;
    while (i < len) {
        const enc1 = BASE64_CHARS.indexOf(str.charAt(i++));
        const enc2 = BASE64_CHARS.indexOf(str.charAt(i++));
        const enc3 = BASE64_CHARS.indexOf(str.charAt(i++));
        const enc4 = BASE64_CHARS.indexOf(str.charAt(i++));
        const buffer = (enc1 << 18) | (enc2 << 12) | (enc3 << 6) | enc4;
        result += String.fromCharCode((buffer >> 16) & 0xff);
        if (enc3 !== 64)
            result += String.fromCharCode((buffer >> 8) & 0xff);
        if (enc4 !== 64)
            result += String.fromCharCode(buffer & 0xff);
    }
    return result;
}
function safeBtoa(str) {
    if (typeof btoa !== "undefined")
        return btoa(str);
    return manualBtoa(str);
}
function safeAtob(str) {
    if (typeof atob !== "undefined")
        return atob(str);
    return manualAtob(str);
}
function estimateCurrentUsage() {
    if (typeof window === "undefined")
        return 0;
    // Measure every key that is actually present.
    //
    // This previously summed STORAGE_KEY_INFO (ten hand-picked keys) plus a flat
    // 500000 buffer, which accounted for only ~23% of the 5 MB mobile Safari
    // budget: it ignored the 20 weather cache entries, saved wallpapers, per-city
    // custom artwork and the monetization flags entirely. A quota decision made
    // from those numbers was made on a guess.
    let total = 0;
    try {
        for (let i = 0; i < window.localStorage.length; i++) {
            const key = window.localStorage.key(i);
            if (!key)
                continue;
            try {
                // An empty-string value still occupies the key, so count it.
                const value = window.localStorage.getItem(key);
                total += (key.length + (value?.length ?? 0)) * 2; // UTF-16
            }
            catch {
                /* intentionally ignored */
            }
        }
    }
    catch {
        return 0;
    }
    return total;
}
/** Per-key usage, largest first - lets the UI show what is actually big. */
export function getStorageUsageBreakdown() {
    if (typeof window === "undefined")
        return [];
    const entries = [];
    try {
        for (let i = 0; i < window.localStorage.length; i++) {
            const key = window.localStorage.key(i);
            if (!key)
                continue;
            try {
                const value = window.localStorage.getItem(key);
                if (!value)
                    continue;
                entries.push({
                    key,
                    bytes: (key.length + value.length) * 2,
                    category: categorizeKey(key),
                });
            }
            catch {
                /* intentionally ignored */
            }
        }
    }
    catch {
        return [];
    }
    return entries.sort((a, b) => b.bytes - a.bytes);
}
function categorizeKey(key) {
    if (key.startsWith("weather:cache:"))
        return "cache";
    if (key.startsWith("weather:custom-bg:") ||
        key.startsWith("weather:custom-art:") ||
        key === "weather:custom_bg" ||
        key === "weather:custom-hero-art" ||
        key === "weather:custom-bg:current" ||
        key === "weather:saved_wallpapers" ||
        key === "weather:custom-art-saved" ||
        key === "weather:wallpaper_cache") {
        return "artwork";
    }
    if (key === "weather:favorites" || key.startsWith("weather:alert_watcher"))
        return "user";
    return "other";
}
/**
 * Free space, cheapest and least valuable first.
 *
 * Order matters: the previous version deleted `weather:favorites` (genuine user
 * data, only a few KB) while leaving the multi-hundred-KB artwork duplicates and
 * stale forecast caches in place - it evicted the wrong thing.
 */
function evictNonEssential() {
    const remove = (key) => {
        try {
            if (window.localStorage.getItem(key) === null)
                return false;
            window.localStorage.removeItem(key);
            return true;
        }
        catch {
            return false;
        }
    };
    const sizeOf = (key) => {
        try {
            const v = window.localStorage.getItem(key);
            return v ? (key.length + v.length) * 2 : 0;
        }
        catch {
            return 0;
        }
    };
    // 1. A legacy mirror of the current forecast - pure duplicate, safe to drop.
    if (remove("weather:last"))
        return "weather:last";
    // 2. Stale forecast cache entries, oldest first, but never the newest one.
    try {
        const cacheKeys = [];
        for (let i = 0; i < window.localStorage.length; i++) {
            const key = window.localStorage.key(i);
            if (!key || !key.startsWith("weather:cache:"))
                continue;
            let fetchedAt = 0;
            try {
                const raw = window.localStorage.getItem(key);
                if (raw)
                    fetchedAt = JSON.parse(raw).fetchedAt ?? 0;
            }
            catch {
                /* intentionally ignored */
            }
            cacheKeys.push({ key, fetchedAt });
        }
        if (cacheKeys.length > 1) {
            // Oldest first; unparseable entries sort to 0 and go first, which is
            // correct because they cannot be validated as fresh.
            cacheKeys.sort((a, b) => a.fetchedAt - b.fetchedAt);
            const oldest = cacheKeys[0];
            if (oldest && remove(oldest.key))
                return oldest.key;
        }
    }
    catch {
        /* intentionally ignored */
    }
    // 3. Artwork mirrors that duplicate a payload already held in IndexedDB.
    for (const key of [
        "weather:saved_wallpapers",
        "weather:custom-hero-art",
        "weather:custom_bg",
        "weather:wallpaper_cache",
    ]) {
        if (remove(key))
            return key;
    }
    // 4. Per-city artwork mirrors, biggest first.
    try {
        const cityArt = [];
        for (let i = 0; i < window.localStorage.length; i++) {
            const key = window.localStorage.key(i);
            if (!key)
                continue;
            if (key.startsWith("weather:custom-bg:") && key !== "weather:custom-bg:current") {
                cityArt.push({ key, bytes: sizeOf(key) });
            }
            if (key.startsWith("weather:custom-art:"))
                cityArt.push({ key, bytes: sizeOf(key) });
        }
        cityArt.sort((a, b) => b.bytes - a.bytes);
        const biggest = cityArt[0];
        if (biggest && remove(biggest.key))
            return biggest.key;
    }
    catch {
        /* intentionally ignored */
    }
    // 5. Last resort, and only the app's own transient bonus marker - never favorites.
    if (remove("weather:gallery-ad-bonus-time"))
        return "weather:gallery-ad-bonus-time";
    return null;
}
function checkQuotaStatus() {
    if (typeof window === "undefined") {
        return { currentUsage: 0, usagePercent: 0, available: 5 * 1024 * 1024, status: "ok" };
    }
    const safariQuota = 5 * 1024 * 1024;
    const currentUsage = estimateCurrentUsage();
    const available = Math.max(0, safariQuota - currentUsage);
    const usagePercent = (currentUsage / safariQuota) * 100;
    let status = "ok";
    if (usagePercent >= 90)
        status = "critical";
    else if (usagePercent >= 70)
        status = "warning";
    return { currentUsage, usagePercent, available, status };
}
export function safeSetItem(key, value) {
    if (typeof window === "undefined")
        return { success: false };
    const write = () => {
        try {
            window.localStorage.setItem(key, value);
            return true;
        }
        catch {
            return false;
        }
    };
    // Try first. A write that fits needs no eviction at all, and measuring before
    // every write is the expensive part of the old version.
    if (write())
        return { success: true };
    // The write failed: free space, then retry. The previous version refused the
    // write outright when its estimate said "critical" - so a wrong estimate meant
    // caching silently stopped even when there was room.
    const evictedKeys = [];
    for (let attempt = 0; attempt < 8; attempt++) {
        const freed = evictNonEssential();
        if (!freed)
            break;
        evictedKeys.push(freed);
        if (write()) {
            return { success: true, evicted: freed, evictedKeys };
        }
    }
    const status = checkQuotaStatus();
    const firstEvicted = evictedKeys[0];
    return {
        success: false,
        ...(firstEvicted !== undefined ? { evicted: firstEvicted, evictedKeys } : {}),
        quotaWarning: {
            currentUsage: status.currentUsage,
            usagePercent: status.usagePercent,
            available: status.available,
        },
    };
}
export function safeRemoveItem(key) {
    if (typeof window === "undefined")
        return { success: false };
    try {
        window.localStorage.removeItem(key);
        return { success: true };
    }
    catch {
        return { success: false };
    }
}
/**
 * Read a key from localStorage without throwing.
 *
 * The default is `null`, and the return type admits `null` too — previously the
 * signature claimed `T` while the default was `null as any`, which let
 * `safeGetItem<AlertWatcherConfig>(key)` type-check and hand back a string (or
 * null) at runtime. Callers must now handle the null case explicitly. Note this
 * helper does NOT JSON.parse; see storageSchema.ts `readJsonPref` for that.
 */
export function safeGetItem(key, defaultValue = null) {
    if (typeof window === "undefined")
        return defaultValue;
    try {
        const item = window.localStorage.getItem(key);
        if (item === null)
            return defaultValue;
        // localStorage always yields a string; `as unknown as T` is the honest
        // narrowing here (the caller chose T) instead of an `any` escape hatch.
        return item;
    }
    catch {
        return defaultValue;
    }
}
export function useStorageQuota(options = {}) {
    const { checkInterval = 30000, onWarning, onCritical } = options;
    const [usagePercent, setUsagePercent] = useState(0);
    const [available, setAvailable] = useState(5 * 1024 * 1024);
    const [status, setStatus] = useState("ok");
    const [clearingCache, setClearingCache] = useState(false);
    useEffect(() => {
        const checkQuota = () => {
            const { usagePercent: percent, available: avail, status: stat } = checkQuotaStatus();
            setUsagePercent(percent);
            setAvailable(avail);
            setStatus(stat);
            const keysOverLimit = [];
            for (const info of STORAGE_KEY_INFO) {
                try {
                    const item = window.localStorage.getItem(info.key);
                    if (item) {
                        const estimated = info.estimatedSize || 0;
                        const actual = item.length * 2;
                        if (actual > estimated * 1.5)
                            keysOverLimit.push(info.key);
                    }
                }
                catch {
                    /* intentionally ignored */
                }
            }
            if (stat === "warning" && onWarning) {
                onWarning({ usagePercent: percent, available: avail, keysOverLimit });
            }
            if (stat === "critical" && onCritical) {
                onCritical({
                    usagePercent: percent,
                    available: avail,
                    message: `Storage nearly full (${Math.round(percent)}%). Some data may not save.`,
                });
            }
        };
        checkQuota();
        const interval = setInterval(checkQuota, checkInterval);
        return () => clearInterval(interval);
    }, [checkInterval, onWarning, onCritical]);
    const clearCache = async (confirm = false) => {
        if (!confirm)
            return false;
        setClearingCache(true);
        try {
            await clearIndexedDBExceptEssential();
            // Wallpapers live in a second IndexedDB database ("MyWeatherPalDB") that
            // openDatabase() above cannot see.
            try {
                await clearWallpaperStore();
            }
            catch {
                /* intentionally ignored */
            }
            for (const info of STORAGE_KEY_INFO) {
                if (info.prefersIndexedDB) {
                    try {
                        window.localStorage.removeItem(info.key);
                    }
                    catch {
                        /* intentionally ignored */
                    }
                }
            }
            const { usagePercent: newPercent } = checkQuotaStatus();
            setUsagePercent(newPercent);
            setAvailable(checkQuotaStatus().available);
            setStatus(checkQuotaStatus().status);
            if (typeof window !== "undefined") {
                window.dispatchEvent(new CustomEvent("weather:cache-cleared", { detail: { clearedAt: Date.now() } }));
            }
            return true;
        }
        finally {
            setClearingCache(false);
        }
    };
    return {
        usagePercent,
        available,
        status,
        clearingCache,
        clearCache,
        estimateCurrentUsage,
        checkQuotaStatus,
    };
}
const DB_NAME = "my-weather-pal-db";
const DB_VERSION = 1;
function openDatabase() {
    return new Promise((resolve, reject) => {
        if (typeof window === "undefined" || !window.indexedDB) {
            reject(new Error("IndexedDB not supported"));
            return;
        }
        const request = window.indexedDB.open(DB_NAME, DB_VERSION);
        request.onupgradeneeded = (event) => {
            const db = event.target.result;
            if (!db.objectStoreNames.contains("wallpapers")) {
                const ws = db.createObjectStore("wallpapers", { keyPath: "id" });
                ws.createIndex("lastAccessed", "lastAccessed", { unique: false });
            }
            if (!db.objectStoreNames.contains("ai-art")) {
                const art = db.createObjectStore("ai-art", { keyPath: "id" });
                art.createIndex("lastAccessed", "lastAccessed", { unique: false });
            }
            if (!db.objectStoreNames.contains("custom-bg")) {
                db.createObjectStore("custom-bg", { keyPath: "key" });
            }
        };
        request.onsuccess = (event) => resolve(event.target.result);
        request.onerror = (event) => reject(event.target.error);
    });
}
export async function setIndexedDB(store, key, value) {
    const db = await openDatabase();
    const transaction = db.transaction(store, "readwrite");
    const os = transaction.objectStore(store);
    const serialized = typeof value === "string" ? value : safeBtoa(value);
    const request = os.put({
        id: key,
        value: serialized,
        lastAccessed: Date.now(),
        storedAt: Date.now(),
        type: typeof value,
    });
    return new Promise((resolve, reject) => {
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
    });
}
export async function getIndexedDB(store, key) {
    const db = await openDatabase();
    const transaction = db.transaction(store, "readonly");
    const os = transaction.objectStore(store);
    const request = os.get(key);
    return new Promise((resolve) => {
        request.onsuccess = () => {
            const result = request.result;
            if (!result) {
                resolve(null);
                return;
            }
            let value;
            if (result.type === "string") {
                value = result.value;
            }
            else {
                const binary = safeAtob(result.value);
                const bytes = new Uint8Array(binary.length);
                for (let i = 0; i < binary.length; i++) {
                    bytes[i] = binary.charCodeAt(i);
                }
                value = result.type === "arraybuffer" ? bytes.buffer : bytes.buffer;
            }
            const updateTxn = db.transaction(store, "readwrite");
            const updateStore = updateTxn.objectStore(store);
            updateStore.put({
                id: key,
                value: result.value,
                lastAccessed: Date.now(),
                storedAt: result.storedAt,
                type: result.type,
            }, key);
            resolve(value);
        };
        request.onerror = () => resolve(null);
    });
}
export async function removeIndexedDB(store, key) {
    const db = await openDatabase();
    const txn = db.transaction(store, "readwrite");
    txn.objectStore(store).delete(key);
    return new Promise((resolve) => {
        txn.oncomplete = () => resolve();
        txn.onerror = () => resolve();
    });
}
export async function clearIndexedDBOldest(store, keepCount = 20) {
    const db = await openDatabase();
    const txn = db.transaction(store, "readwrite");
    const os = txn.objectStore(store);
    return new Promise((resolve) => {
        const entries = [];
        const req = os.openCursor();
        req.onsuccess = () => {
            const cursor = req.result;
            if (cursor) {
                entries.push(cursor.value);
                cursor.continue();
            }
            else {
                entries.sort((a, b) => a.lastAccessed - b.lastAccessed);
                const toRemove = entries.slice(keepCount);
                const deletePromises = toRemove.map((entry) => {
                    return new Promise((res) => {
                        const deleteRequest = os.delete(entry.id);
                        deleteRequest.onsuccess = () => res();
                        deleteRequest.onerror = () => res();
                    });
                });
                Promise.all(deletePromises).then(() => resolve(toRemove.length));
            }
        };
        req.onerror = () => resolve(0);
    });
}
export async function clearIndexedDBExceptEssential() {
    const db = await openDatabase();
    if (db.objectStoreNames.contains("wallpapers")) {
        const txn = db.transaction("wallpapers", "readwrite");
        txn.objectStore("wallpapers").clear();
        await new Promise((resolve) => {
            txn.oncomplete = () => resolve();
            txn.onerror = () => resolve();
        });
    }
    if (db.objectStoreNames.contains("ai-art")) {
        const txn = db.transaction("ai-art", "readwrite");
        txn.objectStore("ai-art").clear();
        await new Promise((resolve) => {
            txn.oncomplete = () => resolve();
            txn.onerror = () => resolve();
        });
    }
    if (db.objectStoreNames.contains("custom-bg")) {
        const txn = db.transaction("custom-bg", "readwrite");
        txn.objectStore("custom-bg").clear();
        await new Promise((resolve) => {
            txn.oncomplete = () => resolve();
            txn.onerror = () => resolve();
        });
    }
}
export default {
    safeSetItem,
    safeRemoveItem,
    safeGetItem,
    useStorageQuota,
    setIndexedDB,
    getIndexedDB,
    removeIndexedDB,
    clearIndexedDBOldest,
    clearIndexedDBExceptEssential,
    checkQuotaStatus,
    estimateCurrentUsage,
    getStorageUsageBreakdown,
};
