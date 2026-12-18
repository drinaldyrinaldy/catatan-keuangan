// Service worker: simpan file aplikasi supaya bisa dibuka offline.
// Naikkan VERSION setiap kali ada perubahan file supaya HP mengambil versi baru.
const VERSION = 'v12';
const FILES = [
  './',
  './index.html',
  './styles.css',
  './manifest.webmanifest',
  './src/app.js',
  './src/parser.js',
  './src/store.js',
  './src/data.js',
  './src/receipt.js',
  './src/scan.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Ambil dari jaringan dulu (biar selalu versi terbaru), pakai cache kalau offline.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    // no-cache: selalu cek ke server dulu supaya update langsung masuk, bukan versi lama dari cache browser.
    fetch(e.request, { cache: 'no-cache' })
      .then((res) => {
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true })),
  );
});
