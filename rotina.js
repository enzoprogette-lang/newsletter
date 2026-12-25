'use strict';

// Tela principal: monta os aparelhos da rotina com os textos de minha-rotina.js.
(() => {
  const R = self.ROTINA;
  const APP = self.APP;
  const SVG = 'http://www.w3.org/2000/svg';
  const semMovimento = matchMedia('(prefers-reduced-motion: reduce)');

  // ---------------------------------------------------------------------------
  // Desenhos em pontos de LED (X = ponto aceso)
  // ---------------------------------------------------------------------------
  const ICONES = {
    gota: ['.....X.....', '.....X.....', '....XXX....', '....XXX....', '...XXXXX...', '..XXXXXXX..', '..XXXXXXX..', '..X.XXXXX..', '..XX.XXXX..', '...XXXXX...', '....XXX....'],
    controle: ['...........', '...........', '..XXXXXXX..', '.XXXXXXXXX.', 'XX.XXXXX.XX', 'X...XXX.X.X', 'XX.XXXXX.XX', 'XXXXXXXXXXX', 'XXXX...XXXX', '.XX.....XX.', '...........'],
    livro: ['...........', '.XXX...XXX.', 'X...X.X...X', 'X....X....X', 'X.XX.X.XX.X', 'X....X....X', 'X.XX.X.XX.X', 'X....X....X', 'XXXX.X.XXXX', '....XXX....', '...........'],
    picareta: ['...XXXXX...', '..XXXXXXX..', '.......XXX.', '......XXXX.', '.....XX.XXX', '....XX...XX', '...XX....XX', '..XX.....XX', '.XX......X.', 'XX.........', 'X..........'],
    chip: ['...X.X.X...', '...X.X.X...', '..XXXXXXX..', 'XXX.....XXX', '..X.XXX.X..', 'XXX.XXX.XXX', '..X.XXX.X..', 'XXX.....XXX', '..XXXXXXX..', '...X.X.X...', '...X.X.X...'],
    estrutura: ['....XXX....', '....X.X....', '....XXX....', '.....X.....', '.....X.....', '.XXXXXXXXX.', '.X...X...X.', '.X...X...X.', 'XXX.XXX.XXX', 'X.X.X.X.X.X', 'XXX.XXX.XXX'],
    dolar: ['.....X.....', '.....X.....', '...XXXXX...', '..X..X..X..', '..X..X.....', '...XXXXX...', '.....X..X..', '..X..X..X..', '...XXXXX...', '.....X.....', '.....X.....'],
    casa: ['.....X.....', '....X.X....', '...X...X...', '..X.....X..', '.X.......X.', 'XX.......XX', '.X..XXX..X.', '.X..X.X..X.', '.X..X.X..X.', '.X..X.X..X.', '.XXXXXXXXX.'],
    halter: ['...........', '...........', '.XX.....XX.', '.XX.....XX.', 'XXX.....XXX', 'XXXXXXXXXXX', 'XXX.....XXX', '.XX.....XX.', '.XX.....XX.', '...........', '...........'],
    relogio: ['...XXXXX...', '...XXXXX...', '..XXXXXXX..', '.X.......X.', '.X...X...X.', '.X...X...XX', '.X...XXX.XX', '.X.......X.', '..XXXXXXX..', '...XXXXX...', '...XXXXX...'],
    talher: ['X.X.X...XX.', 'X.X.X..XXX.', 'X.X.X..XXX.', 'X.X.X..XXX.', '.XXX...XXX.', '..X....XXX.', '..X.....XX.', '..X.....XX.', '..X.....XX.', '..X.....XX.', '..X.....XX.'],
    filme: ['...........', 'XXXXXXXXXXX', 'X.........X', 'X...X.....X', 'X...XXX...X', 'X...XXXX..X', 'X...XXX...X', 'X...X.....X', 'X.........X', 'XXXXXXXXXXX', '...........'],
    copo: ['....XXX....', '....XXX....', '..XXXXXXX..', '..X.....X..', '..X.....X..', '..XXXXXXX..', '..XXXXXXX..', '..XXXXXXX..', '...XXXXX...', '...XXXXX...', '...XXXXX...'],
    capsula: ['.......XXX.', '......X...X', '.....X....X', '....XX....X', '...XXXX..X.', '..XXXXXXX..', '.XXXXXXX...', 'XXXXXXX....', 'XXXXXX.....', 'XXXXX......', '.XXX.......'],
    lua: ['....XXX....', '..XXX......', '.XXX.......', '.XXX.......', 'XXX........', 'XXX........', 'XXXX.....X.', '.XXXX..XXX.', '.XXXXXXXXX.', '..XXXXXXX..', '....XXX....'],
  };

  const DIGITOS = {
    0: ['.XXXX.', 'X....X', 'X....X', 'X....X', 'X....X', 'X....X', 'X....X', 'X....X', '.XXXX.'],
    1: ['...X..', '..XX..', '.X.X..', '...X..', '...X..', '...X..', '...X..', '...X..', '.XXXXX'],
    2: ['.XXXX.', 'X....X', '.....X', '.....X', '...XX.', '..X...', '.X....', 'X.....', 'XXXXXX'],
    3: ['.XXXX.', 'X....X', '.....X', '.....X', '..XXX.', '.....X', '.....X', 'X....X', '.XXXX.'],
    4: ['....X.', '...XX.', '..X.X.', '.X..X.', 'X...X.', 'X...X.', 'XXXXXX', '....X.', '....X.'],
    5: ['XXXXXX', 'X.....', 'X.....', 'XXXXX.', '.....X', '.....X', '.....X', 'X....X', '.XXXX.'],
    6: ['.XXXX.', 'X....X', 'X.....', 'X.....', 'XXXXX.', 'X....X', 'X....X', 'X....X', '.XXXX.'],
    7: ['XXXXXX', '.....X', '.....X', '....X.', '....X.', '...X..', '...X..', '..X...', '..X...'],
    8: ['.XXXX.', 'X....X', 'X....X', 'X....X', '.XXXX.', 'X....X', 'X....X', 'X....X', '.XXXX.'],
    9: ['.XXXX.', 'X....X', 'X....X', 'X....X', '.XXXXX', '.....X', '.....X', 'X....X', '.XXXX.'],
    ':': ['.', '.', 'X', '.', '.', '.', 'X', '.', '.'],
  };

  function el(tag, props, ...filhos) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) if (v != null && v !== false) n.setAttribute(k, v);
    n.append(...filhos.filter((f) => f != null && f !== false));
    return n;
  }

  function svg(tag, props, ...filhos) {
    const n = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(props || {})) n.setAttribute(k, v);
    n.append(...filhos);
    return n;
  }

  // Um caminho só para todos os pontos acesos e outro para os apagados.
  function matriz(linhas, { passo = 3.1, ponto = 2.3, classe = '' } = {}) {
    let on = '';
    let off = '';
    linhas.forEach((linha, y) => [...linha].forEach((c, x) => {
      const d = `M${((x + 0.5) * passo).toFixed(2)} ${((y + 0.5) * passo).toFixed(2)}h.01`;
      if (c === 'X') on += d; else off += d;
    }));
    const w = (linhas[0].length * passo).toFixed(2);
    const h = (linhas.length * passo).toFixed(2);
    const aceso = svg('path', { class: 'on', d: on, 'stroke-width': ponto });
    if (classe === 'laranja') aceso.setAttribute('style', 'stroke:url(#led-laranja)');
    return svg('svg', { class: `matriz ${classe}`, width: w, height: h, viewBox: `0 0 ${w} ${h}`, 'aria-hidden': 'true' },
      svg('path', { class: 'off', d: off, 'stroke-width': ponto }), aceso);
  }

  function numero(texto, opcoes) {
    const linhas = Array(9).fill('');
    [...texto].forEach((c, i) => DIGITOS[c].forEach((l, y) => { linhas[y] += (i ? '..' : '') + l; }));
    return matriz(linhas, opcoes);
  }

  // Cores dos LEDs e do arco do mostrador, usadas por todos os desenhos.
  document.body.append(svg('svg', { width: 0, height: 0, 'aria-hidden': 'true', style: 'position:absolute' },
    svg('defs', {},
      svg('linearGradient', { id: 'led-laranja', x1: 0, y1: 0, x2: 0, y2: 1 },
        svg('stop', { offset: 0, 'stop-color': '#ffc79c' }),
        svg('stop', { offset: 0.45, 'stop-color': '#ff7a2c' }),
        svg('stop', { offset: 1, 'stop-color': '#d9520a' })),
      svg('linearGradient', { id: 'arco', x1: -126, y1: 0, x2: 126, y2: 0, gradientUnits: 'userSpaceOnUse' },
        svg('stop', { offset: 0, 'stop-color': '#ff6a1a', 'stop-opacity': 0 }),
        svg('stop', { offset: 0.2, 'stop-color': '#ff7a2c', 'stop-opacity': 0.85 }),
        svg('stop', { offset: 0.5, 'stop-color': '#ffb888' }),
        svg('stop', { offset: 0.8, 'stop-color': '#ff7a2c', 'stop-opacity': 0.85 }),
        svg('stop', { offset: 1, 'stop-color': '#ff6a1a', 'stop-opacity': 0 })))));

  // ---------------------------------------------------------------------------
  // Letreiro: a frase é lida da letra em pixels e redesenhada ponto por ponto.
  // ---------------------------------------------------------------------------
  const COLUNA_MS = 33;    // tempo de cada coluna: mais alto, mais devagar
  const PAUSA_MS = 1600;   // antes de começar a andar
  const FOLGA = 34;        // colunas vazias entre uma volta e outra

  async function pontosDaFrase(texto) {
    const fonte = '44px "Departure Mono"';          // 4 px por ponto da letra
    await document.fonts.load(fonte, texto);
    if (!document.fonts.check(fonte, texto)) throw new Error('sem a letra do letreiro');
    const c = document.createElement('canvas');
    let g = c.getContext('2d');
    g.font = fonte;
    c.width = Math.ceil(g.measureText(texto).width / 4) * 4;
    c.height = 72;
    g = c.getContext('2d', { willReadFrequently: true });
    g.font = fonte;
    g.fillText(texto, 0, 48);
    const { data } = g.getImageData(0, 0, c.width, c.height);
    const pontos = [];
    let topo = 99;
    let base = 0;
    for (let y = 0; y < 18; y++) {
      for (let x = 0; x < c.width / 4; x++) {
        if (data[((y * 4 + 2) * c.width + x * 4 + 2) * 4 + 3] < 128) continue;
        pontos.push([x, y]);
        topo = Math.min(topo, y);
        base = Math.max(base, y);
      }
    }
    if (!pontos.length) throw new Error('frase vazia');
    return { pontos, colunas: c.width / 4, topo, linhas: base - topo + 1 };
  }

  async function letreiro(raiz, texto) {
    const vidro = el('div', { class: 'letreiro-vidro' });
    raiz.append(vidro);
    document.querySelector('#rotina h1').after(el('p', { class: 'sr-only' }, texto)); // para leitores de tela
    const parado = () => vidro.replaceChildren(el('span', { class: 'letreiro-fixo' }, texto));
    if (semMovimento.matches) { parado(); return; }

    let frase;
    try { frase = await pontosDaFrase(texto); } catch { parado(); return; }

    const tela = el('canvas');
    const g = tela.getContext('2d');
    const faixa = document.createElement('canvas');
    const miolo = document.createElement('canvas');
    const fundo = document.createElement('canvas');
    vidro.append(tela);
    let P = 0;          // tamanho de cada ponto, em pixels da tela
    let colunas = 0;
    let cor = null;

    const desenhaPontos = (c, raio, cor2, brilho) => {
      c.width = frase.colunas * P;
      c.height = tela.height;
      const k = c.getContext('2d');
      const margem = Math.round((tela.height / P - frase.linhas) / 2);
      k.fillStyle = cor2;
      if (brilho) { k.shadowColor = cor2; k.shadowBlur = brilho; }
      for (const [x, y] of frase.pontos) {
        k.beginPath();
        k.arc((x + 0.5) * P, (y - frase.topo + margem + 0.5) * P, raio, 0, 7);
        k.fill();
      }
    };

    const montar = () => {
      const dpr = Math.min(3, devicePixelRatio || 1);
      P = Math.max(2, Math.round(2.65 * dpr));
      const linhas = Math.floor((vidro.clientHeight * dpr) / P);
      colunas = Math.floor((vidro.clientWidth * dpr) / P);
      tela.width = colunas * P;
      tela.height = linhas * P;
      tela.style.width = `${tela.width / dpr}px`;
      tela.style.height = `${tela.height / dpr}px`;
      desenhaPontos(faixa, P * 0.42, '#fff', P * 1.5);
      desenhaPontos(miolo, P * 0.24, '#ffd9bb', 0);
      fundo.width = tela.width;
      fundo.height = tela.height;
      const f = fundo.getContext('2d');
      f.fillStyle = 'rgb(255 255 255 / 0.065)';
      for (let y = 0; y < linhas; y++) {
        for (let x = 0; x < colunas; x++) {
          f.beginPath();
          f.arc((x + 0.5) * P, (y + 0.5) * P, P * 0.36, 0, 7);
          f.fill();
        }
      }
      // Cinza nas pontas, laranja no meio: a frase esquenta ao passar.
      cor = g.createLinearGradient(0, 0, tela.width, 0);
      cor.addColorStop(0, '#807d78');
      cor.addColorStop(0.24, '#e0621c');
      cor.addColorStop(0.5, '#ff7d30');
      cor.addColorStop(0.76, '#e0621c');
      cor.addColorStop(1, '#807d78');
    };

    const volta = frase.colunas + FOLGA;
    const inicio = () => Math.round(colunas * 0.1);
    let passo = 0;

    const pintar = () => {
      g.globalCompositeOperation = 'source-over';
      g.clearRect(0, 0, tela.width, tela.height);
      const x0 = inicio() - (passo % volta);
      const copias = [x0 - volta, x0, x0 + volta].filter((x) => x < colunas && x + frase.colunas > 0);
      for (const x of copias) g.drawImage(faixa, x * P, 0);
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = cor;
      g.fillRect(0, 0, tela.width, tela.height);
      g.globalCompositeOperation = 'destination-over';
      g.drawImage(fundo, 0, 0);
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = 0.5;
      for (const x of copias) g.drawImage(miolo, x * P, 0);
      g.globalAlpha = 1;
    };

    montar();
    pintar();

    let ultimo = 0;
    let espera = PAUSA_MS;
    const quadro = (t) => {
      requestAnimationFrame(quadro);
      const dt = Math.min(200, t - ultimo);
      if (APP.newsletters.aberta()) { ultimo = t; return; }
      if (espera > 0) { espera -= dt; ultimo = t; return; }
      if (dt < COLUNA_MS - 4) return;
      ultimo = t;
      passo++;
      pintar();
    };
    requestAnimationFrame((t) => { ultimo = t; quadro(t); });
    addEventListener('resize', () => { montar(); pintar(); });
  }

  // ---------------------------------------------------------------------------
  // Horários e situações de rotina diversas
  // ---------------------------------------------------------------------------
  const placa = (id, titulo) => el('header', { class: 'placa' },
    el('h2', { class: 'gravado', id }, titulo), el('span', { class: 'furos', 'aria-hidden': 'true' }));

  function visor({ icone, texto, nota, larga }) {
    return el('li', { class: `tela visor${nota || larga ? ' largo' : ''}` },
      matriz(ICONES[icone]),
      nota
        ? el('div', {}, el('p', { class: 'visor-texto' }, texto), el('p', { class: 'nota' }, nota))
        : el('p', { class: 'visor-texto' }, texto));
  }

  function widgetDiversas({ titulo, posTreino, livres }) {
    const p = livres.prioridade;
    return el('section', { class: 'aparelho', id: 'diversas', 'aria-labelledby': 't-diversas' },
      el('span', { class: 'disco', 'aria-hidden': 'true' }),
      placa('t-diversas', titulo),
      el('div', { class: 'tela linha' },
        matriz(ICONES[posTreino.icone]),
        el('div', {},
          el('h3', { class: 'rotulo' }, posTreino.titulo),
          el('p', { class: 'forte' }, posTreino.texto))),
      el('div', { class: 'secao' }, el('h3', { class: 'gravado' }, livres.titulo)),
      el('div', { class: 'tela prioridade' },
        el('div', { class: 'prioridade-topo' },
          numero(p.numero, { passo: 6.2, ponto: 4.7, classe: 'laranja' }),
          el('p', { class: 'rotulo' }, p.selo)),
        el('p', { class: 'analisar' }, p.texto),
        el('ul', { class: 'times' }, ...p.lista.map((t) => el('li', {}, t))),
        el('p', { class: 'nota' }, p.nota)),
      el('ul', { class: 'visores' }, ...livres.itens.map(visor)));
  }

  // ---------------------------------------------------------------------------
  // Parte da noite: o ponteiro é a hora de agora; aceso, o próximo horário.
  // ---------------------------------------------------------------------------
  const ANGULO = 38;            // do centro até o primeiro e o último horário
  const RAIO = 178;
  const EIXO = 26;              // o eixo do ponteiro fica abaixo da tela
  const VIRADA = 5 * 60;        // às 05:00 o mostrador volta para o começo da noite
  const TOLERANCIA = 10;        // minutos em que um horário continua aceso depois de chegar

  const minutos = (hora) => { const [h, m] = hora.split(':').map(Number); return h * 60 + m; };

  function widgetNoite({ titulo, itens }) {
    const marcados = itens.filter((i) => i.hora);
    const inicio = minutos(marcados[0].hora);
    const fim = minutos(marcados[marcados.length - 1].hora);
    const angulo = (min) => -ANGULO + (2 * ANGULO * (min - inicio)) / (fim - inicio);
    const ponto = (min, r) => {
      const a = (angulo(min) * Math.PI) / 180;
      return [(r * Math.sin(a)).toFixed(2), (EIXO - r * Math.cos(a)).toFixed(2)];
    };
    const risco = (min, de, ate, classe) => {
      const [x1, y1] = ponto(min, de);
      const [x2, y2] = ponto(min, ate);
      return svg('line', { class: classe, x1, y1, x2, y2 });
    };

    const tiques = [];
    for (let m = inicio; m <= fim; m += 15) {
      if (!marcados.some((i) => minutos(i.hora) === m)) tiques.push(risco(m, RAIO - 5, RAIO + 1, 'tique'));
    }
    const [ax, ay] = ponto(inicio - 26, RAIO);
    const [bx, by] = ponto(fim + 26, RAIO);
    const horas = marcados.map((i) => {
      const [x, y] = ponto(minutos(i.hora), RAIO + 22);
      const t = svg('text', { x, y: Number(y) + 4 });
      t.textContent = i.hora;
      return t;
    });
    const agulha = el('div', { class: 'agulha' });
    const visorAgora = el('div', { class: 'agora' });

    const linhas = itens.map((i) => el('li', { class: 'passo' },
      i.hora ? el('time', { datetime: i.hora }, i.hora) : el('span', { class: 'quando' }, i.quando),
      el('div', {}, el('p', { class: 'passo-texto' }, i.texto), i.nota && el('p', { class: 'nota' }, i.nota)),
      matriz(ICONES[i.icone], { passo: 2.7, ponto: 2, classe: i.aviso ? 'laranja' : '' })));

    let aceso = null;
    const atualizar = () => {
      const d = new Date();
      let min = d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
      if (min < VIRADA) min += 1440;
      const a = Math.max(-ANGULO - 6, Math.min(ANGULO + 6, angulo(min)));
      agulha.style.transform = `rotate(${a.toFixed(2)}deg)`;
      const alvo = marcados.find((i) => min <= minutos(i.hora) + TOLERANCIA) || marcados[marcados.length - 1];
      if (alvo === aceso) return;
      aceso = alvo;
      visorAgora.replaceChildren(
        numero(alvo.hora, { passo: 5, ponto: 3.8, classe: 'quente' }),
        el('p', { class: 'varredura' }, alvo.texto));
      marcados.forEach((i, n) => {
        horas[n].setAttribute('class', i === alvo ? 'alvo' : minutos(i.hora) < minutos(alvo.hora) ? 'passou' : '');
      });
      itens.forEach((i, n) => linhas[n].classList.toggle('alvo', i === alvo));
    };

    const secao = el('section', { class: 'aparelho', id: 'noite', 'aria-labelledby': 't-noite' },
      placa('t-noite', titulo),
      el('div', { class: 'tela ponteiro', 'aria-hidden': 'true' },
        el('div', { class: 'mostrador' },
          svg('svg', { class: 'escala', width: 1, height: 1 },
            svg('path', { class: 'arco', d: `M${ax} ${ay}A${RAIO} ${RAIO} 0 0 1 ${bx} ${by}`, stroke: 'url(#arco)' }),
            ...tiques,
            ...marcados.map((i) => risco(minutos(i.hora), RAIO - 15, RAIO + 9, 'marco')),
            ...horas),
          agulha),
        visorAgora),
      el('ol', { class: 'tela passos' }, ...linhas),
      self.Avisos.chave(itens.filter((i) => i.aviso)));

    setTimeout(atualizar, semMovimento.matches ? 0 : 420);   // o ponteiro sai do repouso à vista
    setInterval(atualizar, 15000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) atualizar(); });
    return secao;
  }

  // ---------------------------------------------------------------------------
  // Newsletters: um LED por newsletter, aceso quando há edição nova.
  // ---------------------------------------------------------------------------
  function widgetNewsletters() {
    const seta = svg('svg', { viewBox: '0 0 24 24', width: 22, height: 22, 'aria-hidden': 'true' },
      svg('path', { d: 'M5 12h14m-6-6l6 6-6 6', fill: 'none', stroke: 'currentColor', 'stroke-width': 2.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
    const canais = el('span', { class: 'tela canais', 'aria-hidden': 'true' });
    const botao = el('button', { class: 'aparelho abre', id: 'abrir-news', type: 'button' },
      el('span', { class: 'placa' },
        el('span', { class: 'forte' }, 'Newsletters'),
        el('span', { class: 'tecla' }, seta)),
      canais);

    const atualizar = () => {
      const lista = APP.newsletters.lista();
      if (canais.childElementCount !== lista.length) {
        canais.replaceChildren(...lista.map((n) => el('span', { class: 'canal' }, el('img', { src: n.icone, alt: '', draggable: 'false' }), el('i'))));
      }
      lista.forEach((n, i) => canais.children[i].classList.toggle('nova', n.nova));
      const novas = lista.filter((n) => n.nova).length;
      botao.setAttribute('aria-label', 'Abrir Newsletters' + (novas ? `, ${novas} ${novas === 1 ? 'edição nova' : 'edições novas'}` : ''));
    };
    document.addEventListener('newsletters', atualizar);
    atualizar();

    const solta = () => setTimeout(() => botao.classList.remove('pressed'), 110);
    botao.addEventListener('pointerdown', (e) => { if (!(e.button > 0)) botao.classList.add('pressed'); });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) botao.addEventListener(ev, solta);
    botao.addEventListener('click', () => APP.newsletters.abrir(botao));
    return botao;
  }

  // ---------------------------------------------------------------------------
  // Início
  // ---------------------------------------------------------------------------
  document.querySelector('#rotina .coluna').append(widgetDiversas(R.diversas), widgetNoite(R.noite), widgetNewsletters());
  letreiro(document.querySelector('.letreiro'), R.letreiro);

  // Tocar num aviso abre direto na parte da noite.
  const irParaNoite = (suave) => document.getElementById('noite')
    .scrollIntoView({ block: 'start', behavior: suave && !semMovimento.matches ? 'smooth' : 'auto' });
  if (location.hash === '#noite') {
    history.replaceState(history.state, '', location.pathname + location.search);
    irParaNoite(false);
  }
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', async (e) => {
      if (!e.data || e.data.tipo !== 'noite') return;
      await APP.newsletters.fechar();
      irParaNoite(true);
    });
  }
})();
