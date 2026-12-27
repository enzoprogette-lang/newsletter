'use strict';

// Hoje: o letreiro, o mostrador com o que é agora e o que vem a seguir, e a lista do dia.
(() => {
  const R = self.ROTINA;
  const { APP, Abas, Momentos, Ficha } = self;
  const { ICONES, SINAIS, el, trocar, matriz, seletor } = self.Desenhos;
  const semMovimento = matchMedia('(prefers-reduced-motion: reduce)');

  // ---------------------------------------------------------------------------
  // Letreiro: cada frase é lida da letra em pixels e redesenhada ponto por ponto. A frase da pessoa
  // se reveza com o que está acontecendo agora.
  // ---------------------------------------------------------------------------
  const COLUNA_MS = 33;    // tempo de cada coluna: mais alto, mais devagar
  const PAUSA_MS = 1600;   // antes de começar a andar
  const FOLGA = 34;        // colunas vazias entre uma frase e outra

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

  // frase(n): a que passa na vez n, contando de quando ele começou a andar.
  async function letreiro(raiz, frase) {
    const vidro = el('div', { class: 'letreiro-vidro' });
    let vez = 0;
    const proxima = () => frase(vez++);
    raiz.append(vidro);
    const parado = () => {
      const fixo = el('span', { class: 'letreiro-fixo' }, proxima());
      vidro.replaceChildren(fixo);
      document.addEventListener('minuto', () => { fixo.textContent = proxima(); });
    };
    if (semMovimento.matches) { parado(); return; }

    const tela = el('canvas');
    const g = tela.getContext('2d');
    const fundo = document.createElement('canvas');
    let P = 0;          // tamanho de cada ponto, em pixels da tela
    let colunas = 0;
    let cor = null;
    let faixas = [];    // as frases na tela, da esquerda para a direita
    let x = 0;          // em que coluna começa a primeira
    let vindo = false;

    const pintarPontos = (frase, raio, cor2, brilho) => {
      const c = document.createElement('canvas');
      c.width = frase.colunas * P;
      c.height = tela.height;
      const k = c.getContext('2d');
      const margem = Math.round((tela.height / P - frase.linhas) / 2);
      k.fillStyle = cor2;
      if (brilho) { k.shadowColor = cor2; k.shadowBlur = brilho; }
      for (const [px, py] of frase.pontos) {
        k.beginPath();
        k.arc((px + 0.5) * P, (py - frase.topo + margem + 0.5) * P, raio, 0, 7);
        k.fill();
      }
      return c;
    };
    const comLuz = (frase) => ({ ...frase, luz: pintarPontos(frase, P * 0.42, '#fff', P * 1.5), miolo: pintarPontos(frase, P * 0.24, '#ffd9bb', 0) });

    // A última frase desenhada de cada texto fica pronta: a da pessoa volta sempre.
    const prontas = new Map();
    async function pegar(texto) {
      const pronta = prontas.get(texto) || comLuz(await pontosDaFrase(texto));
      prontas.delete(texto);
      prontas.set(texto, pronta);
      if (prontas.size > 3) prontas.delete(prontas.keys().next().value);
      return pronta;
    }

    const montar = () => {
      const dpr = Math.min(3, devicePixelRatio || 1);
      P = Math.max(2, Math.round(2.65 * dpr));
      const linhas = Math.floor((vidro.clientHeight * dpr) / P);
      colunas = Math.floor((vidro.clientWidth * dpr) / P);
      tela.width = colunas * P;
      tela.height = linhas * P;
      tela.style.width = `${tela.width / dpr}px`;
      tela.style.height = `${tela.height / dpr}px`;
      prontas.clear();
      faixas = faixas.map(comLuz);
      fundo.width = tela.width;
      fundo.height = tela.height;
      const f = fundo.getContext('2d');
      f.fillStyle = 'rgb(255 255 255 / 0.065)';
      for (let py = 0; py < linhas; py++) {
        for (let px = 0; px < colunas; px++) {
          f.beginPath();
          f.arc((px + 0.5) * P, (py + 0.5) * P, P * 0.36, 0, 7);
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

    const pintar = () => {
      g.globalCompositeOperation = 'source-over';
      g.clearRect(0, 0, tela.width, tela.height);
      const naTela = [];
      let px = x;
      for (const f of faixas) {
        if (px < colunas && px + f.colunas > 0) naTela.push([f, px * P]);
        px += f.colunas + FOLGA;
      }
      for (const [f, onde] of naTela) g.drawImage(f.luz, onde, 0);
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = cor;
      g.fillRect(0, 0, tela.width, tela.height);
      g.globalCompositeOperation = 'destination-over';
      g.drawImage(fundo, 0, 0);
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = 0.5;
      for (const [f, onde] of naTela) g.drawImage(f.miolo, onde, 0);
      g.globalAlpha = 1;
    };

    // Quem saiu pela esquerda vai embora, e a próxima já entra na fila.
    const renovar = () => {
      while (faixas.length && x + faixas[0].colunas < 0) x += faixas.shift().colunas + FOLGA;
      if (faixas.length > 1 || vindo) return;
      vindo = true;
      pegar(proxima()).then((f) => {
        if (!faixas.length) x = colunas;
        faixas.push(f);
        vindo = false;
      });
    };

    let ultimo = 0;
    let espera = 0;
    async function comecar() {
      vez = 0;
      faixas = [await pegar(proxima())];
      x = Math.round(colunas * 0.1);
      espera = PAUSA_MS;
      renovar();
      pintar();
    }

    montar();
    try { await comecar(); } catch { vez = 0; parado(); return; }
    vidro.append(tela);
    // O app voltou para a frente: o "agora" de quando ele saiu já passou.
    document.addEventListener('visibilitychange', () => { if (!document.hidden) comecar(); });
    const quadro = (t) => {
      requestAnimationFrame(quadro);
      const dt = Math.min(200, t - ultimo);
      if (APP.coberta()) { ultimo = t; return; }
      if (espera > 0) { espera -= dt; ultimo = t; return; }
      if (dt < COLUNA_MS - 4) return;
      ultimo = t;
      x--;
      renovar();
      pintar();
    };
    requestAnimationFrame((t) => { ultimo = t; quadro(t); });
    addEventListener('resize', () => { montar(); pintar(); });
  }

  // O que está acontecendo, em uma frase: "Bom dia. Agora: exposição ao sol, até 06:55."
  function situacao() {
    const { item, seguir, estado, min } = Momentos.agora();
    const d = Momentos.hoje();
    const h = (min + Momentos.VIRADA) % 1440 / 60;
    const oi = h >= 4 && h < 12 ? 'Bom dia' : h >= 12 && h < 18 ? 'Boa tarde' : 'Boa noite';
    const tipo = d.leve ? 'dia leve' : d.tipo === 'normal' ? '' : `dia ${{ corrido: 'corrido', descanso: 'de descanso', viagem: 'de viagem' }[d.tipo]}`;
    return [
      `${tipo ? `${oi}, ${tipo}` : oi}.`,
      item && `Agora: ${item.texto}${item.ate ? `, até ${item.ate}` : ''}.`,
      !item && seguir && (estado === 'livre' ? `Livre até ${seguir.hora}. Depois: ${seguir.texto}.` : `A seguir: ${seguir.texto}, às ${seguir.hora}.`),
    ].filter(Boolean).join(' ');
  }

  // ---------------------------------------------------------------------------
  // Embaixo do mostrador: as teclas do que está à vista nele e o que vem a seguir
  // ---------------------------------------------------------------------------
  let pulo = 0;          // quantas vezes tocaram em "Outra"

  // Abriu um tempo livre: algo de Livre que cabe nele.
  function sugestao(faltam) {
    const lista = Momentos.sugestoes(faltam);
    if (!lista.length) return [];
    const i = lista[pulo % lista.length];
    const abrir = el('button', { class: 'toque', type: 'button', 'aria-label': `Abrir: ${i.texto}` });
    abrir.addEventListener('click', () => Ficha.abrir(i.id));
    return [
      el('div', { class: 'tela linha cabe' }, abrir, matriz(ICONES[i.icone] || ICONES.relogio),
        el('div', {}, el('p', { class: 'rotulo' }, `Cabe agora, leva ${Momentos.emTempo(i.dura || 60)}`), el('p', { class: 'forte' }, i.texto))),
      el('div', { class: 'comandos' },
        Ficha.comando(SINAIS.ligar, 'Começar', () => Momentos.comecar(i.id), 'laranja'),
        lista.length > 1 && Ficha.comando(SINAIS.outra, 'Outra', () => { pulo++; pintarPainel(); })),
    ];
  }

  function aSeguir({ seguir }) {
    const b = el('button', { class: 'seguir', type: 'button' },
      el('span', { class: 'gravado' }, 'A seguir'), el('b', {}, el('time', { datetime: seguir.hora }, seguir.hora), ' ', seguir.texto),
      el('span', { class: 'gravado dica' }));
    b.addEventListener('click', () => Ficha.abrir(seguir.id));
    return b;
  }

  const painel = el('div', { class: 'painel' });
  let noPainel = { explorado: null, agora: Momentos.agora() };
  let mostrado = '';     // o que está no painel, para só refazer quando muda

  function pintarPainel() {
    const { explorado, agora } = noPainel;
    const item = explorado || agora.item;
    const seguir = !explorado && !agora.amanha && agora.seguir;
    const d = Momentos.hoje();
    const livre = !item && agora.estado === 'livre' && !d.leve; // no dia leve, tempo livre é descanso
    const novo = JSON.stringify([item, item && [d.feitos[item.id], d.marcas[item.id], d.crono], seguir, livre && [pulo, Momentos.sugestoes(agora.faltam)], APP.newsletters.lista()]);
    if (novo !== mostrado) {
      mostrado = novo;
      trocar(painel,
        ...(item ? [el('div', { class: 'comandos' }, ...Ficha.teclas(item))] : livre ? sugestao(agora.faltam) : []),
        seguir && aSeguir(agora));
    }
    const falta = painel.querySelector('.seguir .dica');
    if (falta) falta.textContent = `em ${Momentos.emTempo(agora.faltam)}`;
  }

  // ---------------------------------------------------------------------------
  // A lista do dia: só a parte de agora fica aberta. Tocar num momento abre a ficha dele, e a tecla
  // do lado marca como feito.
  // ---------------------------------------------------------------------------
  // O sino vai junto da última palavra, para não cair sozinho em outra linha.
  function comSino(texto) {
    const corte = texto.lastIndexOf(' ') + 1;
    return [texto.slice(0, corte), el('span', { class: 'fim' }, texto.slice(corte), matriz(SINAIS.sino, { passo: 1.2, ponto: 0.95, classe: 'laranja' }))];
  }

  function linhaDoMomento(i) {
    // Os espaços não aparecem: são para o leitor de tela não juntar "18:30" com "Janta".
    const botao = el('button', { class: 'passo-botao', type: 'button' },
      i.hora
        ? el('span', { class: 'passo-hora' }, el('time', { datetime: i.hora }, i.hora), i.ate && el('small', {}, ` até ${i.ate}`))
        : el('span', { class: 'passo-quando' }, i.quando),
      ' ',
      el('span', {},
        el('span', { class: 'passo-texto' }, ...(i.aviso && i.hora ? comSino(i.texto) : [i.texto])),
        ' ', i.nota && el('span', { class: 'nota' }, i.nota)));
    botao.addEventListener('click', () => Ficha.abrir(i.id));
    const pino = el('button', { class: 'pino', type: 'button', 'aria-label': `Feito: ${i.texto}` },
      matriz(ICONES[i.icone] || ICONES.relogio, { passo: 2.5, ponto: 1.85 }), matriz(SINAIS.visto, { passo: 2.5, ponto: 1.85, classe: 'laranja' }));
    pino.addEventListener('click', () => Momentos.marcar(i.id));
    return el('li', { class: 'passo', 'data-id': i.id }, botao, pino);
  }

  const TEXTOS = {
    corrido: 'Dia corrido: só o que não dá para pular. Volta ao normal amanhã.',
    descanso: 'Dia de descanso. Volta ao normal amanhã.',
    viagem: 'Dia de viagem. Fica assim até você mudar.',
    leve: 'Dia leve: só o essencial. O resto pode esperar.',
  };

  function widgetDia(titulo) {
    const tabela = el('div', { class: 'partes' });
    const recado = el('p', { class: 'recado', role: 'status' });
    const leve = el('button', { class: 'luz', type: 'button' }, el('i'), 'Dia leve');
    const tipo = seletor('Tipo do dia', Momentos.TIPOS, Momentos.hoje().tipo, (t) => Momentos.mudarTipo(t));
    leve.addEventListener('click', () => Momentos.mudarLeve(!Momentos.hoje().leve));

    let partes = [];
    let abertas = new Set();
    let parteAtual = null;
    let desenhada = '';     // o que a tabela mostra, para só refazer quando muda

    const mostrador = self.Mostrador((explorado, agora) => {
      noPainel = { explorado, agora };
      pintarPainel();
      const alvo = explorado || agora.item;
      for (const li of tabela.querySelectorAll('.passo')) {
        li.classList.toggle('alvo', !!alvo && li.dataset.id === alvo.id);
        li.classList.toggle('proximo', !explorado && !agora.amanha && !!agora.seguir && li.dataset.id === agora.seguir.id);
      }
    });
    painel.addEventListener('pointerdown', () => mostrador.segurar());

    function abrir(titulo2, sim) {
      if (sim) abertas.add(titulo2); else abertas.delete(titulo2);
      for (const s of tabela.children) {
        const aberta = abertas.has(s.dataset.parte);
        s.classList.toggle('aberta', aberta);
        s.firstChild.setAttribute('aria-expanded', String(aberta));
        s.lastChild.inert = !aberta;
      }
    }

    function parte(p) {
      const topo = el('button', { class: 'secao', type: 'button' }, el('span', { class: 'gravado' }, p.titulo),
        el('span', { class: 'gravado dica' }), el('i', { class: 'seta' }));
      topo.addEventListener('click', () => abrir(p.titulo, !abertas.has(p.titulo)));
      return el('section', { class: 'parte', 'data-parte': p.titulo }, topo, el('div', { class: 'parte-corpo' }, el('div', {},
        p.itens.length ? el('ol', { class: 'tela passos' }, ...p.itens.map(linhaDoMomento))
          : el('p', { class: 'recado' }, Momentos.hoje().leve ? 'Nada essencial nesta parte do dia.' : 'Nada marcado nesta parte do dia.'))));
    }

    // Só as marcas de feito mudam: a tabela fica, e as luzes acendem ou apagam.
    function pintarFeitos() {
      partes.forEach((p, n) => {
        const feitos = p.itens.filter((i) => Momentos.feito(i.id));
        tabela.children[n].querySelector('.dica').textContent = !p.itens.length ? '' : feitos.length ? `${feitos.length} de ${p.itens.length}` : String(p.itens.length);
        for (const i of p.itens) {
          const li = tabela.querySelector(`[data-id="${i.id}"]`);
          li.classList.toggle('feito', feitos.includes(i));
          li.querySelector('.pino').setAttribute('aria-pressed', String(feitos.includes(i)));
        }
      });
    }

    function montar() {
      const d = Momentos.hoje();
      leve.setAttribute('aria-pressed', String(d.leve));
      tipo.escolher(d.tipo);
      recado.textContent = TEXTOS[d.leve ? 'leve' : d.tipo] || '';

      partes = Momentos.partes();
      const atual = partes.find((p) => p.atual).titulo;
      if (atual !== parteAtual) abertas = new Set([atual]);
      parteAtual = atual;

      const nova = JSON.stringify([d.leve, partes]);
      if (nova !== desenhada) {
        desenhada = nova;
        trocar(tabela, ...partes.map(parte));
        abrir();
        mostrador.trocar(partes.flatMap((p) => p.itens));
      }
      pintarFeitos();
      if (noPainel.explorado) pintarPainel();
    }
    montar();
    for (const evento of ['momentos', 'dia', 'minuto']) document.addEventListener(evento, montar);
    document.addEventListener('newsletters', pintarPainel);

    // Depois de salvar, o ponteiro vai até o momento, e a linha dele aparece na tela.
    document.addEventListener('guardado', ({ detail: { id, para } }) => {
      const linha = tabela.querySelector(`[data-id="${id}"]`);
      if (para !== 'momentos' || Abas.atual() !== 'hoje' || !linha) return;
      abrir(linha.closest('.parte').dataset.parte, true);
      mostrador.mostrar(id);
      linha.scrollIntoView({ block: 'nearest', behavior: semMovimento.matches ? 'auto' : 'smooth' });
    });

    return el('section', { class: 'aparelho', id: 'dia', 'aria-labelledby': 't-dia' },
      el('header', { class: 'placa' }, el('h2', { class: 'gravado', id: 't-dia' }, titulo), leve),
      tipo.no, recado, mostrador.no, painel, tabela, self.Avisos.painel());
  }

  // ---------------------------------------------------------------------------
  // Início
  // ---------------------------------------------------------------------------
  // O tempo anda sozinho: a cada minuto certo do relógio e sempre que o app volta para a frente.
  let batida = 0;
  function bater() {
    clearTimeout(batida);
    batida = setTimeout(bater, 60000 - (Date.now() % 60000) + 30);
    Momentos.hoje();       // passou das 04:00? começa um dia novo
    document.dispatchEvent(new Event('minuto'));
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) bater(); });
  addEventListener('pageshow', bater);
  addEventListener('focus', bater);

  document.querySelector('#hoje .coluna').append(widgetDia(R.dia));
  document.querySelector('#hoje h1').after(el('p', { class: 'sr-only' }, R.letreiro)); // para leitores de tela
  letreiro(document.querySelector('.letreiro'), (n) => (n % 2 ? R.letreiro : situacao()));
  Momentos.copiar();
  bater();

  // Tocar num aviso abre direto no mostrador, em Hoje.
  const irParaDia = () => {
    Abas.ir('hoje');
    document.querySelector('#hoje .rolagem').scrollTo({ top: 0 });
  };
  if (location.hash === '#dia') {
    history.replaceState(history.state, '', location.pathname + location.search);
    irParaDia();
  }
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', async (e) => {
      if (!e.data || e.data.tipo !== 'dia') return;
      await APP.fecharTudo();
      irParaDia();
    });
  }
})();
