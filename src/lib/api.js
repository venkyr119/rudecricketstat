import { get, set, del } from "idb-keyval";

const CODE_KEY = "rude-organiser-code";
const RETRY_DELAYS_MS = [3000, 5000, 8000];
const WAKE_THRESHOLD_MS = 2500;
const DEFAULT_TIMEOUT_MS = 15000;

const statusListeners = new Set();
let slowRequestCount = 0;
let retryAttempt = 0;

function emitStatus() {
  const snapshot = {
    waking: slowRequestCount > 0,
    attempt: retryAttempt
  };
  for (const listener of statusListeners) {
    try {
      listener(snapshot);
    } catch {
      // ignore listener errors
    }
  }
}

export function onServerStatus(listener) {
  statusListeners.add(listener);
  listener({ waking: slowRequestCount > 0, attempt: retryAttempt });
  return () => statusListeners.delete(listener);
}

export function readCache(key, fallback = null) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function writeCache(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

export async function getStoredOrganiserCode() {
  return (await get(CODE_KEY)) || null;
}

export async function setStoredOrganiserCode(code) {
  if (!code) await del(CODE_KEY);
  else await set(CODE_KEY, code);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableStatus(status) {
  return status === 502 || status === 503 || status === 504;
}

export function isWakeableError(err) {
  if (!err) return false;
  if (isRetryableStatus(err.status)) return true;
  if (err.name === "AbortError" || err.name === "TypeError") return true;
  const msg = String(err.message || "");
  return /failed to fetch|networkerror|load failed|timeout|timed out|offline/i.test(msg);
}

async function fetchWithTimeout(path, init, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(path, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function checkServerHealth(timeoutMs = 4500) {
  try {
    const res = await fetchWithTimeout("/health", { method: "GET", cache: "no-store" }, timeoutMs);
    return res.ok;
  } catch {
    return false;
  }
}

export async function apiFetch(path, options) {
  const {
    organiserCode,
    headers,
    retry,
    trackWake = true,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    ...rest
  } = options || {};

  const method = String(rest.method || "GET").toUpperCase();
  const shouldRetry = retry !== undefined ? Boolean(retry) : method === "GET";
  const maxRetries = shouldRetry ? RETRY_DELAYS_MS.length : 0;

  const finalHeaders = { ...headers };
  if (rest.body && !finalHeaders["content-type"] && !finalHeaders["Content-Type"]) {
    finalHeaders["content-type"] = "application/json";
  }
  if (organiserCode) {
    finalHeaders["x-organiser-code"] = organiserCode;
  }

  let markedSlow = false;
  let slowTimer = null;
  if (trackWake) {
    slowTimer = setTimeout(() => {
      markedSlow = true;
      slowRequestCount += 1;
      emitStatus();
    }, WAKE_THRESHOLD_MS);
  }

  try {
    let lastError = null;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const res = await fetchWithTimeout(path, { ...rest, method, headers: finalHeaders }, timeoutMs);
        const text = await res.text();
        let data = null;
        try {
          data = text ? JSON.parse(text) : null;
        } catch {
          data = null;
        }

        if (!res.ok) {
          const errMsg =
            data && typeof data === "object" && "error" in data
              ? String(data.error)
              : `Request failed (${res.status})`;
          const error = new Error(errMsg);
          error.status = res.status;

          if (shouldRetry && isRetryableStatus(res.status) && attempt < maxRetries) {
            lastError = error;
            if (!markedSlow && trackWake) {
              if (slowTimer) clearTimeout(slowTimer);
              markedSlow = true;
              slowRequestCount += 1;
            }
            retryAttempt = attempt + 1;
            emitStatus();
            await sleep(RETRY_DELAYS_MS[attempt]);
            continue;
          }
          throw error;
        }

        retryAttempt = 0;
        return data;
      } catch (err) {
        lastError = err;
        const canRetry = shouldRetry && isWakeableError(err) && attempt < maxRetries;
        if (canRetry) {
          if (!markedSlow && trackWake) {
            if (slowTimer) clearTimeout(slowTimer);
            markedSlow = true;
            slowRequestCount += 1;
          }
          retryAttempt = attempt + 1;
          emitStatus();
          await sleep(RETRY_DELAYS_MS[attempt]);
          continue;
        }
        throw err;
      }
    }
    throw lastError || new Error("Request failed");
  } finally {
    if (slowTimer) clearTimeout(slowTimer);
    if (markedSlow) {
      slowRequestCount = Math.max(0, slowRequestCount - 1);
      if (slowRequestCount === 0) retryAttempt = 0;
      emitStatus();
    }
  }
}

export function formatShortDate(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export function initials(name) {
  const parts = (name || "?").trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return parts[0].slice(0, 2).toUpperCase();
}
