'use strict';

// A ficha de um item, esteja ele onde estiver: o que é, quando é e o que dá para fazer com ele
// agora (ler, seguir a lista, ligar o cronômetro, marcar como feito ou mudar).
self.Ficha = (() => {
  const { APP, Abas, Momentos, Editor } = self;
  const { ICONES, SINAIS, el, trocar, matriz, relogio } = self.Desenhos;
  const NOMES = { momentos: 'Momento', livres: 'Livre', ideias: 'Ideia', feitos: 'Feito' };

  const no = document.getElementById('ficha');
  const card = no.querySelector('.card');
  let aberta = null;     // o id do item
  const folha = APP.folha({ node: no, onClose: () => { aberta = null; } });

  // Uma tecla larga: o desenho em LED e o nome.
  function comando(icone, nome, fazer, classe = '') {
    const b = el('button', { class: `comando ${classe}`, type: 'button' }, matriz(icone, { passo: 2.2, ponto: 1.7 }), el('b', {}, nome));
    b.addEventListener('click', fazer);
    return b;
  }

  // ---------------------------------------------------------------------------
  // O cronômetro. Com hora para terminar, conta o que falta; sem, conta o que passou.
  // ---------------------------------------------------------------------------
  const duracao = (i) => (i.hora && i.ate ? ((Momentos.minutos(i.ate) - Momentos.minutos(i.hora) + 1440) % 1440) * 60 : 0);

  function tempo(i) {
    const { correndo, ms } = Momentos.crono(i.id);
    const total = duracao(i);
    const passou = Math.floor(ms / 1000);
    const s = total ? Math.max(0, total - passou) : passou;
    const [a, b] = s < 6000 ? [Math.floor(s / 60), s % 60] : [Math.min(99, Math.floor(s / 3600)), Math.floor(s / 60) % 60];
    return { correndo, parado: !correndo && !ms, acabou: !!total && !s, a, b, texto: `${String(a).padStart(2, '0')}:${String(b).padStart(2, '0')}` };
  }

  const temTempo = (i) => i.acao === 'cronometro' || Momentos.onde(i.id) === 'livres';
  const ligar = (i) => (Momentos.crono(i.id).correndo ? Momentos.pausar() : Momentos.comecar(i.id));

  // Os números andam enquanto estiverem à vista.
  const andando = new Set();
  setInterval(() => { for (const f of andando) if (!f()) andando.delete(f); }, 500);

  function teclaDoTempo(i, classe) {
    const t = tempo(i);
    const nome = () => { const { parado, texto } = tempo(i); return parado ? 'Começar' : texto; };
    const b = comando(t.correndo ? SINAIS.pausar : SINAIS.ligar, nome(), () => ligar(i), classe);
    b.setAttribute('aria-label', t.correndo ? 'Pausar o cronômetro' : t.parado ? 'Começar o cronômetro' : 'Continuar o cronômetro');
    andando.add(() => {
      if (!b.isConnected) return false;
      b.lastChild.textContent = nome();
      return true;
    });
    return b;
  }

  // ---------------------------------------------------------------------------
  // As teclas de um item: as mesmas na ficha e embaixo do mostrador
  // ---------------------------------------------------------------------------
  function teclaFeito(i, depois) {
    const sim = Momentos.feito(i.id);
    const b = comando(SINAIS.visto, 'Feito', () => {
      Momentos.marcar(i.id);
      if (depois) depois(!sim);
    }, sim ? 'feito' : '');
    b.setAttribute('aria-pressed', String(sim));
    b.setAttribute('aria-label', `Feito: ${i.texto}`);
    return b;
  }

  function novas() {
    const n = APP.newsletters.lista().filter((c) => c.nova).length;
    return n ? `Ler, ${n} ${n === 1 ? 'nova' : 'novas'}` : 'Ler';
  }

  // Embaixo do mostrador: marcar como feito e, se ele abre alguma coisa, abrir.
  function teclas(i) {
    const lista = [teclaFeito(i)];
    if (i.acao === 'leitura') lista.push(comando(ICONES.carta, novas(), () => Abas.ir('leitura')));
    else if (i.acao === 'lista') lista.push(comando(SINAIS.lista, `${Momentos.marcas(i.id).length} de ${i.lista.length}`, () => abrir(i.id)));
    else if (temTempo(i)) lista.push(teclaDoTempo(i));
    return lista;
  }

  // ---------------------------------------------------------------------------
  // A folha
  // ---------------------------------------------------------------------------
  function quando(i, onde) {
    if (onde === 'feitos') return `Feito ${APP.quando(i.feito)}`;
    if (onde === 'livres') return `Quando der. Leva ${Momentos.emTempo(i.dura || 60)}`;
    const vez = !i.dia ? '' : i.dia > Momentos.hoje().data ? 'só amanhã' : 'só hoje';
    return [Momentos.quando(i), vez].filter(Boolean).join(', ');
  }

  // O que riscar dentro do item.
  function lista(i) {
    const riscados = Momentos.marcas(i.id);
    return el('ul', { class: 'tela riscar' }, ...i.lista.map((t, n) => {
      const b = el('button', { type: 'button', 'aria-pressed': String(riscados.includes(n)) }, t);
      b.addEventListener('click', () => Momentos.riscar(i.id, n));
      return el('li', {}, b);
    }));
  }

  function cronometro(i) {
    const digitos = relogio();
    const estado = el('p', { class: 'rotulo' });
    const pintar = () => {
      const t = tempo(i);
      digitos.mostrar(t.a, t.b);
      estado.textContent = t.acabou ? 'Terminou' : t.parado ? 'Pronto para começar' : t.correndo ? (duracao(i) ? 'Falta' : 'Passou') : 'Pausado';
      return t;
    };
    const visor = el('div', { class: 'tela crono' }, estado, digitos.no);
    pintar();
    andando.add(() => visor.isConnected && !!pintar());
    return visor;
  }

  function montar() {
    const i = Momentos.achar(aberta);
    if (!i) { folha.close(); return; }
    const onde = Momentos.onde(i.id);
    const feitos = onde === 'feitos';
    const fecha = el('button', { class: 'tecla cinza fecha', type: 'button', 'aria-label': 'Fechar' }, '');
    fecha.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
    fecha.addEventListener('click', () => folha.close());
    const mudar = el('button', { class: 'salvar cinza', type: 'button' }, 'Mudar');
    mudar.addEventListener('click', () => Editor.abrir({ item: i, de: folha }));

    const canais = i.acao === 'leitura' && el('div', { class: 'tela canais', 'aria-hidden': 'true' },
      ...APP.newsletters.lista().map((n) => el('span', { class: `canal${n.nova ? ' nova' : ''}` }, el('img', { src: n.icone, alt: '', draggable: 'false' }), el('i'))));

    // Marcar fecha a ficha; desmarcar, não.
    const teclado = feitos
      ? [comando(ICONES.controle, 'Trazer de volta', () => {
        const { feito, ...item } = i;
        folha.close();
        Momentos.guardar(item, 'livres');
        Abas.dizer('De volta em Livre', 'livres');
      })]
      : [
        teclaFeito(i, (sim) => { if (sim) setTimeout(() => { if (aberta === i.id) folha.close(); }, 420); }),
        i.acao === 'leitura' && comando(ICONES.carta, novas(), () => { folha.close(); Abas.ir('leitura'); }),
        temTempo(i) && teclaDoTempo(i),
      ];

    trocar(card,
      el('header', { class: 'editor-topo' }, el('div', { class: 'grab', 'aria-hidden': 'true' }), fecha,
        el('div', { class: 'editor-titulo' }, el('p', { class: 'gravado' }, NOMES[onde])), mudar),
      el('div', { class: 'tela ficha-tela' },
        el('div', { class: 'ficha-topo' }, matriz(ICONES[i.icone] || ICONES.relogio, { classe: i.aviso ? 'laranja' : '' }), el('p', { class: 'rotulo' }, quando(i, onde))),
        el('h2', { id: 'ficha-titulo' }, i.texto),
        i.nota && el('p', { class: 'nota' }, i.nota)),
      canais, i.acao === 'lista' && i.lista && lista(i), !feitos && temTempo(i) && cronometro(i),
      el('div', { class: 'comandos' }, ...teclado.filter(Boolean)),
      onde === 'livres' && marcarHora(i));
  }

  function marcarHora(i) {
    const b = el('button', { class: 'secondary', type: 'button' }, 'Dar um horário');
    b.addEventListener('click', () => Editor.abrir({ item: i, lugar: 'hora', de: folha }));
    return b;
  }

  function abrir(id) {
    aberta = id;
    montar();
    folha.open();
  }

  for (const evento of ['dia', 'momentos']) document.addEventListener(evento, () => { if (aberta) montar(); });

  return { abrir, comando, teclas };
})();
