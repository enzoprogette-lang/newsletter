'use strict';

// Tela principal: monta os aparelhos da rotina com os textos de minha-rotina.js.
(() => {
  const R = self.ROTINA;
  const { APP, Momentos, Editor, Ideias } = self;
  const { ICONES, SINAIS, el, svg, matriz, numero } = self.Desenhos;
  const semMovimento = matchMedia('(prefers-reduced-motion: reduce)');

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
      if (APP.coberta()) { ultimo = t; return; }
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
  // Momentos do dia: o mostrador, a tabela e os avisos. Tocar numa linha da tabela muda o momento.
  // ---------------------------------------------------------------------------
  function linhaDoMomento(i) {
    return el('li', { class: 'passo', 'data-id': i.id },
      el('button', { class: 'passo-botao', type: 'button', 'aria-label': `Mudar momento: ${i.hora || i.quando}, ${i.texto}` },
        i.hora
          ? el('span', { class: 'passo-hora' }, el('time', { datetime: i.hora }, i.hora), i.ate && el('small', {}, `até ${i.ate}`))
          : el('span', { class: 'passo-quando' }, i.quando),
        el('span', {}, el('span', { class: 'passo-texto' }, i.texto), i.nota && el('span', { class: 'nota' }, i.nota)),
        matriz(ICONES[i.icone] || ICONES.relogio, { passo: 2.7, ponto: 2, classe: i.aviso ? 'laranja' : '' })));
  }

  // A última linha de cada parte é uma vaga: tocar nela cria um momento.
  function linhaVaga(parte) {
    const ultimo = parte.itens[parte.itens.length - 1];
    return el('li', { class: 'passo vaga', 'data-perto': ultimo ? ultimo.hora || ultimo.perto : parte.desde },
      el('button', { class: 'passo-botao', type: 'button' },
        el('span', { class: 'passo-hora', 'aria-hidden': 'true' }, '--:--'),
        el('span', { class: 'passo-texto' }, 'Adicionar momento'),
        matriz(SINAIS.mais, { passo: 2.7, ponto: 2 })));
  }

  function widgetDia(titulo) {
    const tabela = el('div', {});
    let aceso = null;
    const acender = (id) => {
      aceso = id;
      for (const li of tabela.querySelectorAll('.passo')) li.classList.toggle('alvo', li.dataset.id === id);
    };
    const mostrador = self.Mostrador(acender);

    const montar = () => {
      const partes = Momentos.partes();
      tabela.replaceChildren(...partes.flatMap((p, n) => [
        el('div', { class: 'secao' }, el('h3', { class: 'gravado' }, p.titulo),
          !n && el('span', { class: 'gravado dica' }, 'Toque para mudar')),
        el('ol', { class: 'tela passos' }, ...p.itens.map(linhaDoMomento), linhaVaga(p)),
      ]));
      acender(aceso);
      mostrador.trocar(partes.flatMap((p) => p.itens));
    };
    montar();
    document.addEventListener('momentos', montar);

    // Depois de salvar, o ponteiro vai até o momento, e a linha dele aparece na tela.
    const aoSalvar = (id) => {
      mostrador.mostrar(id);
      tabela.querySelector(`[data-id="${id}"]`)
        .scrollIntoView({ block: 'nearest', behavior: semMovimento.matches ? 'auto' : 'smooth' });
    };
    tabela.addEventListener('click', (e) => {
      const linha = e.target.closest('.passo');
      if (linha) Editor.abrir({ item: Momentos.achar(linha.dataset.id), perto: linha.dataset.perto, aoSalvar });
    });

    return el('section', { class: 'aparelho', id: 'dia', 'aria-labelledby': 't-dia' },
      placa('t-dia', titulo), mostrador.no, tabela, self.Avisos.painel());
  }

  // ---------------------------------------------------------------------------
  // Aparelhos que abrem outra tela: a tecla laranja mostra que são botões
  // ---------------------------------------------------------------------------
  function aparelhoQueAbre(id, titulo, tela, abrir) {
    const seta = svg('svg', { viewBox: '0 0 24 24', width: 22, height: 22, 'aria-hidden': 'true' },
      svg('path', { d: 'M5 12h14m-6-6l6 6-6 6', fill: 'none', stroke: 'currentColor', 'stroke-width': 2.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
    const botao = el('button', { class: 'aparelho abre', id, type: 'button' },
      el('span', { class: 'placa' },
        el('span', { class: 'forte' }, titulo),
        el('span', { class: 'tecla' }, seta)),
      tela);
    APP.afundar(botao);
    botao.addEventListener('click', (e) => abrir(botao, e));
    return botao;
  }

  // Um LED por newsletter, aceso quando há edição nova.
  function widgetNewsletters() {
    const canais = el('span', { class: 'tela canais', 'aria-hidden': 'true' });
    const botao = aparelhoQueAbre('abrir-news', 'Newsletters', canais, (origem) => APP.newsletters.abrir(origem));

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
    return botao;
  }

  // Um visor por prazo, com quantas ideias há e a última. Tocar num deles abre direto nele.
  function widgetIdeias() {
    const visores = el('span', { class: 'visores', 'aria-hidden': 'true' });
    const botao = aparelhoQueAbre('abrir-ideias', 'Ideias', visores, (origem, e) => {
      const visor = e.target.closest('.visor');
      Ideias.abrir(origem, visor && visor.dataset.prazo);
    });

    const atualizar = () => {
      const resumo = Ideias.resumo();
      visores.replaceChildren(...resumo.map((p) => el('span', { class: `tela visor ${p.id}`, 'data-prazo': p.id },
        numero(String(p.total), { passo: 3.8, ponto: 2.9, classe: p.id === 'curto' ? 'laranja' : '' }),
        el('span', { class: 'visor-texto' },
          el('span', { class: 'rotulo' }, p.nome),
          el('span', { class: 'ultima' }, p.ultima || 'Nenhuma ideia ainda')))));
      botao.setAttribute('aria-label', `Abrir Ideias: ${resumo.map((p) => `${p.total} de ${p.nome.toLowerCase()}`).join(', ')}`);
    };
    document.addEventListener('ideias', atualizar);
    atualizar();
    return botao;
  }

  // ---------------------------------------------------------------------------
  // Início
  // ---------------------------------------------------------------------------
  document.querySelector('#rotina .coluna')
    .append(widgetDia(R.dia), widgetNewsletters(), widgetDiversas(R.diversas), widgetIdeias());
  letreiro(document.querySelector('.letreiro'), R.letreiro);
  Momentos.copiar();

  // Tocar num aviso abre direto nos momentos do dia.
  const irParaDia = (suave) => document.getElementById('dia')
    .scrollIntoView({ block: 'start', behavior: suave && !semMovimento.matches ? 'smooth' : 'auto' });
  if (location.hash === '#dia') {
    history.replaceState(history.state, '', location.pathname + location.search);
    irParaDia(false);
  }
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', async (e) => {
      if (!e.data || e.data.tipo !== 'dia') return;
      Editor.fechar();
      await APP.fecharTudo();
      irParaDia(true);
    });
  }
})();
