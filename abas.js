'use strict';

// As quatro abas e o "+" no meio. Só uma aba responde por vez; as outras ficam paradas.
self.Abas = (() => {
  const { ICONES, SINAIS, el, svg, matriz } = self.Desenhos;
  // lugar: o que o "+" já deixa escolhido em cada aba.
  const ABAS = [
    { id: 'hoje', nome: 'Hoje', icone: SINAIS.hoje, lugar: 'hora' },
    { id: 'livre', nome: 'Livre', icone: ICONES.controle, lugar: 'livre' },
    { id: 'ideias', nome: 'Ideias', icone: SINAIS.lampada, lugar: 'ideia' },
    { id: 'leitura', nome: 'Leitura', icone: ICONES.carta, lugar: 'hora' },
  ];
  const DESTINOS = { momentos: 'hoje', livres: 'livre', ideias: 'ideias' };

  const barra = document.querySelector('.barra');
  const recado = el('p', { class: 'barra-recado', role: 'status' });
  const mais = el('button', { class: 'tecla mais', type: 'button', 'aria-label': 'Adicionar' },
    svg('svg', { viewBox: '0 0 24 24', width: 25, height: 25, 'aria-hidden': 'true' },
      svg('path', { d: 'M12 5v14M5 12h14', fill: 'none', stroke: 'currentColor', 'stroke-width': 2.4, 'stroke-linecap': 'round' })));
  let atual = ABAS[0];

  for (const a of ABAS) {
    a.tela = document.getElementById(a.id);
    a.botao = el('button', { class: 'barra-aba', type: 'button' },
      matriz(a.icone, { passo: 2.1, ponto: 1.6 }), el('span', {}, a.nome));
    a.botao.addEventListener('click', () => (a === atual ? aoTopo(a) : ir(a.id)));
  }
  barra.append(recado, el('div', { class: 'barra-corpo' }, ABAS[0].botao, ABAS[1].botao, mais, ABAS[2].botao, ABAS[3].botao));

  function aoTopo(a) {
    const rolagem = a.tela.querySelector('.rolagem');
    if (rolagem) rolagem.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }

  function pintar() {
    for (const a of ABAS) {
      a.tela.classList.toggle('ativa', a === atual);
      a.tela.inert = a !== atual;
      if (a === atual) a.botao.setAttribute('aria-current', 'page');
      else a.botao.removeAttribute('aria-current');
    }
  }

  function ir(id) {
    if (id === atual.id) return;
    atual = ABAS.find((a) => a.id === id);
    pintar();
    document.dispatchEvent(new CustomEvent('aba', { detail: id }));
  }

  // Um recado curto em cima da barra. Se o item foi parar em outra aba, ela pisca.
  let some = 0;
  function dizer(texto, lista) {
    clearTimeout(some);
    recado.textContent = texto;
    recado.classList.add('visivel');
    some = setTimeout(() => recado.classList.remove('visivel'), 2600);
    const aba = ABAS.find((a) => a.id === DESTINOS[lista]);
    if (!aba || aba === atual) return;
    aba.botao.classList.remove('chegou');
    void aba.botao.offsetWidth; // recomeça a animação, se ela ainda estiver no meio
    aba.botao.classList.add('chegou');
  }

  mais.addEventListener('click', () => self.Editor.abrir({ lugar: atual.lugar }));
  pintar();

  return { ir, dizer, atual: () => atual.id };
})();
