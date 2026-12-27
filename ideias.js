'use strict';

// Ideias: um bloco de notas com duas divisões, curto e longo prazo. O que se escreve é salvo na
// hora, sem botão de salvar. Daqui uma ideia sai para Livre ou para o dia, e quem ficou parada
// aparece na revisão da semana.
self.Ideias = (() => {
  const { APP, Abas, Momentos, Editor, Ficha } = self;
  const { ICONES, SINAIS, el, trocar, matriz } = self.Desenhos;
  const PRAZOS = [
    { id: 'curto', nome: 'Curto prazo' },
    { id: 'longo', nome: 'Longo prazo' },
  ];
  const PARADA = 7 * 24 * 60 * 60 * 1000;            // uma semana sem ninguém mexer nela
  const semMovimento = matchMedia('(prefers-reduced-motion: reduce)');

  const tela = document.getElementById('ideias');
  const seletor = tela.querySelector('.seletor');
  const lixo = tela.querySelector('.lixo');
  const prazos = tela.querySelector('.prazos');      // as duas listas, lado a lado
  const escrita = tela.querySelector('.escrita');    // a ideia aberta, por cima delas
  const data = escrita.querySelector('.rotulo');
  const texto = escrita.querySelector('textarea');

  let aberta = null;     // a ideia que está sendo escrita
  let espera = 0;        // salva quando a pessoa para de digitar

  const vazia = (i) => !i.texto.trim();
  const doPrazo = (prazo) => Momentos.ideias().filter((i) => i.prazo === prazo && !vazia(i));

  function salvar() {
    clearTimeout(espera);
    espera = 0;
    if (!Momentos.guardar(aberta, 'ideias')) cabecalho('Sem espaço no celular: não deu para salvar');
  }

  const salvarLogo = () => { if (espera) salvar(); };
  addEventListener('pagehide', salvarLogo);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) salvarLogo();
    else listar();       // o que era de hoje pode ter virado de ontem
  });
  document.addEventListener('ideias', listar);
  document.addEventListener('aba', (e) => { if (e.detail === 'ideias') listar(); });

  // ---------------------------------------------------------------------------
  // As listas. A primeira linha da ideia é o título dela.
  // ---------------------------------------------------------------------------
  const linhas = (i) => i.texto.trim().slice(0, 400).split('\n').map((l) => l.trim()).filter(Boolean);

  function linhaDaIdeia(i) {
    const [titulo, ...resto] = linhas(i);
    return el('li', { class: 'ideia' },
      el('button', { class: 'passo-botao', type: 'button', 'data-id': i.id },
        el('span', { class: 'passo-texto' }, titulo),
        el('span', { class: 'nota' }, el('time', {}, APP.quando(i.em)), resto.join(' '))));
  }

  // Em cima da lista, quando alguma ideia ficou parada.
  function convite(quantas) {
    const b = el('button', { class: 'revisar', type: 'button' },
      matriz(ICONES.relogio, { passo: 2.2, ponto: 1.7, classe: 'laranja' }), el('b', {}, 'Revisão da semana'),
      el('span', { class: 'rotulo' }, `${quantas} ${quantas === 1 ? 'parada' : 'paradas'}`));
    b.addEventListener('click', comecarRevisao);
    return b;
  }

  function listar() {
    const quantas = paradas().length;
    PRAZOS.forEach((p, n) => {
      const lista = doPrazo(p.id);
      trocar(prazos.children[n], quantas > 0 && convite(quantas), lista.length
        ? el('ul', {}, ...lista.map(linhaDaIdeia))
        : el('div', { class: 'empty' },
          el('p', { class: 'empty-title' }, 'Nenhuma ideia ainda'),
          el('p', { class: 'empty-text' }, `Toque no + para anotar a primeira de ${p.nome.toLowerCase()}.`)));
    });
  }

  // ---------------------------------------------------------------------------
  // Curto ou longo: tocar no seletor ou arrastar a lista para o lado dá no mesmo
  // ---------------------------------------------------------------------------
  const escolhido = () => seletor.querySelector(':checked').value;
  let indo = null;       // a lista para onde a rolagem está indo sozinha

  function irPara(prazo, suave) {
    const n = PRAZOS.findIndex((p) => p.id === prazo);
    const left = n * prazos.clientWidth;
    seletor.querySelectorAll('input')[n].checked = true;
    indo = Math.abs(prazos.scrollLeft - left) > 1 ? n : null;
    prazos.scrollTo({ left, behavior: suave && !semMovimento.matches ? 'smooth' : 'auto' });
  }

  prazos.addEventListener('scroll', () => {
    const lado = Math.min(1, Math.max(0, prazos.scrollLeft / prazos.clientWidth));
    tela.style.setProperty('--lado', lado.toFixed(3)); // o seletor e a luz do vidro vão junto
    if (indo === null) seletor.querySelectorAll('input')[Math.round(lado)].checked = true;
    else if (Math.abs(lado - indo) < 0.01) indo = null;
  }, { passive: true });
  prazos.addEventListener('pointerdown', () => { indo = null; });
  addEventListener('resize', () => irPara(escolhido(), false));

  // Com uma ideia aberta, o seletor muda ela de prazo.
  seletor.addEventListener('change', () => {
    if (aberta) {
      aberta.prazo = escolhido();
      salvar();
    }
    irPara(escolhido(), true);
  });

  // ---------------------------------------------------------------------------
  // Abrir e fechar
  // ---------------------------------------------------------------------------
  const borda = tela.querySelector('.edge');
  const voltar = tela.querySelector('.back');
  const folha = APP.camada({ node: escrita, behind: [prazos], from: '13px', grip: borda, focus: texto, onClose: guardarAberta });

  function escrever(ideia, origem) {
    if (aberta) return;
    folha.open(origem);
    if (!folha.isOpen()) return; // ainda terminando outro movimento
    aberta = ideia;
    seletor.querySelector(`[value="${ideia.prazo}"]`).checked = true;
    tela.classList.add('escrevendo');
    texto.value = ideia.texto;
    texto.scrollTop = 0;
    hesitar();
  }

  // Fechar já salva. Sem nenhuma letra, a ideia não fica. Responde para onde a folha volta.
  function guardarAberta() {
    const { id, prazo } = aberta;
    texto.blur();        // recolhe o teclado
    hesitar();
    if (vazia(aberta)) { clearTimeout(espera); espera = 0; Momentos.tirar(id); }
    salvarLogo();
    aberta = null;
    tela.classList.remove('escrevendo');
    irPara(prazo, false);
    const linha = prazos.querySelector(`[data-id="${id}"]`);
    if (linha) linha.scrollIntoView({ block: 'nearest' }); // o que mudou vai para o começo da lista
    return linha || prazos;
  }

  voltar.addEventListener('click', () => folha.close('button'));
  prazos.addEventListener('click', (e) => {
    const linha = e.target.closest('[data-id]');
    if (linha) escrever(Momentos.achar(linha.dataset.id), linha);
  });

  // Tirar a ideia do papel: a mesma pergunta do "+", já com ela dentro.
  escrita.querySelector('.praticar').addEventListener('click', async () => {
    if (vazia(aberta)) return;
    const { id } = aberta;
    await folha.close('button');
    if (!aberta) Editor.abrir({ item: Momentos.achar(id), lugar: 'livre' }); // ainda aberta: tocaram durante a animação
  });

  // ---------------------------------------------------------------------------
  // Escrever e excluir
  // ---------------------------------------------------------------------------
  // Em cima do texto fica a data, ou um recado em laranja.
  function cabecalho(recado) {
    if (!aberta) return;
    data.textContent = recado || APP.quando(aberta.em);
    data.classList.toggle('alerta', !!recado);
  }

  texto.addEventListener('input', () => {
    aberta.texto = texto.value;
    aberta.em = Date.now();
    hesitar();
    clearTimeout(espera);
    espera = setTimeout(salvar, 250);
  });

  // Excluir pede um segundo toque: no primeiro, a tecla acende.
  let certeza = 0;
  function hesitar() {
    clearTimeout(certeza);
    certeza = 0;
    lixo.classList.add('cinza');
    cabecalho();
  }

  lixo.addEventListener('click', () => {
    if (!certeza && !vazia(aberta)) {
      lixo.classList.remove('cinza');
      cabecalho('Toque de novo para excluir');
      certeza = setTimeout(hesitar, 3500);
      return;
    }
    aberta.texto = '';
    folha.close('button');
  });

  // Com o teclado aberto, o texto usa só a parte da tela que sobra, e a linha tocada continua à vista.
  const visivel = self.visualViewport;
  let tocada = 0;
  texto.addEventListener('pointerup', (e) => { tocada = e.offsetY + texto.scrollTop; });

  function caber() {
    const coberto = document.documentElement.clientHeight - visivel.height;
    const teclado = visivel.scale < 1.01 && coberto > 100 ? coberto : 0;
    const desceu = teclado ? visivel.offsetTop : 0; // o iPhone empurra a página para mostrar o cursor
    tela.style.setProperty('--teclado', `${teclado}px`);
    tela.style.top = `${desceu}px`;
    tela.style.bottom = `${-desceu}px`;
    if (teclado) texto.scrollTop = Math.max(texto.scrollTop, tocada - texto.clientHeight + 60);
    tocada = 0;
  }
  if (visivel) for (const ev of ['resize', 'scroll']) visivel.addEventListener(ev, caber);

  // ---------------------------------------------------------------------------
  // Revisão da semana: cada ideia parada é agendada, adiada ou apagada
  // ---------------------------------------------------------------------------
  const cartao = document.querySelector('#revisao .card');
  const revisao = APP.folha({ node: document.getElementById('revisao'), onClose: () => clearTimeout(certezaDela) });
  let quantas = 0;       // paradas quando a revisão começou
  let certezaDela = 0;

  function paradas() {
    return Momentos.ideias().filter((i) => !vazia(i) && Date.now() - Math.max(i.em, i.adiada || 0) >= PARADA);
  }

  function mostrarParada() {
    clearTimeout(certezaDela);
    certezaDela = 0;
    const fila = paradas();
    if (!fila.length) {
      revisao.close();
      Abas.dizer('Revisão feita');
      return;
    }
    const i = fila[0];
    quantas = Math.max(quantas, fila.length);
    const [titulo, ...resto] = linhas(i);
    const apagar = Ficha.comando(SINAIS.lixo, 'Apagar', () => {
      if (certezaDela) { Momentos.tirar(i.id); return; }
      apagar.lastChild.textContent = 'Apagar mesmo?';
      apagar.classList.add('certeza');
      certezaDela = setTimeout(mostrarParada, 3500);
    });
    trocar(cartao,
      el('div', { class: 'grab', 'aria-hidden': 'true' }),
      el('div', { class: 'revisao-topo' }, el('h2', { class: 'gravado', id: 'revisao-titulo' }, 'Revisão da semana'),
        el('p', { class: 'gravado' }, `${quantas - fila.length + 1} de ${quantas}`)),
      el('div', { class: 'tela ficha-tela' },
        el('p', { class: 'rotulo' }, `Parada desde ${APP.quando(i.em)}`),
        el('p', { class: 'ficha-nome' }, titulo),
        resto.length > 0 && el('p', { class: 'nota' }, resto.join('\n'))),
      Ficha.comando(ICONES.relogio, 'Agendar', () => Editor.abrir({ item: i, lugar: 'hora', de: revisao, aoFechar: () => revisao }), 'laranja'),
      el('div', { class: 'comandos' },
        Ficha.comando(SINAIS.pausar, 'Adiar', () => Momentos.guardar(Object.assign(i, { adiada: Date.now() }), 'ideias')),
        apagar));
  }

  function comecarRevisao() {
    quantas = 0;
    mostrarParada();
    revisao.open();
  }
  document.addEventListener('ideias', () => { if (revisao.isOpen()) mostrarParada(); });

  listar();
  return { prazo: () => (Abas.atual() === 'ideias' ? escolhido() : 'curto') };
})();
