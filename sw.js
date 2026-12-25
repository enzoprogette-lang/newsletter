// Service worker: guarda o app no aparelho para abrir na hora (e offline).
// As newsletters em si são salvas pelo app (Cache "nl-data"), não aqui.
const VERSION = 'v2';
const SHELL = `nl-shell-${VERSION}`;
const FILES = [
  './',
  'index.html',
  'app.css',
  'app.js',
  'manifest.webmanifest',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/favicon-32.png',
  'tiles/money.jpg',
  'tiles/investimentos.jpg',
  'tiles/nature.jpg',
  'tiles/ia.jpg',
  'tiles/marketing.jpg',
  'tiles/mktdigital.jpg',
  'tiles/mundo.jpg',
  'tiles/futebol.jpg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL)
      .then((cache) => cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys
        .filter((k) => k.startsWith('nl-shell-') && k !== SHELL)
        .map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Mostra a versão salva na hora e atualiza em segundo plano para a próxima abertura.
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith((async () => {
    const cache = await caches.open(SHELL);
    const key = req.mode === 'navigate' ? 'index.html' : req;
    const cached = await cache.match(key, { ignoreSearch: true });
    const network = fetch(req)
      .then((res) => {
        if (res && res.ok && res.type === 'basic') cache.put(key, res.clone());
        return res;
      })
      .catch(() => null);
    if (cached) {
      event.waitUntil(network);
      return cached;
    }
    const res = await network;
    return res || new Response('Sem conexão', { status: 503, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  })());
});
