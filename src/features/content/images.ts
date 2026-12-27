/**
 * Pictures of the courses. Each has an address named by the SHA-256 of its bytes, so it never
 * changes: once seen it is kept in the browser's cache (the service worker, src/sw.ts, answers
 * from there). `keepImages` brings the ones not seen yet, so a course reads offline as well.
 */
import type { ImageResolver } from '@/catalog/catalog';
import type { Db } from '@/db/database';
import { API_URL } from '@/features/sync/config';

import { loadInstalled } from './storage';

/** The cache the service worker answers pictures from (the same name in src/sw.ts). */
const IMAGE_CACHE = 'botany-images';
/** Pictures fetched at once, few enough to leave room for the page being read. */
const LANES = 4;

export const imageUrl = (sha256: string) => `${API_URL}/v1/images/${sha256}`;

export const resolveImage: ImageResolver = (image) => ({ uri: imageUrl(image.sha256) });

let keeping = false;

/** Brings every picture of the courses here into the cache, and drops those nothing uses any more. */
export async function keepImages(db: Db): Promise<void> {
  if (keeping || typeof caches === 'undefined' || !navigator.serviceWorker?.controller) return;
  keeping = true;
  try {
    const used = new Set((await loadInstalled(db)).flatMap((s) => Object.values(s.images).map((i) => imageUrl(i.sha256))));
    const cache = await caches.open(IMAGE_CACHE);
    const have = new Set((await cache.keys()).map((r) => new URL(r.url).pathname));
    for (const url of have) if (!used.has(url)) await cache.delete(url);
    const missing = [...used].filter((url) => !have.has(url));
    const lane = async () => {
      for (let url = missing.pop(); url; url = missing.pop()) {
        const response = await fetch(url, { priority: 'low' });
        if (response.ok) await cache.put(url, response);
      }
    };
    await Promise.all(Array.from({ length: LANES }, lane));
  } catch {
    // Offline, or no room left: pictures load as pages show them, and the next sync tries again.
  } finally {
    keeping = false;
  }
}
