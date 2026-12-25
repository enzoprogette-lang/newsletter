// Service worker: guarda o app no aparelho para abrir na hora (e offline) e mostra os avisos
// dos suplementos. As newsletters em si são salvas pelo app (Cache "nl-data"), não aqui.
importScripts('minha-rotina.js'); // textos e horários dos avisos

const VERSION = 'v3';
const SHELL = `nl-shell-${VERSION}`;
const FILES = [
  './',
  'index.html',
  'app.css',
  'app.js',
  'rotina.css',
  'rotina.js',
  'minha-rotina.js',
  'avisos.js',
  'fonts/departure-mono.woff2',
  'fonts/geist.woff2',
  'manifest.webmanifest',
  'icons/grao.png',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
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

// ---------------------------------------------------------------------------
// Avisos dos suplementos: o servidor manda só o horário; o texto está em minha-rotina.js.
// ---------------------------------------------------------------------------
const COM_AVISO = self.ROTINA.noite.itens.filter((i) => i.aviso);

self.addEventListener('push', (event) => {
  let dados = {};
  try { dados = (event.data && event.data.json()) || {}; } catch { /* veio sem conteúdo */ }
  event.waitUntil(avisar(dados));
});

function avisar({ hora, teste }) {
  const agora = new Date();
  const item = !teste && (COM_AVISO.find((i) => i.hora === hora) || maisRecente(agora));
  const aviso = item ? item.aviso : {
    titulo: 'Avisos ligados',
    texto: COM_AVISO.map((i) => `${i.hora} ${i.texto}`).join('\n'),
  };
  const dia = agora.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
  return self.registration.showNotification(aviso.titulo, {
    body: aviso.texto,
    icon: 'icons/icon-192.png',
    lang: 'pt-BR',
    // Se o mesmo aviso chegar duas vezes no dia, o segundo só substitui o primeiro.
    ...(item && { tag: `${item.hora} ${dia}` }),
  });
}

// Sem o horário no aviso, vale o último que passou há menos de uma hora.
function maisRecente(agora) {
  const [h, m] = agora.toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' }).split(':');
  const min = h * 60 + Number(m);
  return COM_AVISO.filter((i) => {
    const [ih, im] = i.hora.split(':');
    const atraso = min - (ih * 60 + Number(im));
    return atraso >= -3 && atraso < 60;
  }).pop();
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const abertas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (!abertas.length) return self.clients.openWindow('./#noite');
    abertas[0].postMessage({ tipo: 'noite' });
    return abertas[0].focus();
  })());
});
