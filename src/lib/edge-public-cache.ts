import "server-only";
import { supabaseConfigured } from "./env";
import { siteUrl } from "./utils";

/** Only call with fixed, versioned keys and deliberately public, JSON-safe projections.
 * Named Cache API storage is shared across Worker isolates in a data center, not globally.
 * No request headers, cookies, user IDs or service credentials are used as cache keys.
 */
export async function edgePublicCache<T>(
  key: string,
  ttlSeconds: number,
  load: () => Promise<T>,
  fallback: () => Promise<T> = load,
): Promise<T> {
  if (!supabaseConfigured()) return fallback();
  let cache: Cache;
  let request: Request;
  try {
    const storage = globalThis.caches as (CacheStorage & { default?: Cache }) | undefined;
    if (!storage?.default) return fallback();
    // Separate production/test databases; use the canonical site origin and a private named cache.
    const db = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).hostname;
    request = new Request(new URL(
      "/__hongbo_internal_cache/v1/" + encodeURIComponent(db) + "/" + encodeURIComponent(key),
      siteUrl(),
    ), { method: "GET" });
    cache = await storage.open("hongbo-public-data-v1");
    const hit = await cache.match(request);
    if (hit) {
      const entry = await hit.json() as { expiresAt: number; value: T };
      if (Number.isFinite(entry.expiresAt) && entry.expiresAt > Date.now() && "value" in entry) return entry.value;
    }
  } catch {
    // Cache unavailable, corrupt or unsupported: database/local fallback remains authoritative.
    return fallback();
  }
  // A failed loader is never stored, and a failed cache write never fails the page.
  const value = await load();
  try {
    await cache.put(request, new Response(JSON.stringify({ expiresAt: Date.now() + ttlSeconds * 1000, value }), {
      headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=" + ttlSeconds },
    }));
  } catch { /* Cache is best effort. */ }
  return value;
}
