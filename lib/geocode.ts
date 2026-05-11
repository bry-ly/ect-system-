/**
 * Reverse-geocoder backed by OpenStreetMap Nominatim.
 *
 * Design:
 *   - Single in-memory LRU cache, keyed to 4-decimal rounded coordinates
 *     (~11 m granularity). Duplicate submissions from the same classroom
 *     return instantly.
 *   - Single serialized request queue enforcing the Nominatim usage policy
 *     of ≤1 request per second. Callers simply `await reverseGeocode(...)`
 *     and the queue handles spacing internally.
 *   - 3 s per-request timeout via AbortController.
 *   - On any failure (timeout, HTTP error, parse error, missing user-agent)
 *     returns `null` instead of throwing. The caller (the attendance POST
 *     handler) treats the address as optional.
 *
 * This module is safe to import and call from a Next.js route handler.
 * The queue lives on the module instance, so it persists across requests
 * within a single server process.
 */

const CACHE_MAX = 500;
const ROUND_DIGITS = 4; // ~11 m of precision
const DEFAULT_MIN_INTERVAL_MS = 1100; // Nominatim policy is 1 req/sec; add headroom.
const REQUEST_TIMEOUT_MS = 3000;
const NOMINATIM_URL = "https://nominatim.openstreetmap.org/reverse";

type CacheValue = string | null;

// Simple LRU: a Map preserves insertion order, so re-inserting on access
// moves the key to the "most recently used" end.
const cache = new Map<string, CacheValue>();
let queuePromise: Promise<void> = Promise.resolve();
let lastFetchAt = 0;
let minIntervalMs = DEFAULT_MIN_INTERVAL_MS;

function cacheKey(lat: number, lng: number): string {
  return `${lat.toFixed(ROUND_DIGITS)},${lng.toFixed(ROUND_DIGITS)}`;
}

function getFromCache(key: string): CacheValue | undefined {
  if (!cache.has(key)) return undefined;
  const v = cache.get(key)!;
  cache.delete(key);
  cache.set(key, v);
  return v;
}

function setInCache(key: string, value: CacheValue): void {
  if (cache.has(key)) cache.delete(key);
  cache.set(key, value);
  if (cache.size > CACHE_MAX) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
}

/**
 * Enqueue an async task, running it only after at least MIN_INTERVAL_MS
 * have passed since the previous task's start. Resolves with the task's
 * result (or error).
 */
async function enqueue<T>(fn: () => Promise<T>): Promise<T> {
  const prev = queuePromise;
  let release!: () => void;
  const next = new Promise<void>((r) => (release = r));
  queuePromise = prev.then(() => next);

  await prev;
  const wait = Math.max(0, lastFetchAt + minIntervalMs - Date.now());
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  try {
    lastFetchAt = Date.now();
    return await fn();
  } finally {
    release();
  }
}

async function fetchNominatim(
  lat: number,
  lng: number
): Promise<string | null> {
  const userAgent = process.env.NOMINATIM_USER_AGENT?.trim();
  if (!userAgent) {
    // Nominatim requires a descriptive User-Agent. Fail closed if missing.
    return null;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const url =
      `${NOMINATIM_URL}?format=jsonv2&lat=${encodeURIComponent(String(lat))}` +
      `&lon=${encodeURIComponent(String(lng))}&zoom=18&addressdetails=0`;
    const res = await fetch(url, {
      headers: {
        "User-Agent": userAgent,
        "Accept-Language": "en",
        Accept: "application/json",
      },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { display_name?: unknown };
    if (typeof body.display_name === "string" && body.display_name.length > 0) {
      return body.display_name;
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function reverseGeocode(
  lat: number,
  lng: number
): Promise<string | null> {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const key = cacheKey(lat, lng);
  const cached = getFromCache(key);
  if (cached !== undefined) return cached;

  const result = await enqueue(() => fetchNominatim(lat, lng));
  setInCache(key, result);
  return result;
}

// --- Test hooks -------------------------------------------------------------

/**
 * Reset the module's internal state. Exposed for tests only.
 */
export function __resetGeocoderForTests(): void {
  cache.clear();
  queuePromise = Promise.resolve();
  lastFetchAt = 0;
  minIntervalMs = DEFAULT_MIN_INTERVAL_MS;
}

/**
 * Override the throttle interval. Tests use small values to run quickly.
 */
export function __setGeocoderIntervalForTests(ms: number): void {
  minIntervalMs = ms;
}
