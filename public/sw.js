// Service Worker free-toolkits (tulisan tangan, tanpa dependensi).
// Tanggung jawab: cache runtime untuk offline + titik tampil notifikasi selesai proses.
// Hasil proses pengguna TIDAK PERNAH masuk cache — hanya aset & halaman situs.
//
// Strategi:
// - Navigasi/halaman : network-first, fallback cache (deploy baru tetap segar).
// - /_astro/*        : cache-first (nama file ber-hash, immutable secara konstruksi).
// - /wasm/*, vendor, ikon, favicon, manifest : stale-while-revalidate.
// - Salinan offline eksplisit per tool (tombol "Simpan untuk offline")
//   tinggal di cache khusus TANPA versi runtime: bump versi runtime
//   tidak boleh menghapus yang sengaja disimpan pengguna. Isinya hanya
//   berkas publik situs dari manifest /offline/<slug>.json; tidak ada
//   precache berat diam-diam — install tetap hanya '/'.
const CACHE_VERSION = 'v5'; // v5: cache offline eksplisit terpisah
const CACHE_PAGES = `free-toolkits-pages-${CACHE_VERSION}`;
const CACHE_ASSETS = `free-toolkits-assets-${CACHE_VERSION}`;
const CACHE_RUNTIME = `free-toolkits-runtime-${CACHE_VERSION}`;
const CACHE_OFFLINE = 'free-toolkits-offline-v1';
const KNOWN_CACHES = [CACHE_PAGES, CACHE_ASSETS, CACHE_RUNTIME, CACHE_OFFLINE];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    // Pra-cache hanya halaman akar sebagai jangkar offline; sisanya runtime cache.
    try {
      const cache = await caches.open(CACHE_PAGES);
      await cache.add('/');
    } catch { /* offline saat install pertama: abaikan */ }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter((n) => (n.startsWith('free-toolkits-') || n.startsWith('fee-toolkits-')) && !KNOWN_CACHES.includes(n))
      .map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});

function isSameOrigin(url) { return url.origin === self.location.origin; }

async function matchOffline(request) {
  const cache = await caches.open(CACHE_OFFLINE);
  return cache.match(request, { ignoreSearch: true });
}

async function networkFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  try {
    const res = await fetch(request);
    if (res.ok) cache.put(request, res.clone());
    return res;
  } catch {
    const hit = await cache.match(request, { ignoreSearch: true });
    if (hit) return hit;
    const offline = await matchOffline(request);
    if (offline) return offline;
    if (request.mode === 'navigate') {
      const home = await cache.match('/');
      if (home) return home;
    }
    throw new Error('offline dan tidak ada di cache');
  }
}

async function cacheFirst(request, cacheName) {
  const offline = await matchOffline(request);
  if (offline) return offline;
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) cache.put(request, res.clone());
  return res;
}

async function staleWhileRevalidate(request, cacheName) {
  const offline = await matchOffline(request);
  if (offline) return offline;
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);
  const network = fetch(request).then((res) => {
    if (res.ok) cache.put(request, res.clone());
    return res;
  }).catch(() => null);
  if (hit) { void network; return hit; }
  const res = await network;
  if (res) return res;
  throw new Error('offline dan tidak ada di cache');
}

// Klik notifikasi "proses selesai": fokuskan tab aplikasi yang sudah ada dan
// arahkan ke halaman tool-nya; bila tidak ada tab, buka jendela baru.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of all) {
      if ('focus' in client) {
        await client.focus();
        if ('navigate' in client) { try { await client.navigate(url); } catch { /* abaikan */ } }
        return;
      }
    }
    await self.clients.openWindow(url);
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (!isSameOrigin(url)) return; // jangan pernah meng-cache lintas origin

  if (request.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('/')) {
    event.respondWith(networkFirst(request, CACHE_PAGES));
  } else if (url.pathname.startsWith('/_astro/')) {
    event.respondWith(cacheFirst(request, CACHE_ASSETS));
  } else if (url.pathname.startsWith('/wasm/') || url.pathname.startsWith('/icons/')
    || url.pathname.startsWith('/fonts/')
    || /^\/(tesseract|ort|models|pdfjs|heic|wawoff2|libarchive|sqlite|libav|contoh)\//.test(url.pathname)
    || url.pathname === '/favicon.svg' || url.pathname === '/apple-touch-icon.png'
    || url.pathname === '/manifest.webmanifest') {
    event.respondWith(staleWhileRevalidate(request, CACHE_RUNTIME));
  } else {
    event.respondWith(networkFirst(request, CACHE_RUNTIME));
  }
});
