'use strict';

// Livre: o que fazer quando dá tempo. A prioridade 01 fica no topo, e o filtro mostra só o que cabe
// no tempo que a pessoa tem.
(() => {
  const L = self.ROTINA.livre;
  const { APP, Momentos, Ficha } = self;
  const { ICONES, SINAIS, el, trocar, matriz, numero, seletor } = self.Desenhos;
  const TEMPOS = [
    { id: '15', nome: '15 min', ate: 15 },
    { id: '60', nome: '1 h', ate: 60 },
    { id: 'tudo', nome: 'A tarde toda', ate: Infinity },
  ];
  let tenho = TEMPOS[2];

  const leva = (i) => i.dura || 60;
  const cabe = (i) => leva(i) <= tenho.ate;

  // Um botão invisível por cima do visor inteiro: tocar nele abre a ficha.
  function toque(i) {
    const b = el('button', { class: 'toque', type: 'button', 'aria-label': `Abrir: ${i.texto}` });
    b.addEventListener('click', () => Ficha.abrir(i.id));
    return b;
  }

  function prioridade(i) {
    const riscados = Momentos.marcas(i.id);
    return el('div', { class: `tela prioridade${Momentos.feito(i.id) ? ' feito' : ''}${cabe(i) ? '' : ' longo'}` },
      toque(i),
      el('div', { class: 'prioridade-topo' },
        numero('01', { passo: 6.2, ponto: 4.7, classe: 'laranja' }),
        el('p', { class: 'rotulo' }, L.selo),
        el('p', { class: 'rotulo leva' }, Momentos.emTempo(leva(i)))),
      el('p', { class: 'analisar' }, i.texto),
      i.lista && el('ul', { class: 'times' }, ...i.lista.map((t, n) => {
        const b = el('button', { type: 'button', 'aria-pressed': String(riscados.includes(n)) }, t);
        b.addEventListener('click', () => Momentos.riscar(i.id, n));
        return el('li', {}, b);
      })),
      i.nota && el('p', { class: 'nota' }, i.nota));
  }

  function visor(i) {
    const feito = Momentos.feito(i.id);
    const largo = i.nota || i.texto.length > 70;
    return el('li', { class: `tela visor${largo ? ' largo' : ''}${feito ? ' feito' : ''}` },
      toque(i),
      el('div', { class: 'visor-topo' },
        matriz(feito ? SINAIS.visto : ICONES[i.icone] || ICONES.relogio, { classe: feito ? 'laranja' : '' }),
        el('span', { class: 'rotulo' }, Momentos.emTempo(leva(i)))),
      el('div', {}, el('p', { class: 'visor-texto' }, i.texto), i.nota && el('p', { class: 'nota' }, i.nota)));
  }

  // O que já foi feito uma vez só: fica guardado, fechado, no fim.
  function feitos() {
    const lista = Momentos.feitos();
    if (!lista.length) return [];
    const corpo = el('ul', { class: 'tela passos arquivo' }, ...lista.map((i) => {
      const b = el('button', { class: 'passo-botao', type: 'button' },
        el('span', { class: 'passo-quando' }, APP.quando(i.feito)), el('span', { class: 'passo-texto' }, i.texto));
      b.addEventListener('click', () => Ficha.abrir(i.id));
      return el('li', { class: 'passo' }, b);
    }));
    corpo.hidden = !abertos;
    const topo = el('button', { class: 'secao', type: 'button', 'aria-expanded': String(abertos) },
      el('span', { class: 'gravado' }, 'Feitos'), el('span', { class: 'gravado dica' }, String(lista.length)), el('i', { class: 'seta' }));
    topo.addEventListener('click', () => { abertos = !abertos; montar(); });
    return [topo, corpo];
  }
  let abertos = false;

  const tempo = seletor('Tempo que você tem', TEMPOS, tenho.id, (id) => {
    tenho = TEMPOS.find((t) => t.id === id);
    montar();
  });
  const corpo = el('div', {});

  function montar() {
    const todos = Momentos.livres();
    const primeiro = todos.find((i) => i.prioridade);
    const feito = (i) => Momentos.feito(i.id);
    const outros = todos.filter((i) => i !== primeiro && cabe(i)).sort((a, b) => feito(a) - feito(b));
    trocar(corpo,
      primeiro && prioridade(primeiro),
      outros.length > 0 && el('ul', { class: 'visores' }, ...outros.map(visor)),
      !todos.length && el('p', { class: 'recado' }, 'Nada em Livre ainda. Toque no + e escolha “Quando der”.'),
      todos.length > 0 && !outros.length && tenho.ate < Infinity && el('p', { class: 'recado' },
        `Nada mais cabe em ${tenho.nome}. Toque no + e escolha “Quando der” para ter opções.`),
      ...feitos());
  }

  document.querySelector('#livre .coluna').append(el('section', { class: 'aparelho', id: 'diversas', 'aria-labelledby': 't-diversas' },
    el('span', { class: 'disco', 'aria-hidden': 'true' }),
    el('header', { class: 'placa' }, el('h2', { class: 'gravado', id: 't-diversas' }, 'Quanto tempo você tem?'), el('span', { class: 'furos', 'aria-hidden': 'true' })),
    tempo.no,
    corpo));

  for (const evento of ['momentos', 'dia']) document.addEventListener(evento, montar);
  montar();
})();
