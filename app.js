'use strict';

(() => {
  // ---------------------------------------------------------------------------
  // Newsletters do app (a ordem segue a grade: esquerda→direita, cima→baixo).
  // ---------------------------------------------------------------------------
  const NEWSLETTERS = {
    money:         { name: 'Money Stuff',        icon: 'tiles/money.jpg' },
    investimentos: { name: 'Morning Times',      icon: 'tiles/investimentos.jpg',
      signup: 'https://www.moneytimes.com.br/newsletters/' },
    nature:        { name: 'Nature Briefing',    icon: 'tiles/nature.jpg' },
    ia:            { name: 'Rolou na IA',        icon: 'tiles/ia.jpg',
      signup: 'https://rolounaia.com.br/' },
    marketing:     { name: 'Marketing Examples', icon: 'tiles/marketing.jpg' },
    mktdigital:    { name: 'Meio & Mensagem',    icon: 'tiles/mktdigital.jpg',
      signup: 'https://www.meioemensagem.com.br/' },
    mundo:         { name: 'Meio',               icon: 'tiles/mundo.jpg',
      signup: 'https://www.canalmeio.com.br/' },
    // Não é e-mail: mostra os posts do perfil (e os destaques que o servidor separar).
    interativo:    { name: 'Futebol Interativo', icon: 'tiles/futebol.jpg', instagram: 'futebolinterativobr' },
  };
  const ORDER = Object.keys(NEWSLETTERS);

  const GUIDE_UPDATE = 'https://github.com/enzoprogette-lang/newsletter#atualizar-o-servidor';
  const KEY_API = 'nl.api';
  const KEY_SEEN = 'nl.seen';
  const KEY_DATA = 'nl.data';
  const KEY_INTRO = 'nl.intro';
  const DATA_CACHE = 'nl-data';
  const DATA_URL = new URL('__dados__.json', location.href).href;
  const STALE_AFTER = 5 * 60 * 1000;   // ao voltar para o app depois de 5 min, busca de novo
  const TIMEOUT = 30 * 1000;
  const WAIT_FRESH = 12 * 1000;        // tempo máximo esperando dados novos ao abrir uma newsletter
  const OPEN_MS = 500;
  const CLOSE_MS = 420;
  const EMBED_ORIGIN = 'https://www.instagram.com';
  const EMBED_WAIT = 12 * 1000;        // sem resposta do Instagram nesse tempo: mostra o aviso
  const EASE_OPEN = 'cubic-bezier(0.2, 0, 0, 1)';
  const EASE_CLOSE = 'cubic-bezier(0.3, 0, 0.1, 1)';

  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const isStandalone = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  const $ = (sel, root = document) => root.querySelector(sel);
  let keyboardUser = false;
  addEventListener('keydown', () => { keyboardUser = true; }, true);
  addEventListener('pointerdown', () => { keyboardUser = false; }, true);
  const focusIfKeyboard = (node) => { if (keyboardUser && node) node.focus({ preventScroll: true }); };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const ms = (n) => (reduceMotion.matches ? 1 : n);

  const rotina = $('#rotina');
  const letreiro = $('.letreiro');
  const news = $('#news');
  const newsBack = $('.news-voltar', news);
  const newsEdge = $('.news-borda', news);
  const home = $('#home');
  const tiles = [...document.querySelectorAll('.tile')];
  const statusEl = $('#status');
  const reader = $('#reader');
  const sheet = $('.sheet', reader);
  const bar = $('.bar', reader);
  const backBtn = $('.back', reader);
  const barIcon = $('.bar-icon', reader);
  const barName = $('#bar-name');
  const barDate = $('.bar-date', reader);
  const barSubject = $('.bar-subject', reader);
  const scroller = $('.scroller', reader);
  const pagesEl = $('.pages', reader);
  const emptyEl = $('.empty', reader);
  const loaderEl = $('.loader', reader);
  const edge = $('.edge', reader);
  const setup = $('#setup');
  const card = $('.card', setup);
  const form = $('.connect', setup);
  const input = $('#api-url');
  const pasteBtn = $('.paste', setup);
  const connectBtn = $('.primary', form);
  const report = $('.report', setup);
  const connectedEl = $('.connected', setup);

  // ---------------------------------------------------------------------------
  // Estado
  // ---------------------------------------------------------------------------
  const state = {
    api: lsGet(KEY_API) || '',
    data: { at: null, items: {} },
    seen: lsJSON(KEY_SEEN) || {},
    refreshing: null,
    lastSync: 0,
    error: null,
    outdated: false,   // o servidor ainda não conhece todas as newsletters do app
    notes: {},         // avisos do servidor sobre uma fonte específica
    push: undefined,   // notificações: undefined = ainda não sei, null = servidor antigo, objeto = pronto
    news: false,       // a camada das newsletters está aberta
    origin: null,      // aparelho da rotina de onde ela cresceu
    open: null,
    busy: false,
    pendingClose: false,
    ignorePop: false,
    editing: false,
  };

  function lsGet(k) { try { return localStorage.getItem(k); } catch { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch { /* sem espaço */ } }
  function lsDel(k) { try { localStorage.removeItem(k); } catch { /* ok */ } }
  function lsJSON(k) { try { return JSON.parse(lsGet(k) || 'null'); } catch { return null; } }

  // Os textos das newsletters ficam salvos no aparelho para abrir na hora (e offline).
  const store = {
    async load() {
      try {
        if ('caches' in window) {
          const c = await caches.open(DATA_CACHE);
          const r = await c.match(DATA_URL);
          if (r) return await r.json();
        }
      } catch { /* tenta o localStorage */ }
      return lsJSON(KEY_DATA);
    },
    async save(data) {
      const body = JSON.stringify(data);
      try {
        if ('caches' in window) {
          const c = await caches.open(DATA_CACHE);
          await c.put(DATA_URL, new Response(body, { headers: { 'content-type': 'application/json' } }));
          lsDel(KEY_DATA);
          return;
        }
      } catch { /* tenta o localStorage */ }
      lsSet(KEY_DATA, body);
    },
    async clear() {
      try { if ('caches' in window) await caches.delete(DATA_CACHE); } catch { /* ok */ }
      lsDel(KEY_DATA);
    },
  };

  // ---------------------------------------------------------------------------
  // Comunicação com o servidor (Google Apps Script)
  // ---------------------------------------------------------------------------
  class AppError extends Error {
    constructor(kind, detail) {
      super(detail || kind);
      this.kind = kind;
      this.detail = detail || '';
    }
  }

  function errorText(err) {
    switch (err && err.kind) {
      case 'network':
        return 'Não consegui falar com o servidor. Confira a internet e se a implantação do Apps Script está com acesso “Qualquer pessoa”.';
      case 'timeout':
        return 'O servidor demorou demais para responder. Tente de novo em instantes.';
      case 'format':
        return 'O endereço respondeu algo inesperado (talvez uma página de login). Confira se é o endereço /exec e se o acesso está como “Qualquer pessoa”.';
      case 'server':
        return err.detail || 'O servidor encontrou um erro.';
      default:
        return 'Algo deu errado ao atualizar.';
    }
  }

  function errorShort(err) {
    switch (err && err.kind) {
      case 'network': return 'Sem conexão · mostrando o que já foi salvo';
      case 'timeout': return 'Servidor lento · toque para tentar de novo';
      default: return 'Erro ao atualizar · toque para ver';
    }
  }

  async function callApi(api, params) {
    const url = new URL(api);
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
    url.searchParams.set('t', String(Date.now()));
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT);
    let text;
    try {
      const res = await fetch(url.href, { signal: ctrl.signal, cache: 'no-store', credentials: 'omit' });
      text = await res.text();
    } catch (e) {
      throw new AppError(e && e.name === 'AbortError' ? 'timeout' : 'network');
    } finally {
      clearTimeout(timer);
    }
    let json;
    try { json = JSON.parse(text); } catch { throw new AppError('format'); }
    if (!json || json.ok !== true) throw new AppError('server', json && json.error);
    return json;
  }

  function haveParam() {
    return ORDER
      .filter((id) => state.data.items[id] && state.data.items[id].id)
      .map((id) => `${id}:${state.data.items[id].id}`)
      .join(',');
  }

  function apply(json) {
    const items = json.items || {};
    state.outdated = ORDER.some((id) => !(id in items));
    state.notes = json.notes || {};
    state.push = json.avisos || null;
    for (const id of ORDER) {
      const inc = items[id];
      if (!inc || !inc.id) continue;             // nada encontrado: mantém o que já existe
      if (typeof inc.html !== 'string') continue; // "igual ao que você já tem"
      state.data.items[id] = {
        id: String(inc.id),
        subject: inc.subject || '',
        from: inc.from || '',
        date: inc.date || null,
        html: inc.html,
      };
    }
    state.data.at = json.at || new Date().toISOString();
    document.dispatchEvent(new Event('servidor'));
  }

  function refresh(force) {
    if (!state.api) return Promise.resolve();
    if (state.refreshing) return state.refreshing;
    if (!force && Date.now() - state.lastSync < STALE_AFTER) return Promise.resolve();
    state.refreshing = (async () => {
      try {
        const json = await callApi(state.api, { have: haveParam() });
        apply(json);
        state.error = null;
        state.lastSync = Date.now();
        await store.save(state.data);
      } catch (err) {
        state.error = err;
      }
    })().finally(() => {
      state.refreshing = null;
      renderTiles();
      renderStatus();
      syncPages();
      if (setup.classList.contains('open')) renderSetup();
    });
    renderStatus();
    return state.refreshing;
  }

  // ---------------------------------------------------------------------------
  // Tela inicial
  // ---------------------------------------------------------------------------
  // Identifica o que há para ler agora. O Instagram sem destaques do servidor não avisa
  // quando há post novo: nesse caso, o quadrado acende uma vez por dia.
  function currentKey(id) {
    const it = state.data.items[id];
    if (it && it.id) return it.id;
    return NEWSLETTERS[id].instagram ? `dia-${new Date().toLocaleDateString('sv-SE')}` : null;
  }

  function isUnread(id) {
    const key = currentKey(id);
    return !!key && state.seen[id] !== key;
  }

  function markSeen(id) {
    const key = currentKey(id);
    if (!key || state.seen[id] === key) return;
    state.seen[id] = key;
    lsSet(KEY_SEEN, JSON.stringify(state.seen));
  }

  function renderTiles() {
    for (const t of tiles) {
      const id = t.dataset.id;
      if (id === state.open) continue; // o brilho apaga só quando você volta
      const fresh = !state.api || isUnread(id);
      t.classList.toggle('read', !fresh);
      t.setAttribute('aria-label', NEWSLETTERS[id].name + (state.api && isUnread(id) ? ' — edição nova' : ''));
    }
    document.dispatchEvent(new Event('newsletters')); // atualiza os LEDs do aparelho na rotina
  }

  function clock(d) {
    return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  }

  function dayDiff(d) {
    const now = new Date();
    const a = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const b = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    return Math.round((a - b) / 864e5);
  }

  function whenUpdated(iso) {
    const d = new Date(iso);
    if (isNaN(d)) return '';
    const diff = dayDiff(d);
    if (diff === 0) return `às ${clock(d)}`;
    if (diff === 1) return `ontem às ${clock(d)}`;
    return `em ${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}`;
  }

  function whenSent(iso) {
    const d = new Date(iso);
    if (!iso || isNaN(d)) return '';
    const diff = dayDiff(d);
    if (diff === 0) return `hoje, ${clock(d)}`;
    if (diff === 1) return `ontem, ${clock(d)}`;
    if (diff > 1 && diff < 7) return d.toLocaleDateString('pt-BR', { weekday: 'long' });
    return d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', '');
  }

  function renderStatus() {
    let text = '';
    let alert = false;
    if (!state.api) {
      text = 'Toque para conectar ao Gmail';
      alert = true;
    } else if (state.refreshing) {
      text = 'Atualizando…';
    } else if (state.error) {
      text = errorShort(state.error);
      alert = true;
    } else if (state.outdated) {
      text = 'Falta atualizar o servidor · toque para ver';
      alert = true;
    } else if (state.data.at) {
      text = `Atualizado ${whenUpdated(state.data.at)}`;
    }
    statusEl.textContent = text;
    statusEl.classList.toggle('alert', alert);
  }

  // Toque: o quadrado afunda enquanto o dedo está nele.
  for (const t of tiles) {
    let downAt = 0;
    let timer = 0;
    t.addEventListener('pointerdown', (e) => {
      if (e.button > 0) return;
      clearTimeout(timer);
      downAt = performance.now();
      t.classList.add('pressed');
    });
    const release = () => {
      const held = performance.now() - downAt;
      clearTimeout(timer);
      timer = setTimeout(() => t.classList.remove('pressed'), Math.max(0, 110 - held));
    };
    t.addEventListener('pointerup', release);
    t.addEventListener('pointercancel', release);
    t.addEventListener('pointerleave', release);
    t.addEventListener('click', () => openReader(t.dataset.id, t));
  }

  statusEl.addEventListener('click', () => {
    if (state.api && state.error && state.error.kind !== 'server' && state.error.kind !== 'format') {
      refresh(true);
      return;
    }
    openSetup();
  });

  // ---------------------------------------------------------------------------
  // Leitor: cada newsletter vive num iframe isolado (sem scripts), já
  // pré-carregado em segundo plano para abrir instantaneamente.
  // ---------------------------------------------------------------------------
  const pages = {};
  const DOCTYPE = '<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" ' +
    '"http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">\n';
  const INJECT_HEAD = '<meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<meta name="referrer" content="no-referrer">' +
    '<meta name="color-scheme" content="light only">' +
    '<base target="_blank">';
  const INJECT_CSS = [
    ':root{color-scheme:light only!important}',
    'html,body{margin:0!important;height:auto!important;min-height:0!important;' +
      '-webkit-text-size-adjust:100%!important;text-size-adjust:100%!important}',
    'html{overflow:hidden!important;background:#fff}',
    // "anywhere" também vale para a largura mínima das tabelas: um link longo
    // quebra a linha em vez de alargar (e encolher) o e-mail inteiro.
    'body{overflow-wrap:anywhere;word-break:break-word}',
    'img:not([data-nl-keep]){max-width:100%!important;height:auto!important}',
    'img[data-nl-keep]{max-width:100%!important}',
    'table{max-width:100%!important}',
    'pre{white-space:pre-wrap!important}',
  ].join('\n');
  const URL_ATTRS = new Set(['href', 'src', 'action', 'formaction', 'xlink:href', 'background', 'poster', 'srcset']);

  // Regras de "modo escuro" do e-mail são removidas: a página do leitor é branca.
  function stripDarkRules(css) {
    if (!/prefers-color-scheme/i.test(css)) return css;
    const re = /@media[^{]*prefers-color-scheme\s*:\s*dark[^{]*\{/gi;
    let out = '';
    let from = 0;
    let m;
    while ((m = re.exec(css))) {
      out += css.slice(from, m.index);
      let depth = 1;
      let j = re.lastIndex;
      while (j < css.length && depth > 0) {
        const c = css[j++];
        if (c === '{') depth++;
        else if (c === '}') depth--;
      }
      from = j;
      re.lastIndex = j;
    }
    return out + css.slice(from);
  }

  // Layouts de largura fixa (ex.: tabela de 600px) viram fluidos até aquela largura,
  // para o texto ficar no tamanho normal no celular em vez de encolher a página.
  const WIDE = 480;
  function responsify(doc) {
    const px = (v) => (/^\s*\d+(\.\d+)?\s*(px)?\s*$/i.test(v || '') ? parseFloat(v) : 0);
    for (const el of doc.querySelectorAll('[width]')) {
      if (el.tagName === 'IMG') continue;
      const w = px(el.getAttribute('width'));
      if (w >= WIDE) {
        el.removeAttribute('width');
        el.style.setProperty('width', '100%', 'important');
        el.style.setProperty('max-width', `${w}px`, 'important');
      }
    }
    for (const el of doc.querySelectorAll('[style]')) {
      if (el.tagName === 'IMG') continue;
      const st = el.style;
      const w = px(st.width);
      if (w >= WIDE) {
        st.setProperty('width', '100%', 'important');
        if (!px(st.maxWidth)) st.setProperty('max-width', `${w}px`, 'important');
      }
      if (px(st.minWidth) >= WIDE) st.setProperty('min-width', '0', 'important');
    }
  }

  function isSpacer(img) {
    const w = parseInt(img.getAttribute('width') || '', 10);
    const h = parseInt(img.getAttribute('height') || '', 10);
    const src = img.getAttribute('src') || '';
    return (w > 0 && w <= 3) || (h > 0 && h <= 3) ||
      /(spacer|blank|clear|pixel|transparent|1x1)\.(gif|png)/i.test(src);
  }

  function buildDoc(html, msgId) {
    const doc = new DOMParser().parseFromString(html || '', 'text/html');
    doc.querySelectorAll('script, base, meta[http-equiv], meta[name="color-scheme"], ' +
      'meta[name="supported-color-schemes"], iframe, frame, frameset, object, embed, applet')
      .forEach((n) => n.remove());
    for (const el of doc.querySelectorAll('*')) {
      for (const { name, value } of [...el.attributes]) {
        const n = name.toLowerCase();
        if (n.startsWith('on') ||
            (URL_ATTRS.has(n) && /^\s*(javascript|vbscript|data:text\/html)/i.test(value))) {
          el.removeAttribute(name);
        }
      }
    }
    for (const a of doc.querySelectorAll('a[href], area[href]')) {
      a.setAttribute('target', '_blank');
      a.setAttribute('rel', 'noopener noreferrer');
    }
    for (const img of doc.querySelectorAll('img')) {
      if (isSpacer(img)) img.setAttribute('data-nl-keep', '');
    }
    for (const st of doc.querySelectorAll('style')) st.textContent = stripDarkRules(st.textContent);
    responsify(doc);
    const head = doc.head || doc.documentElement.insertBefore(doc.createElement('head'), doc.body);
    head.insertAdjacentHTML('afterbegin', INJECT_HEAD);
    const style = doc.createElement('style');
    style.textContent = INJECT_CSS;
    head.append(style);
    doc.documentElement.setAttribute('data-nl', msgId);
    return DOCTYPE + doc.documentElement.outerHTML;
  }

  function createPage(id) {
    const el = document.createElement('div');
    el.className = 'page';
    el.dataset.id = id;
    const frame = document.createElement('iframe');
    frame.title = NEWSLETTERS[id].name;
    frame.setAttribute('sandbox', 'allow-same-origin allow-popups allow-popups-to-escape-sandbox');
    frame.setAttribute('scrolling', 'no');
    el.append(frame);
    pagesEl.append(el);
    const p = { id, el, frame, msgId: null, ready: false, h: 0, timers: [], embed: null };
    frame.addEventListener('load', () => fit(p));
    if (NEWSLETTERS[id].instagram) addInstagram(p);
    pages[id] = p;
    return p;
  }

  // ---------------------------------------------------------------------------
  // Instagram: usa a incorporação oficial do perfil, que mostra os posts mais
  // recentes sem login. Só é carregada quando você abre o quadrado.
  // ---------------------------------------------------------------------------
  function addInstagram(p) {
    const { name, instagram } = NEWSLETTERS[p.id];
    const title = document.createElement('h2');
    title.textContent = 'Últimos posts';
    const box = document.createElement('div');
    box.className = 'insta-frame';
    const note = document.createElement('p');
    note.className = 'insta-note';
    const link = document.createElement('a');
    link.className = 'primary button';
    link.href = `https://www.instagram.com/${instagram}/`;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'Abrir no Instagram';
    const section = document.createElement('section');
    section.className = 'insta';
    section.setAttribute('aria-label', `Instagram de ${name}`);
    section.append(title, box, note, link);
    p.el.append(section);
    p.frame.hidden = true;
    p.embed = { user: instagram, title, box, note, frame: null, at: 0, ok: false, timer: 0 };
  }

  function loadInstagram(p) {
    const e = p.embed;
    if (e.ok && Date.now() - e.at < STALE_AFTER) return;
    clearTimeout(e.timer);
    e.at = Date.now();
    e.ok = false;
    e.box.hidden = false;
    e.note.textContent = 'Carregando os posts…';
    // Um iframe novo a cada carga: trocar o src do antigo criaria uma entrada no
    // histórico e o gesto de voltar deixaria de fechar o leitor.
    const frame = document.createElement('iframe');
    frame.title = `Posts de @${e.user} no Instagram`;
    frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox');
    frame.setAttribute('scrolling', 'no');
    frame.src = `${EMBED_ORIGIN}/${e.user}/embed/`;
    e.box.replaceChildren(frame);
    e.frame = frame;
    e.timer = setTimeout(() => {
      e.box.hidden = true;
      e.note.textContent = 'O Instagram não respondeu agora. Toque no botão para ver os posts por lá.';
    }, EMBED_WAIT);
  }

  // A incorporação avisa a própria altura por mensagem.
  addEventListener('message', (ev) => {
    if (ev.origin !== EMBED_ORIGIN) return;
    const p = Object.values(pages).find((x) => x.embed && x.embed.frame &&
      x.embed.frame.contentWindow === ev.source);
    if (!p) return;
    let msg = ev.data;
    try { if (typeof msg === 'string') msg = JSON.parse(msg); } catch { return; }
    const h = msg && msg.type === 'MEASURE' && msg.details && Number(msg.details.height);
    if (!(h > 0)) return;
    const e = p.embed;
    clearTimeout(e.timer);
    e.ok = true;
    e.box.hidden = false;
    e.frame.style.height = `${Math.min(Math.ceil(h), 4000)}px`;
    e.note.textContent = '';
  });

  function ensurePage(id) {
    const it = state.data.items[id];
    if (!it && !NEWSLETTERS[id].instagram) return null;
    const p = pages[id] || createPage(id);
    if (!it) return p;
    p.frame.hidden = false;
    if (p.msgId !== it.id) {
      p.msgId = it.id;
      p.ready = false;
      p.h = 0;
      p.timers.forEach(clearTimeout);
      p.timers = [];
      p.frame.style.height = '';
      p.frame.srcdoc = buildDoc(it.html, it.id);
      watchFrame(p, it.id);
    }
    return p;
  }

  let syncTimer = 0;
  function syncPages() {
    clearTimeout(syncTimer);
    const todo = ORDER.filter((id) => state.data.items[id] &&
      (!pages[id] || pages[id].msgId !== state.data.items[id].id));
    if (state.open && todo.includes(state.open)) {
      ensurePage(state.open);
      fillBar(state.open);
      showContent(state.open, false);
    }
    const next = () => {
      const id = todo.shift();
      if (!id) return;
      ensurePage(id);
      syncTimer = setTimeout(next, 180);
    };
    syncTimer = setTimeout(next, 60);
  }

  // Espera o documento do iframe ficar pronto (sem aguardar todas as imagens).
  function watchFrame(p, msgId) {
    const started = performance.now();
    const tick = () => {
      if (p.msgId !== msgId) return;
      const doc = p.frame.contentDocument;
      const ok = doc && doc.documentElement &&
        doc.documentElement.getAttribute('data-nl') === msgId && doc.readyState !== 'loading';
      if (ok) {
        doc.addEventListener('load', () => fit(p), true); // cada imagem que termina de carregar
        fit(p);
        p.ready = true;
        for (const t of [120, 400, 1000, 2500, 5000]) p.timers.push(setTimeout(() => fit(p), t));
        if (state.open === p.id) showContent(p.id, false);
        return;
      }
      if (performance.now() - started < 20000) setTimeout(tick, 30);
    };
    setTimeout(tick, 0);
  }

  // Ajusta o e-mail à largura da tela e o iframe à altura do conteúdo.
  function fit(p) {
    const doc = p.frame.contentDocument;
    if (!doc || !doc.body || doc.documentElement.getAttribute('data-nl') !== p.msgId) return;
    const root = doc.documentElement;
    const body = doc.body;
    const cw = p.frame.clientWidth;
    if (!cw) return;
    body.style.removeProperty('transform');
    body.style.removeProperty('transform-origin');
    body.style.removeProperty('width');
    const sw = Math.max(root.scrollWidth, body.scrollWidth);
    let s = 1;
    if (sw > cw + 1) {
      s = cw / sw;
      body.style.setProperty('width', `${sw}px`, 'important');
      body.style.setProperty('transform-origin', '0 0', 'important');
      body.style.setProperty('transform', `scale(${s})`, 'important');
    }
    const h = Math.max(1, Math.ceil(root.offsetHeight * s));
    if (Math.abs(h - p.h) > 1) {
      p.h = h;
      p.frame.style.height = `${h}px`;
    }
  }

  function refitAll() {
    for (const p of Object.values(pages)) fit(p);
  }

  function fillBar(id) {
    const n = NEWSLETTERS[id];
    const it = state.data.items[id];
    barIcon.src = n.icon;
    barName.textContent = n.name;
    barDate.textContent = it && it.date ? `· ${whenSent(it.date)}` : '';
    barSubject.textContent = it ? it.subject : '';
  }

  function setEmpty(title, text, action) {
    emptyEl.hidden = false;
    $('.empty-title', emptyEl).textContent = title;
    $('.empty-text', emptyEl).textContent = text;
    const old = $('.primary', emptyEl);
    if (old) old.remove();
    if (action) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'primary';
      b.textContent = action.label;
      b.addEventListener('click', action.run);
      emptyEl.append(b);
    }
  }

  function showContent(id, waiting) {
    const it = state.data.items[id];
    const { name, instagram, signup } = NEWSLETTERS[id];
    if (instagram) ensurePage(id);
    for (const p of Object.values(pages)) p.el.classList.toggle('active', p.id === id && !!(it || instagram));
    emptyEl.hidden = true;
    loaderEl.hidden = true;
    pagesEl.classList.remove('waiting');

    // Os posts vêm direto do Instagram: não dependem do Gmail nem do servidor.
    if (instagram) {
      loadInstagram(pages[id]);
      if (it) fit(pages[id]);
      markSeen(id);
      return;
    }
    if (!state.api) {
      setEmpty('Conecte seu Gmail',
        `Assim que o app estiver conectado, a edição mais recente de ${name} aparece aqui.`,
        { label: 'Conectar ao Gmail', run: () => { closeReader('button'); setTimeout(openSetup, ms(CLOSE_MS)); } });
      return;
    }
    if (waiting) {
      loaderEl.hidden = false;
      pagesEl.classList.add('waiting');
      return;
    }
    if (!it) {
      if (state.refreshing) {
        loaderEl.hidden = false;
      } else if (state.error && !state.lastSync) {
        setEmpty('Não foi possível atualizar', errorText(state.error),
          { label: 'Tentar de novo', run: () => { refresh(true); showContent(id, true); } });
      } else if (state.outdated) {
        setEmpty('Falta atualizar o servidor',
          `Seu servidor no Google ainda é a versão antiga e não procura ${name}. Cole nele o Code.gs novo.`,
          { label: 'Ver como atualizar', run: () => window.open(GUIDE_UPDATE, '_blank', 'noopener') });
      } else {
        setEmpty('Nenhuma edição ainda',
          `Assim que a próxima edição de ${name} chegar no seu Gmail, ela aparece aqui sozinha.` +
            (signup ? ' Ainda não assina? É grátis.' : ''),
          signup && { label: `Assinar ${name}`, run: () => window.open(signup, '_blank', 'noopener') });
      }
      return;
    }
    const p = ensurePage(id);
    if (!p.ready) {
      loaderEl.hidden = false;
      pagesEl.classList.add('waiting');
      return;
    }
    fit(p);
    markSeen(id);
  }

  // ---------------------------------------------------------------------------
  // Animações: o quadrado branco cresce e vira a página da newsletter.
  // ---------------------------------------------------------------------------
  function layoutRect(el) {
    let x = 0;
    let y = 0;
    for (let n = el; n; n = n.offsetParent) {
      x += n.offsetLeft;
      y += n.offsetTop;
    }
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    return { left: x, top: y, width: w, height: h, right: x + w, bottom: y + h };
  }

  function insetFor(r, box, radius) {
    return `inset(${r.top - box.top}px ${box.right - r.right}px ${box.bottom - r.bottom}px ` +
      `${r.left - box.left}px round ${radius}px)`;
  }

  function makeFlyer(tile, opening, duration, easing) {
    const img = tile.querySelector('img');
    const a = layoutRect(img);
    const b = barIcon.getBoundingClientRect();
    if (!b.width) return null;
    const f = img.cloneNode(false);
    f.className = 'flyer';
    f.removeAttribute('style');
    Object.assign(f.style, { left: `${b.left}px`, top: `${b.top}px`, width: `${b.width}px`, height: `${b.height}px` });
    document.body.append(f);
    barIcon.style.visibility = 'hidden';
    const atTile = `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width}, ${a.height / b.height})`;
    const frames = opening ? [{ transform: atTile }, { transform: 'none' }] : [{ transform: 'none' }, { transform: atTile }];
    const anim = f.animate(frames, { duration, easing, fill: 'both' });
    return {
      finished: anim.finished.catch(() => {}),
      done() { f.remove(); barIcon.style.visibility = ''; },
    };
  }

  function tileFor(id) {
    return tiles.find((t) => t.dataset.id === id);
  }

  async function openReader(id, tile) {
    if (state.busy || state.open) return;
    state.busy = true;
    state.open = id;
    state.pendingClose = false;
    try { history.pushState({ nl: id }, ''); } catch { /* ok */ }

    const waiting = !NEWSLETTERS[id].instagram && !!state.api && !!state.refreshing && Date.now() - state.lastSync > STALE_AFTER;
    fillBar(id);
    scroller.scrollTop = 0;
    bar.classList.remove('scrolled');
    showContent(id, waiting);

    const dur = ms(OPEN_MS);
    reader.classList.add('open', 'entering');
    reader.setAttribute('aria-hidden', 'false');
    const box = sheet.getBoundingClientRect();
    const from = insetFor(layoutRect(tile), box, tile.offsetWidth * 0.09);
    const to = 'inset(0px 0px 0px 0px round 0px)';
    home.classList.add('behind');
    const fly = makeFlyer(tile, true, dur, EASE_OPEN);
    const grow = sheet.animate([{ clipPath: from }, { clipPath: to }], { duration: dur, easing: EASE_OPEN });
    setTimeout(() => reader.classList.remove('entering'), dur * 0.42);
    await Promise.all([grow.finished.catch(() => {}), fly && fly.finished]);
    if (fly) fly.done();
    focusIfKeyboard(backBtn);
    state.busy = false;

    if (state.pendingClose) {
      closeReader('pop');
      return;
    }
    if (waiting) {
      await Promise.race([state.refreshing, sleep(WAIT_FRESH)]);
      if (state.open === id) {
        fillBar(id);
        showContent(id, false);
      }
    }
  }

  async function closeReader(kind) {
    if (!state.open) return;
    if (state.busy) {
      if (kind === 'pop') state.pendingClose = true;
      return;
    }
    const id = state.open;
    const tile = tileFor(id);
    state.busy = true;
    if (kind !== 'pop' && history.state && history.state.nl) {
      state.ignorePop = true;
      history.back();
    }

    if (kind !== 'swipe') {
      const dur = ms(CLOSE_MS);
      reader.classList.add('leaving');
      const box = sheet.getBoundingClientRect();
      const to = insetFor(layoutRect(tile), box, tile.offsetWidth * 0.09);
      const fly = makeFlyer(tile, false, dur, EASE_CLOSE);
      home.classList.remove('behind');
      const shrink = sheet.animate([{ clipPath: 'inset(0px 0px 0px 0px round 0px)' }, { clipPath: to }],
        { duration: dur, easing: EASE_CLOSE, fill: 'forwards' });
      await Promise.all([shrink.finished.catch(() => {}), fly && fly.finished]);
      if (fly) fly.done();
      shrink.cancel();
    }

    reader.classList.remove('open', 'entering', 'leaving');
    reader.setAttribute('aria-hidden', 'true');
    sheet.style.transform = '';
    sheet.style.boxShadow = '';
    for (const p of Object.values(pages)) p.el.classList.remove('active');
    state.open = null;
    state.busy = false;
    renderTiles();
    focusIfKeyboard(tile);
  }

  backBtn.addEventListener('click', () => closeReader('button'));

  // ---------------------------------------------------------------------------
  // As newsletters ficam numa camada por cima da rotina: o aparelho "Newsletters"
  // cresce até ocupar a tela, e a camada volta para ele ao fechar.
  // ---------------------------------------------------------------------------
  function originInset() {
    const r = layoutRect(state.origin);
    const y = rotina.scrollTop;
    return insetFor({ ...r, top: r.top - y, bottom: r.bottom - y }, news.getBoundingClientRect(), 32);
  }

  function setRoutineBehind(behind) {
    rotina.classList.toggle('behind', behind);
    letreiro.classList.toggle('behind', behind);
  }

  async function openNews(origin) {
    if (state.busy || state.news) return;
    state.busy = true;
    state.news = true;
    state.origin = origin;
    state.pendingClose = false;
    try { history.pushState({ nl: 'news' }, ''); } catch { /* ok */ }

    const dur = ms(OPEN_MS);
    const from = originInset();
    news.classList.add('open', 'entering');
    news.setAttribute('aria-hidden', 'false');
    rotina.inert = true;
    setRoutineBehind(true);
    const grow = news.animate([{ clipPath: from }, { clipPath: 'inset(0px 0px 0px 0px round 0px)' }],
      { duration: dur, easing: EASE_OPEN });
    setTimeout(() => news.classList.remove('entering'), dur * 0.42);
    await grow.finished.catch(() => {});
    focusIfKeyboard(newsBack);
    state.busy = false;

    if (state.pendingClose) closeNews('pop');
    else if (!state.api && !lsGet(KEY_INTRO)) openSetup();
  }

  async function closeNews(kind) {
    if (!state.news) return;
    if (state.busy) {
      if (kind === 'pop') state.pendingClose = true;
      return;
    }
    state.busy = true;
    if (kind !== 'pop' && history.state && history.state.nl) {
      state.ignorePop = true;
      history.back();
    }

    if (kind !== 'swipe') {
      news.classList.add('leaving');
      setRoutineBehind(false);
      const shrink = news.animate([{ clipPath: 'inset(0px 0px 0px 0px round 0px)' }, { clipPath: originInset() }],
        { duration: ms(CLOSE_MS), easing: EASE_CLOSE, fill: 'forwards' });
      await shrink.finished.catch(() => {});
      news.classList.remove('open');
      shrink.cancel();
    }

    news.classList.remove('open', 'entering', 'leaving');
    news.setAttribute('aria-hidden', 'true');
    news.style.transform = '';
    news.style.boxShadow = '';
    rotina.inert = false;
    state.news = false;
    state.busy = false;
    focusIfKeyboard(state.origin);
  }

  newsBack.addEventListener('click', () => closeNews('button'));

  scroller.addEventListener('scroll', () => {
    bar.classList.toggle('scrolled', scroller.scrollTop > 4);
  }, { passive: true });

  addEventListener('popstate', () => {
    if (state.ignorePop) {
      state.ignorePop = false;
      return;
    }
    if (state.open) {
      closeReader('pop');
    } else if (setup.classList.contains('open')) {
      closeSetup();
      if (state.news) history.pushState({ nl: 'news' }, ''); // só o cartão fechou: a camada continua aberta
    } else if (state.news) {
      closeNews('pop');
    }
  });

  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (setup.classList.contains('open')) closeSetup();
    else if (state.open) closeReader('button');
    else if (state.news) closeNews('button');
  });

  // Arrastar da borda esquerda para a direita volta para a tela de trás.
  function swipeBack({ grip, front, behind, dim, enabled, uncover, close }) {
    let drag = null;
    grip.addEventListener('pointerdown', (e) => {
      if (state.busy || !enabled()) return;
      drag = { x0: e.clientX, x: e.clientX, t: e.timeStamp, v: 0, w: front.offsetWidth };
      grip.setPointerCapture(e.pointerId);
      behind.style.transition = 'none';
      front.style.boxShadow = '-10px 0 30px rgb(0 0 0 / 0.35)';
    });
    grip.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const dt = Math.max(1, e.timeStamp - drag.t);
      drag.v = 0.8 * ((e.clientX - drag.x) / dt) + 0.2 * drag.v;
      drag.x = e.clientX;
      drag.t = e.timeStamp;
      const dx = Math.max(0, drag.x - drag.x0);
      const k = Math.min(1, dx / drag.w);
      front.style.transform = `translateX(${dx}px)`;
      behind.style.transform = `scale(${0.94 + 0.06 * k})`;
      behind.style.opacity = String(dim + (1 - dim) * k);
    });
    const end = async () => {
      if (!drag) return;
      const d = drag;
      drag = null;
      const dx = Math.max(0, d.x - d.x0);
      const commit = dx > d.w * 0.32 || (d.v > 0.45 && dx > 24);
      behind.style.transition = '';
      behind.style.transform = '';
      behind.style.opacity = '';
      if (commit) {
        state.busy = true;
        uncover();
        const dur = Math.max(140, Math.min(300, (d.w - dx) / Math.max(d.v, 1.4)));
        const slide = front.animate([{ transform: `translateX(${dx}px)` }, { transform: `translateX(${d.w}px)` }],
          { duration: ms(dur), easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)', fill: 'forwards' });
        await slide.finished.catch(() => {});
        front.style.transform = `translateX(${d.w}px)`;
        slide.cancel();
        state.busy = false;
        await close('swipe');
      } else {
        const back = front.animate([{ transform: `translateX(${dx}px)` }, { transform: 'translateX(0px)' }],
          { duration: ms(220), easing: EASE_CLOSE });
        front.style.transform = '';
        await back.finished.catch(() => {});
        front.style.boxShadow = '';
      }
    };
    grip.addEventListener('pointerup', end);
    grip.addEventListener('pointercancel', end);
  }

  swipeBack({
    grip: edge,
    front: sheet,
    behind: home,
    dim: 0.45,
    enabled: () => state.open,
    uncover: () => home.classList.remove('behind'),
    close: closeReader,
  });
  swipeBack({
    grip: newsEdge,
    front: news,
    behind: rotina,
    dim: 0.35,
    enabled: () => state.news && !state.open,
    uncover: () => setRoutineBehind(false),
    close: closeNews,
  });

  // ---------------------------------------------------------------------------
  // Configuração (colar o endereço do Apps Script)
  // ---------------------------------------------------------------------------
  let installPrompt = null;
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    installPrompt = e;
  });

  function normalizeApi(raw) {
    const m = String(raw || '').match(/https:\/\/script\.google(?:usercontent)?\.com\/[^\s"'<>]+/);
    if (!m) return { ok: false, msg: 'Cole o endereço do Apps Script — ele começa com https://script.google.com/' };
    let u;
    try { u = new URL(m[0]); } catch { return { ok: false, msg: 'Esse endereço não parece válido.' }; }
    u.search = '';
    u.hash = '';
    if (/\/dev\/?$/.test(u.pathname)) {
      return { ok: false, msg: 'Esse é o endereço de teste (termina em /dev). Use o da implantação, que termina em /exec.' };
    }
    if (!/\/s\/[\w-]+\/exec\/?$/.test(u.pathname)) {
      return { ok: false, msg: 'O endereço precisa ser o da implantação do app da Web, terminando em /exec.' };
    }
    return { ok: true, value: u.href.replace(/\/$/, '') };
  }

  function el(tag, props, children) {
    const n = Object.assign(document.createElement(tag), props || {});
    for (const c of [].concat(children || [])) n.append(c);
    return n;
  }

  function renderSetup(message) {
    const connected = !!state.api && !state.editing;
    form.hidden = connected;
    connectedEl.hidden = !connected;
    $('#setup-title').textContent = connected ? 'Suas newsletters' : 'Conectar ao Gmail';
    $('.lead', setup).hidden = connected;
    pasteBtn.hidden = !(navigator.clipboard && navigator.clipboard.readText);

    report.replaceChildren();
    report.hidden = true;
    if (message) {
      report.append(el('p', { className: `msg${message.error ? ' err' : ''}`, textContent: message.text }));
      report.hidden = false;
    }
    if (!state.editing && !isStandalone && isIOS) {
      report.append(el('p', {
        className: 'msg',
        textContent: 'Dica: para usar como app, toque em Compartilhar → “Adicionar à Tela de Início” e conecte pelo ícone novo.',
      }));
      report.hidden = false;
    }
    if (connected) {
      if (state.error) {
        report.append(el('p', { className: 'msg err', textContent: errorText(state.error) }));
      } else if (state.outdated) {
        report.append(el('p', { className: 'msg err' }, [
          'Seu servidor no Google é a versão antiga e não procura todas as newsletters. ',
          el('a', { href: GUIDE_UPDATE, target: '_blank', rel: 'noopener', textContent: 'Veja como atualizar' }),
          ' (2 minutos).',
        ]));
      } else if (state.push === null) {
        report.append(el('p', { className: 'msg err' }, [
          'Seu servidor no Google ainda não manda os avisos da rotina. ',
          el('a', { href: GUIDE_UPDATE, target: '_blank', rel: 'noopener', textContent: 'Veja como atualizar' }),
          '.',
        ]));
      }
      const list = el('ul');
      for (const id of ORDER) {
        const it = state.data.items[id];
        const info = it
          ? `${whenSent(it.date) || 'recebida'} · ${it.subject || 'sem assunto'}`
          : NEWSLETTERS[id].instagram ? `posts de @${NEWSLETTERS[id].instagram}, ao vivo` : 'aguardando a primeira edição';
        list.append(el('li', {}, [
          el('img', { src: NEWSLETTERS[id].icon, alt: '' }),
          el('div', {}, [el('b', { textContent: NEWSLETTERS[id].name }), el('span', { textContent: info })]),
        ]));
      }
      report.append(list);
      if (state.data.at) {
        report.append(el('p', { className: 'msg', textContent: `Atualizado ${whenUpdated(state.data.at)}.` }));
      }
      for (const id of ORDER) {
        if (state.notes[id]) {
          report.append(el('p', { className: 'msg err', textContent: `${NEWSLETTERS[id].name}: ${state.notes[id]}` }));
        }
      }
      report.hidden = false;
      const refreshBtn = $('.refresh-now', setup);
      refreshBtn.disabled = !!state.refreshing;
      refreshBtn.textContent = state.refreshing ? 'Atualizando…' : 'Atualizar agora';
    }
    let install = $('.install', setup);
    if (installPrompt && !isStandalone) {
      if (!install) {
        install = el('button', { type: 'button', className: 'secondary install', textContent: 'Instalar na tela inicial' });
        install.addEventListener('click', async () => {
          installPrompt.prompt();
          installPrompt = null;
          install.remove();
        });
        card.insertBefore(install, $('.help', setup));
      }
    } else if (install) {
      install.remove();
    }
  }

  function openSetup() {
    state.editing = false;
    renderSetup();
    setup.classList.add('open');
    setup.setAttribute('aria-hidden', 'false');
    lsSet(KEY_INTRO, '1');
  }

  function closeSetup() {
    setup.classList.remove('open');
    setup.setAttribute('aria-hidden', 'true');
    input.blur();
  }

  $('.scrim', setup).addEventListener('click', closeSetup);

  pasteBtn.addEventListener('click', async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) input.value = text.trim();
    } catch {
      input.focus();
    }
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const url = normalizeApi(input.value);
    if (!url.ok) {
      renderSetup({ error: true, text: url.msg });
      return;
    }
    connectBtn.disabled = true;
    connectBtn.textContent = 'Conectando…';
    try {
      const json = await callApi(url.value, { have: '' });
      if (url.value !== state.api) {
        state.data = { at: null, items: {} };
        state.seen = {};
        lsSet(KEY_SEEN, '{}');
        for (const p of Object.values(pages)) p.el.remove();
        for (const k of Object.keys(pages)) delete pages[k];
      }
      state.api = url.value;
      lsSet(KEY_API, state.api);
      apply(json);
      state.error = null;
      state.lastSync = Date.now();
      state.editing = false;
      await store.save(state.data);
      renderTiles();
      renderStatus();
      syncPages();
      renderSetup({ text: 'Conectado! As newsletters agora se atualizam sozinhas sempre que você abrir o app.' });
    } catch (err) {
      renderSetup({ error: true, text: errorText(err) });
    } finally {
      connectBtn.disabled = false;
      connectBtn.textContent = 'Conectar';
    }
  });

  $('.refresh-now', setup).addEventListener('click', () => {
    refresh(true);
    renderSetup();
  });

  $('.disconnect', setup).addEventListener('click', () => {
    state.editing = true;
    input.value = '';
    renderSetup();
    input.focus();
  });

  $('.done', setup).addEventListener('click', closeSetup);

  // Arrastar a folha para baixo fecha.
  function dragToClose(sheetCard, close) {
    let drag = null;
    sheetCard.addEventListener('pointerdown', (e) => {
      if (e.target.closest('input, select, label, button, a') || sheetCard.scrollTop > 0) return;
      drag = { y0: e.clientY, dy: 0 };
    });
    sheetCard.addEventListener('pointermove', (e) => {
      if (!drag) return;
      drag.dy = Math.max(0, e.clientY - drag.y0);
      if (drag.dy > 4) {
        sheetCard.style.transition = 'none';
        sheetCard.style.transform = `translateY(${drag.dy}px)`;
      }
    });
    const end = () => {
      if (!drag) return;
      const { dy } = drag;
      drag = null;
      sheetCard.style.transition = '';
      sheetCard.style.transform = '';
      if (dy > 90) close();
    };
    sheetCard.addEventListener('pointerup', end);
    sheetCard.addEventListener('pointercancel', end);
  }

  dragToClose(card, closeSetup);

  // ---------------------------------------------------------------------------
  // Início
  // ---------------------------------------------------------------------------
  addEventListener('resize', () => requestAnimationFrame(refitAll));
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      refresh(false);
      renderStatus();
    }
  });
  addEventListener('pageshow', (e) => { if (e.persisted) refresh(false); });
  addEventListener('online', () => refresh(true));

  async function start() {
    renderTiles();
    renderStatus();
    const saved = await store.load();
    if (saved && saved.items) {
      for (const id of ORDER) {
        if (saved.items[id] && saved.items[id].id) state.data.items[id] = saved.items[id];
      }
      state.data.at = saved.at || null;
    }
    renderTiles();
    if (state.api) refresh(true);
    renderStatus();
    setTimeout(syncPages, 1200); // depois da entrada da rotina, para não disputar com a animação
  }

  // O que a tela da rotina, o editor e os avisos usam daqui.
  self.APP = {
    arrastarParaFechar: dragToClose,
    focar: focusIfKeyboard,
    newsletters: {
      lista: () => ORDER.map((id) => ({ nome: NEWSLETTERS[id].name, icone: NEWSLETTERS[id].icon, nova: isUnread(id) })),
      aberta: () => state.news,
      abrir: openNews,
      async fechar() {
        closeSetup();
        await closeReader('button');
        await closeNews('button');
      },
    },
    servidor: {
      conectado: () => !!state.api,
      avisos: () => state.push,
      chamar: (params) => callApi(state.api, params),
      sincronizar: () => refresh(true),
      conectar: openSetup,
      guia: GUIDE_UPDATE,
    },
  };

  start();

  if ('serviceWorker' in navigator && isSecureContext) {
    addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
})();
