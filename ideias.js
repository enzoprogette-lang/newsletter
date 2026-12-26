'use strict';

// Ideias: um bloco de notas com duas divisões, curto e longo prazo. Fica tudo guardado só no
// aparelho, e o que se escreve é salvo na hora, sem botão de salvar.
self.Ideias = (() => {
  const { APP } = self;
  const { el } = self.Desenhos;
  const GUARDADO = 'rt.ideias';
  const PRAZOS = [
    { id: 'curto', nome: 'Curto prazo' },
    { id: 'longo', nome: 'Longo prazo' },
  ];
  const semMovimento = matchMedia('(prefers-reduced-motion: reduce)');

  const tela = document.getElementById('ideias');
  const seletor = tela.querySelector('.seletor');
  const mais = tela.querySelector('.mais');
  const lixo = tela.querySelector('.lixo');
  const prazos = tela.querySelector('.prazos');      // as duas listas, lado a lado
  const escrita = tela.querySelector('.escrita');    // a ideia aberta, por cima delas
  const data = escrita.querySelector('.rotulo');
  const texto = escrita.querySelector('textarea');

  // ---------------------------------------------------------------------------
  // O que está guardado: { id, prazo, texto, em }, com a que mudou por último na frente
  // ---------------------------------------------------------------------------
  let ideias = [];
  try { ideias = JSON.parse(localStorage.getItem(GUARDADO)) || []; } catch { /* nada guardado */ }

  let aberta = null;     // a ideia que está sendo escrita
  let espera = 0;        // salva quando a pessoa para de digitar
  let pedido = false;

  const vazia = (i) => !i.texto.trim();
  const doPrazo = (prazo) => ideias.filter((i) => i.prazo === prazo && !vazia(i));

  function salvar() {
    clearTimeout(espera);
    espera = 0;
    ideias.sort((a, b) => b.em - a.em);
    try {
      localStorage.setItem(GUARDADO, JSON.stringify(ideias));
    } catch {
      cabecalho('Sem espaço no celular: não deu para salvar');
    }
    // Pede ao navegador para não apagar as ideias quando faltar espaço.
    if (!pedido && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    pedido = true;
    listar();
    document.dispatchEvent(new Event('ideias'));
  }

  const salvarLogo = () => { if (espera) salvar(); };
  addEventListener('pagehide', salvarLogo);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) salvarLogo();
    else listar();       // o que era de hoje pode ter virado de ontem
  });

  // Para o aparelho da tela principal: quantas há em cada prazo e qual foi a última.
  const resumo = () => PRAZOS.map((p) => {
    const lista = doPrazo(p.id);
    return { ...p, total: lista.length, ultima: lista.length ? linhas(lista[0])[0] : '' };
  });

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

  function listar() {
    PRAZOS.forEach((p, n) => {
      const lista = doPrazo(p.id);
      prazos.children[n].replaceChildren(lista.length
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
  const lugar = APP.camada({ ...APP.sobreARotina, node: tela, body: tela.querySelector('.sheet'), grip: borda, focus: voltar });
  const folha = APP.camada({ node: escrita, behind: [prazos], from: '13px', grip: borda, focus: texto, onClose: guardarAberta });

  function abrir(origem, prazo) {
    listar();            // as datas mudam de um dia para o outro
    irPara(prazo || escolhido(), false);
    lugar.open(origem);
  }

  function escrever(ideia, origem) {
    if (aberta) return;
    folha.open(origem);
    if (!folha.isOpen()) return; // ainda terminando outro movimento
    aberta = ideia;
    tela.classList.add('escrevendo');
    texto.value = ideia.texto;
    texto.scrollTop = 0;
    hesitar();
    if (vazia(ideia)) texto.focus({ preventScroll: true }); // no mesmo toque, senão o iPhone não abre o teclado
  }

  // Fechar já salva. Sem nenhuma letra, a ideia não fica. Responde para onde a folha volta.
  function guardarAberta() {
    const { id, prazo } = aberta;
    ideias = ideias.filter((i) => !vazia(i));
    hesitar();
    aberta = null;
    texto.blur();        // recolhe o teclado
    tela.classList.remove('escrevendo');
    salvar();
    irPara(prazo, false);
    const linha = prazos.querySelector(`[data-id="${id}"]`);
    if (linha) linha.scrollIntoView({ block: 'nearest' }); // o que mudou vai para o começo da lista
    return linha || mais;
  }

  voltar.addEventListener('click', () => (aberta ? folha : lugar).close('button'));
  mais.addEventListener('click', () => {
    escrever({ id: `i${Date.now().toString(36)}`, prazo: escolhido(), texto: '', em: Date.now() }, mais);
  });
  prazos.addEventListener('click', (e) => {
    const linha = e.target.closest('[data-id]');
    if (linha) escrever(ideias.find((i) => i.id === linha.dataset.id), linha);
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
    if (!ideias.includes(aberta)) ideias.push(aberta);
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

  return { abrir, resumo };
})();
