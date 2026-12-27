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
  const KEY_OFF = 'nl.fora';           // canais que a pessoa desligou
  const DATA_CACHE = 'nl-data';
  const DATA_URL = new URL('__dados__.json', location.href).href;
  const STALE_AFTER = 5 * 60 * 1000;   // ao voltar para o app depois de 5 min, busca de novo
  const TIMEOUT = 30 * 1000;
  const WAIT_FRESH = 12 * 1000;        // tempo máximo esperando dados novos ao abrir uma newsletter
  const OPEN_MS = 500;
  const CLOSE_MS = 420;
  const EMBED_ORIGIN = 'https://www.instagram.com';
  const EMBED_WAIT = 12 * 1000;        // sem resposta do Instagram nesse tempo: mostra o aviso
  const TILE_RADIUS = '25px';          // cantos dos aparelhos e do leitor, iguais aos do CSS
  const SHEET_RADIUS = '29px 29px 0px 0px';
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

  const { Abas } = self;
  const abas = $('#abas');
  const home = $('#home');
  const tiles = [...document.querySelectorAll('.tile')];
  const statusEl = $('#status');
  const reader = $('#reader');
  const sheet = $('.sheet', reader);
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
    off: lsJSON(KEY_OFF) || [],
    layers: [],        // camadas abertas por cima de uma aba, da de trás para a da frente
    sheets: [],        // folhas que subiram de baixo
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
      if (setupSheet.isOpen()) renderSetup();
    });
    renderStatus();
    return state.refreshing;
  }

  // ---------------------------------------------------------------------------
  // Tela inicial
  // ---------------------------------------------------------------------------
  // Identifica o que há para ler agora. O Instagram sem destaques do servidor não avisa
  // quando há post novo: nesse caso, a luz acende uma vez por dia.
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

  // Os canais que a pessoa escolheu ver.
  const chosen = () => ORDER.filter((id) => !state.off.includes(id));

  function renderTiles() {
    const total = chosen().length;
    home.style.setProperty('--linhas', Math.ceil(total / 2));
    home.style.setProperty('--linhas-largas', Math.ceil(total / 4));
    for (const t of tiles) {
      const id = t.dataset.id;
      t.hidden = state.off.includes(id);
      if (id === state.open) continue; // a luz apaga só quando você volta
      const fresh = !state.api || isUnread(id);
      t.classList.toggle('read', !fresh);
      t.setAttribute('aria-label', NEWSLETTERS[id].name + (state.api && isUnread(id) ? ' — edição nova' : ''));
    }
    document.dispatchEvent(new Event('newsletters')); // atualiza os LEDs do momento de leitura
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

  // Toque: o aparelho afunda enquanto o dedo está nele.
  function sink(t) {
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
  }

  for (const t of tiles) {
    sink(t);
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
    // A letra do app: escurecer.js põe em todos os textos.
    `@font-face{font-family:Geist;src:url("${new URL('fonts/geist.woff2', location.href)}") format("woff2");font-weight:100 900}`,
    'html{font-family:Geist,sans-serif;-webkit-font-smoothing:antialiased}',
  ].join('\n');
  const URL_ATTRS = new Set(['href', 'src', 'action', 'formaction', 'xlink:href', 'background', 'poster', 'srcset']);

  // Regras de "modo escuro" do e-mail são removidas: quem escurece é escurecer.js, igual para todas.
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
      'meta[name="supported-color-schemes"], source[media*="prefers-color-scheme"], ' +
      'iframe, frame, frameset, object, embed, applet')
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
  // recentes sem login. Só é carregada quando você toca nela.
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
    const todo = chosen().filter((id) => state.data.items[id] &&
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
        try { self.escurecer(doc); } catch { /* fica com as cores que veio */ }
        respirar(doc);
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

  // Texto colado na borda ganha margem, para o canto redondo do vidro não cortar a letra.
  function respirar(doc) {
    const colado = [...doc.body.querySelectorAll('*'), doc.body].some((n) => {
      if (![...n.childNodes].some((f) => f.nodeType === 3 && f.data.trim())) return false;
      const r = n.getBoundingClientRect();
      return r.width > 40 && r.height > 9 && r.left + parseFloat(doc.defaultView.getComputedStyle(n).paddingLeft) < 9;
    });
    if (colado) doc.body.style.setProperty('padding', '18px 16px', 'important');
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
    barDate.textContent = it ? whenSent(it.date) : '';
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
  // Animações: o aparelho tocado cresce até virar a tela, e a tela volta para ele.
  // ---------------------------------------------------------------------------
  // Onde o elemento fica na tela, sem contar as animações em andamento.
  function layoutRect(el) {
    let x = el.offsetLeft;
    let y = el.offsetTop;
    for (let n = el.offsetParent; n; n = n.offsetParent) {
      x += n.offsetLeft - n.scrollLeft;
      y += n.offsetTop - n.scrollTop;
    }
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    return { left: x, top: y, width: w, height: h, right: x + w, bottom: y + h };
  }

  function insetFor(r, box, radius) {
    return `inset(${r.top - box.top}px ${box.right - r.right}px ${box.bottom - r.bottom}px ` +
      `${r.left - box.left}px round ${radius})`;
  }

  const wholeInset = (radius) => `inset(0px 0px 0px 0px round ${radius})`;

  // A tela surge por cima do aparelho aos poucos, em vez de trocar de uma vez.
  function grow(node, from, to, duration) {
    return node.animate([{ clipPath: from, opacity: 0 }, { opacity: 1, offset: 0.24 }, { clipPath: to, opacity: 1 }],
      { duration, easing: EASE_OPEN });
  }

  function shrink(node, from, to, duration) {
    return node.animate([{ clipPath: from, opacity: 1 }, { opacity: 1, offset: 0.88 }, { clipPath: to, opacity: 0 }],
      { duration, easing: EASE_CLOSE, fill: 'forwards' });
  }

  function makeFlyer(tile, opening, duration, easing) {
    const img = tile.querySelector('img');
    const box = layoutRect(img);
    const side = Math.min(box.width, box.height); // a figura é quadrada, no meio do vidro
    const b = barIcon.getBoundingClientRect();
    if (!b.width) return null;
    const f = img.cloneNode(false);
    f.className = 'flyer';
    f.removeAttribute('style');
    Object.assign(f.style, { left: `${b.left}px`, top: `${b.top}px`, width: `${b.width}px`, height: `${b.height}px` });
    document.body.append(f);
    const atTile = {
      transform: `translate(${box.left + (box.width - side) / 2 - b.left}px, ${box.top + (box.height - side) / 2 - b.top}px) ` +
        `scale(${side / b.width})`,
      filter: getComputedStyle(img).filter,
    };
    const atBar = { transform: 'none', filter: getComputedStyle(barIcon).filter };
    barIcon.style.visibility = 'hidden';
    img.style.visibility = 'hidden';
    const anim = f.animate(opening ? [atTile, atBar] : [atBar, atTile], { duration, easing, fill: 'both' });
    return {
      finished: anim.finished.catch(() => {}),
      done() { f.remove(); barIcon.style.visibility = ''; img.style.visibility = ''; },
    };
  }

  function tileFor(id) {
    return tiles.find((t) => t.dataset.id === id);
  }

  // Cada tela aberta entra no histórico, para o voltar do celular fechar só ela.
  function pushEntry() {
    try { history.pushState({ nl: 'tela' }, ''); } catch { /* ok */ }
  }

  async function openReader(id, tile) {
    if (state.busy || state.open) return;
    state.busy = true;
    state.open = id;
    state.pendingClose = false;
    pushEntry();

    const waiting = !NEWSLETTERS[id].instagram && !!state.api && !!state.refreshing && Date.now() - state.lastSync > STALE_AFTER;
    fillBar(id);
    scroller.scrollTop = 0;
    showContent(id, waiting);

    const dur = ms(OPEN_MS);
    reader.classList.add('open', 'entering');
    reader.setAttribute('aria-hidden', 'false');
    const box = sheet.getBoundingClientRect();
    const from = insetFor(layoutRect(tile), box, TILE_RADIUS);
    home.classList.add('behind');
    const fly = makeFlyer(tile, true, dur, EASE_OPEN);
    const growing = grow(sheet, from, wholeInset(SHEET_RADIUS), dur);
    setTimeout(() => reader.classList.remove('entering'), dur * 0.42);
    await Promise.all([growing.finished.catch(() => {}), fly && fly.finished]);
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
    state.pendingClose = false;
    if (kind !== 'pop' && history.state && history.state.nl) {
      state.ignorePop = true;
      history.back();
    }

    if (kind !== 'swipe') {
      const dur = ms(CLOSE_MS);
      reader.classList.add('leaving');
      const box = sheet.getBoundingClientRect();
      const to = insetFor(layoutRect(tile), box, TILE_RADIUS);
      const fly = makeFlyer(tile, false, dur, EASE_CLOSE);
      home.classList.remove('behind');
      const shrinking = shrink(sheet, wholeInset(SHEET_RADIUS), to, dur);
      await Promise.all([shrinking.finished.catch(() => {}), fly && fly.finished]);
      if (fly) fly.done();
      shrinking.cancel();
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
    closeNext();
  }

  backBtn.addEventListener('click', () => closeReader('button'));

  // ---------------------------------------------------------------------------
  // Camadas: cada ideia abre por cima da lista. A camada cresce do que foi tocado e volta para
  // ele ao fechar; enquanto isso, a barra das abas sai do caminho.
  // ---------------------------------------------------------------------------
  // behind: o que fica atrás dela; o primeiro também para de responder.
  // onClose: roda antes de fechar e pode devolver outro lugar para onde ela volta.
  function layer({ node, body = node, behind, from, to = '0px', grip, focus, onClose }) {
    let origin = null;
    const isOpen = () => state.layers.includes(me);
    const cover = (on) => {
      for (const n of behind) n.classList.toggle('behind', on);
      abas.classList.toggle('coberta', on);
    };
    const atOrigin = () => insetFor(layoutRect(origin), body.getBoundingClientRect(), from);

    // Responde true quando ela ficou aberta.
    async function open(tapped) {
      if (state.busy || isOpen()) return false;
      state.busy = true;
      state.pendingClose = false;
      state.layers.push(me);
      origin = tapped;
      pushEntry();

      const dur = ms(OPEN_MS);
      const start = atOrigin();
      node.classList.add('open', 'entering');
      node.setAttribute('aria-hidden', 'false');
      behind[0].inert = true;
      cover(true);
      const growing = grow(body, start, wholeInset(to), dur);
      setTimeout(() => node.classList.remove('entering'), dur * 0.42);
      await growing.finished.catch(() => {});
      focusIfKeyboard(focus);
      state.busy = false;
      const undone = state.pendingClose;
      if (undone) close('pop');
      return !undone;
    }

    async function close(kind) {
      if (!isOpen()) return;
      if (state.busy) {
        if (kind === 'pop') state.pendingClose = true;
        return;
      }
      state.busy = true;
      state.pendingClose = false;
      if (kind !== 'pop' && history.state && history.state.nl) {
        state.ignorePop = true;
        history.back();
      }

      origin = (onClose && onClose()) || origin;
      if (kind !== 'swipe') {
        node.classList.add('leaving');
        cover(false);
        const shrinking = shrink(body, wholeInset(to), atOrigin(), ms(CLOSE_MS));
        await shrinking.finished.catch(() => {});
        node.classList.remove('open');
        shrinking.cancel();
      }

      node.classList.remove('open', 'entering', 'leaving');
      node.setAttribute('aria-hidden', 'true');
      body.style.transform = '';
      body.style.boxShadow = '';
      behind[0].inert = false;
      state.layers.pop();
      state.busy = false;
      focusIfKeyboard(origin);
      closeNext();
    }

    const me = { open, close, isOpen };
    swipeBack({
      grip,
      front: body,
      behind: behind[0],
      dim: 0,
      enabled: () => topLayer() === me && !state.open,
      uncover: () => cover(false),
      close,
    });
    return me;
  }

  const topLayer = () => state.layers[state.layers.length - 1];

  // Voltaram duas vezes seguidas: a segunda vale para a tela de baixo.
  function closeNext() {
    if (state.pendingClose && topLayer()) topLayer().close('pop');
  }

  // ---------------------------------------------------------------------------
  // Folhas que sobem de baixo: o "+", a ficha, a revisão, os canais e a conexão.
  // ---------------------------------------------------------------------------
  function bottomSheet({ node, onClose }) {
    const body = $('.card', node);
    let asker = null;       // quem abriu: o foco volta para ele
    const isOpen = () => state.sheets.includes(me);

    function show(on) {
      state.sheets = on ? [...state.sheets, me] : state.sheets.filter((s) => s !== me);
      if (!on && node.contains(document.activeElement)) document.activeElement.blur(); // recolhe o teclado
      node.classList.toggle('open', on);
      node.setAttribute('aria-hidden', String(!on));
      abas.inert = reader.inert = state.sheets.length > 0;
    }

    // from: a folha que dá lugar a esta. As duas usam a mesma entrada do histórico.
    function open(from) {
      if (isOpen()) return;
      asker = from ? from.leave() : document.activeElement;
      if (!from) pushEntry();
      show(true);
      body.scrollTop = 0;
      body.focus({ preventScroll: true });
    }

    function leave() {
      if (isOpen()) { show(false); if (onClose) onClose(); }
      return asker;
    }

    // onClose pode devolver a folha que entra no lugar desta.
    function close(kind = 'button') {
      if (!isOpen()) return;
      show(false);
      const next = onClose && onClose();
      if (next) { next.open(kind === 'pop' ? null : me); return; }
      if (kind !== 'pop' && history.state && history.state.nl) {
        state.ignorePop = true;
        history.back();
      }
      focusIfKeyboard(asker);
    }

    const me = { open, close, isOpen, leave };
    $('.scrim', node).addEventListener('click', () => close());
    dragToClose(body, () => close());
    return me;
  }

  const topSheet = () => state.sheets[state.sheets.length - 1];

  addEventListener('popstate', () => {
    if (state.ignorePop) {
      state.ignorePop = false;
      return;
    }
    if (topSheet()) topSheet().close('pop');
    else if (state.open) closeReader('pop');
    else if (topLayer()) topLayer().close('pop');
  });

  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (topSheet()) topSheet().close();
    else if (state.open) closeReader('button');
    else if (topLayer()) topLayer().close('button');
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

  // Na primeira vez em Leitura, sem nada conectado, a folha da conexão já sobe.
  document.addEventListener('aba', (e) => {
    if (e.detail === 'leitura' && !state.api && !lsGet(KEY_INTRO)) openSetup();
  });

  // ---------------------------------------------------------------------------
  // Quais canais aparecem
  // ---------------------------------------------------------------------------
  const channels = $('#canais');
  const channelsSheet = bottomSheet({ node: channels });
  const channelList = $('ul', channels);

  function renderChannels() {
    const last = chosen().length === 1;
    channelList.replaceChildren(...ORDER.map((id) => {
      const on = !state.off.includes(id);
      const key = el('button', { type: 'button', className: 'chave', disabled: on && last }, [
        el('span', { className: 'tela' }, el('img', { src: NEWSLETTERS[id].icon, alt: '' })),
        el('b', { textContent: NEWSLETTERS[id].name }),
        el('span', { className: 'cursor' }, el('i')),
      ]);
      key.setAttribute('role', 'switch');
      key.setAttribute('aria-checked', String(on));
      key.addEventListener('click', () => {
        state.off = on ? [...state.off, id] : state.off.filter((o) => o !== id);
        lsSet(KEY_OFF, JSON.stringify(state.off));
        renderTiles();
        syncPages();
        renderChannels();
        focusIfKeyboard(channelList.children[ORDER.indexOf(id)].firstChild);
      });
      return el('li', {}, key);
    }));
  }

  $('.escolher').addEventListener('click', () => { renderChannels(); channelsSheet.open(); });
  $('.conexao', channels).addEventListener('click', () => openSetup(channelsSheet));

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
          el('span', { className: 'tela' }, el('img', { src: NEWSLETTERS[id].icon, alt: '' })),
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

  const setupSheet = bottomSheet({ node: setup });

  // from: a folha que dá lugar a esta.
  function openSetup(from) {
    state.editing = false;
    renderSetup();
    setupSheet.open(from);
    lsSet(KEY_INTRO, '1');
  }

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

  $('.done', setup).addEventListener('click', () => setupSheet.close());

  // Arrastar a folha para baixo fecha.
  function dragToClose(sheetCard, close) {
    let drag = null;
    sheetCard.addEventListener('pointerdown', (e) => {
      if (e.target.closest('input, select, textarea, label, button, a') || sheetCard.scrollTop > 0) return;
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
    setTimeout(syncPages, 1200); // depois da entrada da tela, para não disputar com a animação
  }

  // O que as outras telas usam daqui.
  self.APP = {
    quando: whenSent,
    camada: layer,
    folha: bottomSheet,
    // Tem algo por cima da aba Hoje? As animações dela param.
    coberta: () => Abas.atual() !== 'hoje' || state.sheets.length > 0,
    async fecharTudo() {
      while (topSheet()) topSheet().close(); // uma pode dar lugar a outra
      if (state.ignorePop) await new Promise((r) => addEventListener('popstate', r, { once: true }));
      await closeReader('button');
      for (const l of [...state.layers].reverse()) await l.close('button');
    },
    newsletters: {
      lista: () => chosen().map((id) => ({ nome: NEWSLETTERS[id].name, icone: NEWSLETTERS[id].icon, nova: isUnread(id) })),
    },
    servidor: {
      conectado: () => !!state.api,
      avisos: () => state.push,
      chamar: (params) => callApi(state.api, params),
      sincronizar: () => refresh(true),
      conectar: () => openSetup(),
      guia: GUIDE_UPDATE,
    },
  };

  start();

  if ('serviceWorker' in navigator && isSecureContext) {
    addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
})();
