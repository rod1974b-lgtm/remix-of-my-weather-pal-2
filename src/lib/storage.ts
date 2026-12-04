// src/lib/storage.ts
// Storage quota and persistence utility for My Weather Pal.

import { useState, useEffect } from "react";

// Known storage keys and their approximate sizes
type StorageKeyInfo = {
  key: string;
  estimatedSize?: number;
  prefersIndexedDB?: boolean;
};

const STORAGE_KEY_INFO: StorageKeyInfo[] = [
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

function manualBtoa(str: string): string {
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
  } else if (remainder === 2) {
    result = result.slice(0, -1) + "=";
  }
  return result;
}

function manualAtob(str: string): string {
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
    if (enc3 !== 64) result += String.fromCharCode((buffer >> 8) & 0xff);
    if (enc4 !== 64) result += String.fromCharCode(buffer & 0xff);
  }
  return result;
}

function safeBtoa(str: string): string {
  if (typeof btoa !== "undefined") return btoa(str);
  return manualBtoa(str);
}

function safeAtob(str: string): string {
  if (typeof atob !== "undefined") return atob(str);
  return manualAtob(str);
}

function estimateCurrentUsage(): number {
  if (typeof window === "undefined") return 0;

  let total = 0;
  for (const info of STORAGE_KEY_INFO) {
    try {
      const item = window.localStorage.getItem(info.key);
      if (item) {
        total += item.length * 2;
      }
    } catch {}
  }
  total += 500000;
  return total;
}

function checkQuotaStatus(): {
  currentUsage: number;
  usagePercent: number;
  available: number;
  status: "ok" | "warning" | "critical";
} {
  if (typeof window === "undefined") {
    return { currentUsage: 0, usagePercent: 0, available: 5 * 1024 * 1024, status: "ok" };
  }

  const safariQuota = 5 * 1024 * 1024;
  const currentUsage = estimateCurrentUsage();
  const available = Math.max(0, safariQuota - currentUsage);
  const usagePercent = (currentUsage / safariQuota) * 100;

  let status: "ok" | "warning" | "critical" = "ok";
  if (usagePercent >= 90) status = "critical";
  else if (usagePercent >= 70) status = "warning";

  return { currentUsage, usagePercent, available, status };
}

function evictNonEssential(): string | null {
  try {
    const adTime = window.localStorage.getItem("weather:gallery-ad-bonus-time");
    if (adTime) {
      window.localStorage.removeItem("weather:gallery-ad-bonus-time");
      return "weather:gallery-ad-bonus-time";
    }
  } catch {}

  try {
    const favorites = window.localStorage.getItem("weather:favorites");
    if (favorites && favorites.length > 2000) {
      window.localStorage.removeItem("weather:favorites");
      return "weather:favorites";
    }
  } catch {}

  return null;
}

export function safeSetItem(
  key: string,
  value: string,
): {
  success: boolean;
  evicted?: string;
  quotaWarning?: {
    currentUsage: number;
    usagePercent: number;
    available: number;
  };
} {
  if (typeof window === "undefined") return { success: false };

  const quotaCheck = checkQuotaStatus();

  if (quotaCheck.status === "critical") {
    return {
      success: false,
      quotaWarning: {
        currentUsage: quotaCheck.currentUsage,
        usagePercent: quotaCheck.usagePercent,
        available: quotaCheck.available,
      },
    };
  }

  if (quotaCheck.status === "warning") {
    const evicted = evictNonEssential();
    if (evicted) return safeSetItem(key, value);
  }

  try {
    window.localStorage.setItem(key, value);
    return { success: true };
  } catch {
    const evicted = evictNonEssential();
    if (evicted) return safeSetItem(key, value);
    return {
      success: false,
      quotaWarning: {
        currentUsage: checkQuotaStatus().currentUsage,
        usagePercent: checkQuotaStatus().usagePercent,
        available: checkQuotaStatus().available,
      },
    };
  }
}

export function safeRemoveItem(key: string): { success: boolean } {
  if (typeof window === "undefined") return { success: false };
  try {
    window.localStorage.removeItem(key);
    return { success: true };
  } catch {
    return { success: false };
  }
}

export function safeGetItem<T>(key: string, defaultValue: T = null as any): T {
  if (typeof window === "undefined") return defaultValue;
  try {
    const item = window.localStorage.getItem(key);
    if (item === null) return defaultValue;
    return item as unknown as T;
  } catch {
    return defaultValue;
  }
}

export interface UseStorageQuotaOptions {
  checkInterval?: number;
  onWarning?: (info: { usagePercent: number; available: number; keysOverLimit: string[] }) => void;
  onCritical?: (info: { usagePercent: number; available: number; message: string }) => void;
}

