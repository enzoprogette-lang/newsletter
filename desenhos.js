'use strict';

// Desenhos em pontos de LED (X = ponto aceso), usados pela tela da rotina, pelo editor e pelos avisos.
self.Desenhos = (() => {
  const SVG = 'http://www.w3.org/2000/svg';

  const ICONES = {
    despertador: ['.XX.....XX.', 'XX.XXXXX.XX', 'X.X.....X.X', '.X...X...X.', '.X...X...X.', '.X...X...X.', '.X...XXX.X.', '.X.......X.', '..X.....X..', '...XXXXX...', '..X.....X..'],
    sol: ['.....X.....', '.X...X...X.', '..X.....X..', '....XXX....', '...XXXXX...', 'XX.XXXXX.XX', '...XXXXX...', '....XXX....', '..X.....X..', '.X...X...X.', '.....X.....'],
    copo: ['....XXX....', '....XXX....', '..XXXXXXX..', '..X.....X..', '..X.....X..', '..XXXXXXX..', '..XXXXXXX..', '..XXXXXXX..', '...XXXXX...', '...XXXXX...', '...XXXXX...'],
    gota: ['.....X.....', '.....X.....', '....XXX....', '....XXX....', '...XXXXX...', '..XXXXXXX..', '..XXXXXXX..', '..X.XXXXX..', '..XX.XXXX..', '...XXXXX...', '....XXX....'],
    talher: ['X.X.X...XX.', 'X.X.X..XXX.', 'X.X.X..XXX.', 'X.X.X..XXX.', '.XXX...XXX.', '..X....XXX.', '..X.....XX.', '..X.....XX.', '..X.....XX.', '..X.....XX.', '..X.....XX.'],
    capsula: ['.......XXX.', '......X...X', '.....X....X', '....XX....X', '...XXXX..X.', '..XXXXXXX..', '.XXXXXXX...', 'XXXXXXX....', 'XXXXXX.....', 'XXXXX......', '.XXX.......'],
    raio: ['......XX...', '.....XX....', '....XX.....', '...XX......', '..XXXXXXX..', '..XXXXXXX..', '.....XX....', '....XX.....', '...XX......', '..XX.......', '..X........'],
    apito: ['...........', '...X.X.X...', '...........', '...XXXXXXXX', '.XXXXXXXXXX', '.XX...XXXXX', 'XX.....XX..', 'XX.....XX..', '.XX...XX...', '.XXXXXXX...', '...XXX.....'],
    bola: ['...XXXXX...', '..XX...XX..', '.X.......X.', 'X....X....X', 'X...XXX...X', 'XX.XXXXX.XX', 'X...XXX...X', 'X...X.X...X', '.X.......X.', '..XX...XX..', '...XXXXX...'],
    halter: ['...........', '...........', '.XX.....XX.', '.XX.....XX.', 'XXX.....XXX', 'XXXXXXXXXXX', 'XXX.....XXX', '.XX.....XX.', '.XX.....XX.', '...........', '...........'],
    livro: ['...........', '.XXX...XXX.', 'X...X.X...X', 'X....X....X', 'X.XX.X.XX.X', 'X....X....X', 'X.XX.X.XX.X', 'X....X....X', 'XXXX.X.XXXX', '....XXX....', '...........'],
    carta: ['...........', 'XXXXXXXXXXX', 'XX.......XX', 'X.X.....X.X', 'X..X...X..X', 'X...X.X...X', 'X....X....X', 'X.........X', 'X.........X', 'XXXXXXXXXXX', '...........'],
    filme: ['...........', 'XXXXXXXXXXX', 'X.........X', 'X...X.....X', 'X...XXX...X', 'X...XXXX..X', 'X...XXX...X', 'X...X.....X', 'X.........X', 'XXXXXXXXXXX', '...........'],
    controle: ['...........', '...........', '..XXXXXXX..', '.XXXXXXXXX.', 'XX.XXXXX.XX', 'X...XXX.X.X', 'XX.XXXXX.XX', 'XXXXXXXXXXX', 'XXXX...XXXX', '.XX.....XX.', '...........'],
    lua: ['....XXX....', '..XXX......', '.XXX.......', '.XXX.......', 'XXX........', 'XXX........', 'XXXX.....X.', '.XXXX..XXX.', '.XXXXXXXXX.', '..XXXXXXX..', '....XXX....'],
    relogio: ['...XXXXX...', '...XXXXX...', '..XXXXXXX..', '.X.......X.', '.X...X...X.', '.X...X...XX', '.X...XXX.XX', '.X.......X.', '..XXXXXXX..', '...XXXXX...', '...XXXXX...'],
    casa: ['.....X.....', '....X.X....', '...X...X...', '..X.....X..', '.X.......X.', 'XX.......XX', '.X..XXX..X.', '.X..X.X..X.', '.X..X.X..X.', '.X..X.X..X.', '.XXXXXXXXX.'],
    chip: ['...X.X.X...', '...X.X.X...', '..XXXXXXX..', 'XXX.....XXX', '..X.XXX.X..', 'XXX.XXX.XXX', '..X.XXX.X..', 'XXX.....XXX', '..XXXXXXX..', '...X.X.X...', '...X.X.X...'],
    dolar: ['.....X.....', '.....X.....', '...XXXXX...', '..X..X..X..', '..X..X.....', '...XXXXX...', '.....X..X..', '..X..X..X..', '...XXXXX...', '.....X.....', '.....X.....'],
    picareta: ['...XXXXX...', '..XXXXXXX..', '.......XXX.', '......XXXX.', '.....XX.XXX', '....XX...XX', '...XX....XX', '..XX.....XX', '.XX......X.', 'XX.........', 'X..........'],
    estrutura: ['....XXX....', '....X.X....', '....XXX....', '.....X.....', '.....X.....', '.XXXXXXXXX.', '.X...X...X.', '.X...X...X.', 'XXX.XXX.XXX', 'X.X.X.X.X.X', 'XXX.XXX.XXX'],
  };

  // Fora da lista de escolha: só para os botões.
  const SINAIS = {
    mais: ['...........', '...........', '.....X.....', '.....X.....', '.....X.....', '..XXXXXXX..', '.....X.....', '.....X.....', '.....X.....', '...........', '...........'],
    lapis: ['........X..', '.......XXX.', '......X.XXX', '.....X...X.', '....X...X..', '...X...X...', '..X...X....', '.X...X.....', '.XX.X......', '.XXX.......', '.X.........'],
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

  // Cor dos LEDs laranja, usada por todos os desenhos.
  document.body.append(svg('svg', { width: 0, height: 0, 'aria-hidden': 'true', style: 'position:absolute' },
    svg('defs', {},
      svg('linearGradient', { id: 'led-laranja', x1: 0, y1: 0, x2: 0, y2: 1 },
        svg('stop', { offset: 0, 'stop-color': '#ffc79c' }),
        svg('stop', { offset: 0.45, 'stop-color': '#ff7a2c' }),
        svg('stop', { offset: 1, 'stop-color': '#d9520a' })))));

  return { ICONES, SINAIS, DIGITOS, el, svg, matriz, numero };
})();
