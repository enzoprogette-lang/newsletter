// Service worker: guarda o app no aparelho para abrir na hora (e offline) e mostra os avisos
// da rotina. As newsletters em si são salvas pelo app (Cache "nl-data"), não aqui.
importScripts('minha-rotina.js', 'momentos.js'); // textos e horários dos avisos

const VERSION = 'v6';
const SHELL = `nl-shell-${VERSION}`;
const FILES = [
  './',
  'index.html',
  'app.css',
  'app.js',
  'escurecer.js',
  'rotina.css',
  'rotina.js',
  'minha-rotina.js',
  'momentos.js',
  'desenhos.js',
  'abas.js',
  'mostrador.js',
  'editor.js',
  'avisos.js',
  'ficha.js',
  'ideias.js',
  'livre.js',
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
// Avisos da rotina: o servidor manda só o horário; o texto já está no aparelho.
// ---------------------------------------------------------------------------
const FUSO = 'America/Sao_Paulo';

// O servidor toca todo dia nos mesmos horários, e o iPhone corta quem recebe um aviso e não mostra
// nada. Quando o dia não pede aquele momento, vai um recado calmo no lugar.
const CALMO = {
  feito: 'Já está feito.',
  antes: 'É amanhã, neste horário.',
  passou: 'Ficou em Livre, para quando der.',
  leve: 'Opcional: hoje é um dia leve.',
  corrido: 'Opcional: hoje é um dia corrido.',
  descanso: 'Opcional: hoje é dia de descanso.',
  viagem: 'Opcional: é dia de viagem.',
};

self.addEventListener('push', (event) => {
  let dados = {};
  try { dados = (event.data && event.data.json()) || {}; } catch { /* veio sem conteúdo */ }
  event.waitUntil(avisar(dados));
});

async function avisar({ hora, teste }) {
  const { avisos, dia } = await self.Momentos.avisosCopiados();
  const mostrar = (titulo, corpo, tag) => self.registration.showNotification(titulo, {
    body: corpo,
    icon: 'icons/icon-192.png',
    lang: 'pt-BR',
    ...(tag && { tag }),
  });
  if (teste) return mostrar('Avisos ligados', avisos.map((a) => `${a.hora} ${a.texto}`).join('\n'));

  const agora = new Date();
  const quando = hora || maisRecente(avisos, agora);
  const data = self.Momentos.dataDe(agora);
  const desta = avisos.filter((a) => a.hora === quando).map((a) => ({ ...a, como: self.Momentos.noAviso(a, dia, data) }));
  // A lista mudou e o servidor ainda não sabe.
  if (!desta.length) return mostrar('rotina2000s', 'Este horário mudou. Abra o app para reprogramar os avisos.');
  const tocam = desta.filter((a) => a.como === 'toca');
  // Se o mesmo aviso chegar duas vezes no dia, o segundo só substitui o primeiro.
  const tag = (a) => `${a.hora} ${a.titulo} ${data}`;
  if (!tocam.length) return mostrar(desta[0].texto, CALMO[desta[0].como], tag(desta[0]));
  return Promise.all(tocam.map((a) => mostrar(a.titulo, a.corpo, tag(a))));
}

// Sem o horário no aviso, vale o último que passou há menos de uma hora.
function maisRecente(avisos, agora) {
  const min = self.Momentos.minutos(agora.toLocaleTimeString('pt-BR', { timeZone: FUSO, hour: '2-digit', minute: '2-digit' }));
  const [perto] = avisos
    .map((a) => ({ hora: a.hora, atraso: ((min - self.Momentos.minutos(a.hora) + 2160) % 1440) - 720 }))
    .filter((a) => a.atraso >= -3 && a.atraso < 60)
    .sort((a, b) => a.atraso - b.atraso);
  return perto && perto.hora;
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const abertas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (!abertas.length) return self.clients.openWindow('./#dia');
    abertas[0].postMessage({ tipo: 'dia' });
    return abertas[0].focus();
  })());
});