export function useStorageQuota(options: UseStorageQuotaOptions = {}) {
  const { checkInterval = 30000, onWarning, onCritical } = options;

  const [usagePercent, setUsagePercent] = useState(0);
  const [available, setAvailable] = useState(5 * 1024 * 1024);
  const [status, setStatus] = useState<"ok" | "warning" | "critical">("ok");
  const [clearingCache, setClearingCache] = useState(false);

  useEffect(() => {
    const checkQuota = () => {
      const { usagePercent: percent, available: avail, status: stat } = checkQuotaStatus();
      setUsagePercent(percent);
      setAvailable(avail);
      setStatus(stat);

      const keysOverLimit: string[] = [];
      for (const info of STORAGE_KEY_INFO) {
        try {
          const item = window.localStorage.getItem(info.key);
          if (item) {
            const estimated = info.estimatedSize || 0;
            const actual = item.length * 2;
            if (actual > estimated * 1.5) keysOverLimit.push(info.key);
          }
        } catch {}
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

  const clearCache = async (confirm: boolean = false) => {
    if (!confirm) return false;
    setClearingCache(true);

    try {
      await clearIndexedDBExceptEssential();

      for (const info of STORAGE_KEY_INFO) {
        if (info.prefersIndexedDB) {
          try {
            window.localStorage.removeItem(info.key);
          } catch {}
        }
      }

      const { usagePercent: newPercent } = checkQuotaStatus();
      setUsagePercent(newPercent);
      setAvailable(checkQuotaStatus().available);
      setStatus(checkQuotaStatus().status);

      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("weather:cache-cleared", { detail: { clearedAt: Date.now() } }),
        );
      }
      return true;
    } finally {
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

type IndexedDBValue = string | Blob | ArrayBuffer | FormData;

const DB_NAME = "my-weather-pal-db";
const DB_VERSION = 1;

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !window.indexedDB) {
      reject(new Error("IndexedDB not supported"));
      return;
    }
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBRequest).result;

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

    request.onsuccess = (event) => resolve((event.target as IDBRequest).result);
    request.onerror = (event) => reject((event.target as IDBRequest).error);
  });
}

export async function setIndexedDB(
  store: "wallpapers" | "ai-art" | "custom-bg",
  key: string,
  value: IndexedDBValue,
): Promise<void> {
  const db = await openDatabase();
  const transaction = db.transaction(store, "readwrite");
  const os = transaction.objectStore(store);

  const serialized = typeof value === "string" ? value : safeBtoa(value as unknown as string);

  const request = os.put({
    id: key,
    value: serialized,
    lastAccessed: Date.now(),
    storedAt: Date.now(),
    type: typeof value,
  });

  return new Promise<void>((resolve, reject) => {
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

export async function getIndexedDB(
  store: "wallpapers" | "ai-art" | "custom-bg",
  key: string,
): Promise<IndexedDBValue | null> {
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

      let value: IndexedDBValue;
      if (result.type === "string") {
        value = result.value as string;
      } else {
        const binary = safeAtob(result.value as string);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
          bytes[i] = binary.charCodeAt(i);
        }
        value = result.type === "arraybuffer" ? bytes.buffer : bytes.buffer;
      }

      const updateTxn = db.transaction(store, "readwrite");
      const updateStore = updateTxn.objectStore(store);
      updateStore.put(
        {
          id: key,
          value: result.value,
          lastAccessed: Date.now(),
          storedAt: result.storedAt,
          type: result.type,
        },
        key,
      );

      resolve(value);
    };
    request.onerror = () => resolve(null);
  });
}

export async function removeIndexedDB(
  store: "wallpapers" | "ai-art" | "custom-bg",
  key: string,
): Promise<void> {
  const db = await openDatabase();
  const txn = db.transaction(store, "readwrite");
  txn.objectStore(store).delete(key);
  return new Promise<void>((resolve) => {
    txn.oncomplete = () => resolve();
    txn.onerror = () => resolve();
  });
}

export async function clearIndexedDBOldest(
  store: "wallpapers" | "ai-art" | "custom-bg",
  keepCount: number = 20,
): Promise<number> {
  const db = await openDatabase();
  const txn = db.transaction(store, "readwrite");
  const os = txn.objectStore(store);

  return new Promise<number>((resolve) => {
    const entries: Array<{ id: string; lastAccessed: number }> = [];
    const req = os.openCursor();
    req.onsuccess = () => {
      const cursor = req.result;
      if (cursor) {
        entries.push(cursor.value);
        cursor.continue();
      } else {
        entries.sort((a, b) => a.lastAccessed - b.lastAccessed);
        const toRemove = entries.slice(keepCount);
        const deletePromises = toRemove.map((entry) => {
          return new Promise<void>((res) => {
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

export async function clearIndexedDBExceptEssential(): Promise<void> {
  const db = await openDatabase();

  if (db.objectStoreNames.contains("wallpapers")) {
    const txn = db.transaction("wallpapers", "readwrite");
    txn.objectStore("wallpapers").clear();
    await new Promise<void>((resolve) => {
      txn.oncomplete = () => resolve();
      txn.onerror = () => resolve();
    });
  }

  if (db.objectStoreNames.contains("ai-art")) {
    const txn = db.transaction("ai-art", "readwrite");
    txn.objectStore("ai-art").clear();
    await new Promise<void>((resolve) => {
      txn.oncomplete = () => resolve();
      txn.onerror = () => resolve();
    });
  }

  if (db.objectStoreNames.contains("custom-bg")) {
    const txn = db.transaction("custom-bg", "readwrite");
    txn.objectStore("custom-bg").clear();
    await new Promise<void>((resolve) => {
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
};
