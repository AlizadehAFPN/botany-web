/**
 * The service worker: opens the site at once, and without the internet.
 *
 * - The site itself (the page, its code, styles and fonts) is kept whole when a version is
 *   installed, and every page opens from there. A new version is fetched in the background and
 *   takes over the next time a page opens.
 * - Pictures of the courses never change (their address is a fingerprint of their bytes): seen
 *   once, they are kept. `keepImages` (features/content/images.ts) brings the rest and clears old ones.
 * - Backdrops are kept once seen. Everything else under /api always goes to the server.
 */
declare const self: ServiceWorkerGlobalScope;
/** The files of the site, written in by the build (vite.config.ts). */
declare const __SHELL__: string[];
/** Changes when the page itself does. */
declare const __CONTENT__: string;

const FILES = __SHELL__;
/** One cache for each version of the site: its files are named by their content. */
const SHELL = `botany-shell-${fingerprint(__CONTENT__ + FILES.join('|'))}`;
const IMAGES = 'botany-images';
const PHOTOS = 'botany-photos';

function fingerprint(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name.startsWith('botany-shell-') && name !== SHELL).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    if (!url.pathname.startsWith('/api/')) event.respondWith(kept(SHELL, '/', request));
  } else if (url.pathname.startsWith('/api/v1/images/')) {
    event.respondWith(keepOnce(IMAGES, request));
  } else if (url.pathname.startsWith('/backdrops/')) {
    event.respondWith(keepOnce(PHOTOS, request));
  } else if (!url.pathname.startsWith('/api/') && FILES.includes(url.pathname)) {
    event.respondWith(kept(SHELL, url.pathname, request));
  }
});

/** A file of the site from the cache; from the server should the browser have dropped it. */
async function kept(name: string, key: string, request: Request): Promise<Response> {
  return (await (await caches.open(name)).match(key)) ?? fetch(request);
}

/** From the cache, or from the server and into the cache for next time. */
async function keepOnce(name: string, request: Request): Promise<Response> {
  const cache = await caches.open(name);
  const known = await cache.match(request, { ignoreVary: true });
  if (known) return known;
  const response = await fetch(request);
  if (response.status === 200) await cache.put(request, response.clone()).catch(() => {});
  return response;
}
