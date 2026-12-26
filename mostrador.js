'use strict';

// O mostrador dos momentos do dia. Parado, o ponteiro é a hora de agora e o próximo horário fica
// aceso. Com o dedo, ele passeia pelo dia: o ponteiro segue o toque e a escala corre por baixo.
self.Mostrador = (aoAcender) => {
  const { el, svg, DIGITOS } = self.Desenhos;
  const { minutos, noDia } = self.Momentos;
  const semMovimento = matchMedia('(prefers-reduced-motion: reduce)');

  const ANGULO = 38;           // até onde o ponteiro vai, para cada lado do centro
  const RAIO = 178;
  const EIXO = 26;             // o eixo do ponteiro fica abaixo da tela
  const LARGURA = 360;
  const ALTURA = 222;
  const SOBRA = 6;             // quanto o ponteiro passa do primeiro e do último momento
  const TOLERANCIA = 10;       // minutos em que um horário continua aceso depois de chegar
  const VOLTA_MS = 6000;       // sem toque, o ponteiro volta sozinho para a hora de agora
  const MOLAS = { dedo: [36, 1], solta: [15, 0.74], volta: [6.5, 0.86] }; // [rapidez, amortecimento]

  const entre = (v, a, b) => Math.max(a, Math.min(b, v));
  const suave = (u) => { const k = entre(u, 0, 1); return k * k * (3 - 2 * k); };

  // ---------------------------------------------------------------------------
  // Relógio de LED: todos os números já estão desenhados, só muda qual está aceso.
  // ---------------------------------------------------------------------------
  function relogio() {
    const PASSO = 5;
    const pontos = (linhas, x0) => linhas.map((linha, y) => [...linha].map((c, x) =>
      (c === 'X' ? `M${(x0 + x + 0.5) * PASSO} ${(y + 0.5) * PASSO}h.01` : '')).join('')).join('');
    const traco = (d, classe) => svg('path', { d, class: classe, 'stroke-width': 3.8 });
    const casas = [0, 8, 19, 27].map((x0) => svg('g', { class: 'casa' },
      ...Array.from({ length: 10 }, (_, n) => traco(pontos(DIGITOS[n], x0), 'on'))));
    let atual = [];
    return {
      no: svg('svg', { class: 'matriz quente', width: 33 * PASSO, height: 9 * PASSO },
        traco(pontos(Array(9).fill('X'.repeat(33)), 0), 'off'), ...casas, traco(pontos(DIGITOS[':'], 16), 'on')),
      mostrar(min) {
        const h = Math.floor(min / 60) % 24;
        const m = min % 60;
        [Math.floor(h / 10), h % 10, Math.floor(m / 10), m % 10].forEach((n, i) => {
          if (atual[i] === n) return;
          if (atual[i] !== undefined) casas[i].children[atual[i]].classList.remove('aceso');
          casas[i].children[n].classList.add('aceso');
          atual[i] = n;
        });
      },
    };
  }

  const digitos = relogio();
  const quando = el('p', { class: 'agora-quando' });
  const texto = el('p', { class: 'varredura agora-texto' });
  const escala = el('canvas', { class: 'escala' });
  const agulha = el('div', { class: 'agulha' });
  const tela = el('div', {
    class: 'tela ponteiro', role: 'slider', tabindex: 0,
    'aria-label': 'Passear pelos momentos do dia', 'aria-valuemin': 1,
  },
  el('div', { class: 'mostrador' }, escala, agulha),
  el('div', { class: 'agora' }, el('div', { class: 'agora-hora' }, digitos.no, quando), texto));
  const g = escala.getContext('2d');

  // ---------------------------------------------------------------------------
  // A escala: cada momento é uma parada, medida em graus a partir da primeira.
  // ---------------------------------------------------------------------------
  let paradas = [];
  let tiques = [];
  let total = 0;

  function montar(itens) {
    paradas = itens.map((item) => ({ item, min: item.hora ? noDia(minutos(item.hora)) : null, s: 0, luz: 0 }));

    // Sem hora certa (como "Pós-janta"): fica no meio do caminho entre os vizinhos.
    const comHora = paradas.map((p, n) => (p.item.hora ? n : -1)).filter((n) => n >= 0);
    paradas.forEach((p, n) => {
      if (p.item.hora) return;
      const a = comHora.filter((k) => k < n).pop();
      const b = comHora.find((k) => k > n);
      if (a === undefined) p.min = b === undefined ? 0 : Math.max(0, paradas[b].min - 30 * (b - n));
      else if (b === undefined) p.min = Math.min(1439, paradas[a].min + 30 * (n - a));
      else p.min = paradas[a].min + ((paradas[b].min - paradas[a].min) * (n - a)) / (b - a);
    });

    // O espaço cresce com o tempo entre dois momentos, sem encavalar os horários nem abrir um vazio.
    const lado = (p) => (p.item.hora ? 7.4 : 3.6);
    paradas.forEach((p, n) => {
      if (!n) return;
      const antes = paradas[n - 1];
      p.s = antes.s + lado(antes) + lado(p) + Math.min(6, 1.6 * Math.log2(1 + (p.min - antes.min) / 20));
    });
    total = paradas.length ? paradas[paradas.length - 1].s : 0;
    if (total && total < 2 * ANGULO) { // poucos momentos: a escala inteira cabe na tela e fica parada
      const k = (2 * ANGULO) / total;
      for (const p of paradas) p.s *= k;
      total = 2 * ANGULO;
    }

    tiques = [-9, -4.5, total + 4.5, total + 9];
    for (let n = 1; n < paradas.length; n++) {
      const vao = paradas[n].s - paradas[n - 1].s;
      const partes = Math.round(vao / 4.5);
      for (let k = 1; k < partes; k++) tiques.push(paradas[n - 1].s + (vao * k) / partes);
    }
  }

  // Lugar na escala → ângulo do ponteiro. Um dia inteiro sempre cabe em uma passada de dedo.
  const anguloDe = (s) => (total ? (2 * ANGULO * entre(s, 0, total)) / total - ANGULO : 0) + s - entre(s, 0, total);

  // As duas paradas em volta de um lugar da escala, e a quanto do caminho ele está.
  function vizinhas(s) {
    const n = entre(paradas.filter((p) => p.s <= s).length, 1, Math.max(1, paradas.length - 1));
    const a = paradas[n - 1];
    const b = paradas[n] || a;
    return { a, b, u: b.s > a.s ? entre((s - a.s) / (b.s - a.s), 0, 1) : 0 };
  }

  function lugarDaHora(min) {
    const n = paradas.filter((p) => p.min <= min).length;
    const a = paradas[n - 1];
    const b = paradas[n];
    if (!a) return -Math.min(SOBRA, (b.min - min) / 10);
    if (!b) return a.s + Math.min(SOBRA, (min - a.min) / 10);
    return a.s + ((b.s - a.s) * (min - a.min)) / (b.min - a.min);
  }

  // ---------------------------------------------------------------------------
  // Movimento: uma mola leva o ponteiro; os números e as luzes vão atrás dele.
  // ---------------------------------------------------------------------------
  let modo = 'agora';          // 'agora', 'dedo' ou 'solto' (explorado, esperando para voltar)
  let mola = MOLAS.volta;
  let pos = -SOBRA;            // onde o ponteiro está, na escala
  let vel = 0;
  let meta = -SOBRA;           // para onde ele vai
  let minuto = 0;              // o que os números mostram
  let acesa;                   // parada acesa (null: não tem nenhuma; undefined: ainda não se sabe)
  let rodando = false;
  let antes = 0;
  let volta = 0;

  const horaDeAgora = () => {
    const d = new Date();
    return noDia(d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60);
  };

  // O momento que está acontecendo ou, se não tiver nenhum, o próximo.
  function alvoDaHora(min) {
    const comHora = paradas.filter((p) => p.item.hora);
    const n = comHora.filter((p) => p.min <= min).length;
    const atual = comHora[n - 1];
    const dura = atual && atual.item.ate ? (minutos(atual.item.ate) - minutos(atual.item.hora) + 1440) % 1440 : 0;
    if (atual && min < atual.min + Math.max(TOLERANCIA, dura)) return atual;
    return comHora[n] || atual || null;
  }

  function acender(p) {
    if (p === acesa) return;
    const sentido = acesa && p && p.s < acesa.s ? -1 : 1;
    acesa = p;
    texto.textContent = p ? p.item.texto : 'Nenhum momento com horário';
    quando.textContent = p && !p.item.hora ? p.item.quando : '';
    quando.classList.toggle('comprido', quando.textContent.length > 14);
    tela.setAttribute('aria-valuenow', p ? paradas.indexOf(p) + 1 : 0);
    tela.setAttribute('aria-valuetext', p ? `${p.item.hora || p.item.quando}, ${p.item.texto}` : texto.textContent);
    if (!semMovimento.matches) {
      texto.animate([{ opacity: 0.15, transform: `translateX(${7 * sentido}px)` }, { opacity: 1, transform: 'none' }],
        { duration: 220, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' });
    }
    aoAcender(p && p.item.id);
  }

  function quadro(t) {
    const dt = entre((t - antes) / 1000, 0.001, 0.034);
    antes = t;
    const parado = semMovimento.matches;

    if (parado) { pos = meta; vel = 0; }
    const [rapidez, freio] = mola;
    for (let resta = parado ? 0 : dt; resta > 0; resta -= 0.004) {
      const h = Math.min(resta, 0.004);
      vel += (rapidez * rapidez * (meta - pos) - 2 * freio * rapidez * vel) * h;
      pos += vel * h;
    }

    let alvoMin = horaDeAgora();
    if (paradas.length) {
      if (modo === 'agora') {
        acender(alvoDaHora(alvoMin));
        if (acesa) alvoMin = acesa.min;
      } else {
        // Os números param em cada momento e correm no caminho entre dois.
        const { a, b, u } = vizinhas(pos);
        acender(u < 0.5 ? a : b);
        alvoMin = a.min + (b.min - a.min) * suave((u - 0.2) / 0.6);
      }
    } else {
      acender(null);
    }
    if (!acesa) alvoMin = Math.floor(alvoMin);
    minuto += (alvoMin - minuto) * (parado ? 1 : 1 - Math.exp(-dt / (modo === 'dedo' ? 0.035 : 0.11)));
    if (Math.abs(alvoMin - minuto) < 0.6) minuto = alvoMin;
    digitos.mostrar(Math.round(minuto + self.Momentos.VIRADA) % 1440);
    tela.classList.toggle('sem-hora', !!acesa && !acesa.item.hora);

    let luzes = false;
    for (const p of paradas) {
      const alvo = p === acesa ? 1 : 0;
      p.luz += (alvo - p.luz) * (parado ? 1 : 1 - Math.exp(-dt / 0.07));
      if (Math.abs(alvo - p.luz) < 0.01) p.luz = alvo; else luzes = true;
    }

    pintar();
    rodando = modo === 'dedo' || luzes || minuto !== alvoMin || Math.abs(meta - pos) > 0.01 || Math.abs(vel) > 0.05;
    if (rodando) requestAnimationFrame(quadro);
    else pos = meta;
  }

  function andar() {
    if (rodando) return;
    rodando = true;
    antes = performance.now();
    requestAnimationFrame(quadro);
  }

  function irPara(s, comQue) {
    meta = s;
    mola = MOLAS[comQue];
    andar();
  }

  // ---------------------------------------------------------------------------
  // Desenho da escala
  // ---------------------------------------------------------------------------
  let dpr = 1;
  function preparar() {
    dpr = Math.min(3, devicePixelRatio || 1);
    escala.width = LARGURA * dpr;
    escala.height = ALTURA * dpr;
  }

  const ponto = (angulo, r) => {
    const a = (angulo * Math.PI) / 180;
    return [r * Math.sin(a), EIXO - r * Math.cos(a)];
  };

  function risco(angulo, de, ate) {
    g.beginPath();
    g.moveTo(...ponto(angulo, de));
    g.lineTo(...ponto(angulo, ate));
    g.stroke();
  }

  const mistura = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(' ');
  const some = (angulo) => entre((50 - Math.abs(angulo)) / 8, 0, 1);

  function pintar() {
    const teta = anguloDe(pos);
    const giro = teta - pos;   // quanto a escala correu
    agulha.style.transform = `rotate(${teta.toFixed(2)}deg)`;
    // No meio da tela o ponteiro passa atrás dos números: ali, só a ponta fica acesa.
    agulha.style.setProperty('--corpo', (0.06 + 0.94 * suave((Math.abs(teta) - 15) / 17)).toFixed(2));

    g.setTransform(dpr, 0, 0, dpr, (LARGURA / 2) * dpr, ALTURA * dpr); // origem: meio da borda de baixo
    g.clearRect(-LARGURA / 2, -ALTURA, LARGURA, ALTURA);

    // O arco é mais claro onde está o ponteiro.
    const cor = g.createLinearGradient(-128, 0, 128, 0);
    cor.addColorStop(0, 'rgb(255 106 26 / 0)');
    cor.addColorStop(0.2, 'rgb(255 122 44 / 0.8)');
    cor.addColorStop(entre((ponto(teta, RAIO)[0] + 128) / 256, 0.08, 0.92), '#ffc49c');
    cor.addColorStop(0.8, 'rgb(255 122 44 / 0.8)');
    cor.addColorStop(1, 'rgb(255 106 26 / 0)');
    g.strokeStyle = cor;
    g.lineWidth = 1.6;
    g.beginPath();
    g.arc(0, EIXO, RAIO, -Math.PI / 2 - 0.82, -Math.PI / 2 + 0.82);
    g.stroke();

    g.lineWidth = 1;
    for (const s of tiques) {
      const v = some(s + giro);
      if (!v) continue;
      g.strokeStyle = `rgb(255 255 255 / ${0.34 * v})`;
      risco(s + giro, RAIO - 5, RAIO + 1);
    }

    g.lineWidth = 1.2;
    g.font = '11px "Departure Mono"';
    for (const p of paradas) {
      const angulo = p.s + giro;
      const v = some(angulo);
      if (!v) continue;
      g.globalAlpha = v;
      if (p.item.hora) {
        g.strokeStyle = 'rgb(255 170 112)';
        g.setLineDash([2, 2]);
        risco(angulo, RAIO - 15, RAIO + 9);
        g.setLineDash([]);
        const [x, y] = ponto(angulo, RAIO + 26);
        const passou = acesa && p.min < acesa.min && modo === 'agora';
        g.fillStyle = `rgb(${mistura(passou ? [139, 136, 131] : [207, 203, 196], [255, 170, 112], p.luz)})`;
        // No pixel certo, para a letra não borrar.
        g.fillText(p.item.hora, Math.round((x - 17.5) * dpr) / dpr, Math.round((y + 4) * dpr) / dpr);
      } else {
        g.beginPath();
        g.arc(...ponto(angulo, RAIO), 2.6, 0, 7);
        g.fillStyle = `rgb(${mistura([10, 8, 7], [255, 170, 112], p.luz)})`;
        g.strokeStyle = 'rgb(255 170 112)';
        g.fill();
        g.stroke();
      }
      g.globalAlpha = 1;
    }
  }

  // ---------------------------------------------------------------------------
  // Toque e teclado
  // ---------------------------------------------------------------------------
  let toque = null;

  // Onde o dedo está → lugar na escala. Só a posição de lado conta, para o ponteiro não tremer.
  function lugarDoDedo(x) {
    const r = tela.getBoundingClientRect();
    const zoom = escala.getBoundingClientRect().width / LARGURA;
    const seno = entre((x - r.left - r.width / 2) / (zoom * RAIO), -1, 1);
    return entre((Math.asin(seno) * 180) / Math.PI / (2 * ANGULO) + 0.5, 0, 1) * total;
  }

  // Um leve encaixe em cada momento, como o clique de um botão de girar.
  function comEncaixe(s) {
    const { a, b, u } = vizinhas(s);
    return a.s + (b.s - a.s) * (0.35 * u + 0.65 * suave((u - 0.15) / 0.7));
  }

  const maisPerto = (s) => paradas.reduce((m, p) => (Math.abs(p.s - s) < Math.abs(m.s - s) ? p : m));

  function pegar() {
    toque.pegou = true;
    modo = 'dedo';
    clearTimeout(volta);
    tela.setPointerCapture(toque.id);
    tela.classList.add('pego');
  }

  function soltar(s) {
    modo = 'solto';
    irPara(maisPerto(s).s, 'solta');
    clearTimeout(volta);
    volta = setTimeout(voltar, VOLTA_MS);
  }

  function voltar() {
    clearTimeout(volta);
    if (toque && toque.pegou) return;
    modo = 'agora';
    irPara(paradas.length ? lugarDaHora(horaDeAgora()) : 0, 'volta');
  }

  tela.addEventListener('pointerdown', (e) => {
    if (e.button > 0 || (toque && toque.pegou) || !paradas.length) return;
    toque = { id: e.pointerId, x0: e.clientX, y0: e.clientY, s: 0, t: 0, v: 0, pegou: false };
  });

  tela.addEventListener('pointermove', (e) => {
    if (!toque || e.pointerId !== toque.id) return;
    if (!toque.pegou) {
      const dx = Math.abs(e.clientX - toque.x0);
      if (dx < 4 || dx < Math.abs(e.clientY - toque.y0)) return; // pode ser só a página rolando
      pegar();
      toque.s = lugarDoDedo(e.clientX);
      toque.t = e.timeStamp;
    }
    const s = lugarDoDedo(e.clientX);
    const dt = Math.max(1, e.timeStamp - toque.t);
    toque.v = 0.7 * ((s - toque.s) / dt) + 0.3 * toque.v;
    toque.s = s;
    toque.t = e.timeStamp;
    irPara(comEncaixe(s), 'dedo');
  });

  tela.addEventListener('pointerup', (e) => {
    if (!toque || e.pointerId !== toque.id) return;
    const { pegou, s, t, v } = toque;
    toque = null;
    tela.classList.remove('pego');
    if (!pegou) soltar(lugarDoDedo(e.clientX));                        // toque simples: vai até ali
    else soltar(entre(s + (e.timeStamp - t < 60 ? v * 45 : 0), 0, total)); // com embalo, passa um pouco
  });

  tela.addEventListener('pointercancel', (e) => {
    if (!toque || e.pointerId !== toque.id) return;
    const { pegou, s } = toque;
    toque = null;
    tela.classList.remove('pego');
    if (pegou) soltar(s);
  });

  // No iPhone, segura a rolagem da página enquanto o dedo está levando o ponteiro.
  tela.addEventListener('touchmove', (e) => { if (toque && toque.pegou && e.cancelable) e.preventDefault(); }, { passive: false });

  tela.addEventListener('keydown', (e) => {
    if (!paradas.length) return;
    const n = paradas.indexOf(modo === 'agora' ? acesa : maisPerto(meta));
    const para = {
      ArrowRight: n + 1, ArrowUp: n + 1, ArrowLeft: n - 1, ArrowDown: n - 1, Home: 0, End: paradas.length - 1,
    }[e.key];
    if (para === undefined) return;
    e.preventDefault();
    soltar(paradas[entre(para, 0, paradas.length - 1)].s);
  });

  // ---------------------------------------------------------------------------
  // Início
  // ---------------------------------------------------------------------------
  let estreia = true;
  function trocar(itens) {
    montar(itens);
    tela.setAttribute('aria-valuemax', paradas.length);
    acesa = undefined;
    if (estreia && !semMovimento.matches) { // o ponteiro sai do repouso à vista, atravessando o dia
      irPara(pos, 'volta');
      volta = setTimeout(voltar, 420);
    } else {
      voltar();
    }
    estreia = false;
  }

  preparar();
  document.fonts.load('11px "Departure Mono"').then(pintar, () => {});
  addEventListener('resize', () => { preparar(); pintar(); });
  setInterval(() => { if (modo === 'agora') voltar(); }, 15000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) voltar(); });

  return {
    no: tela,
    trocar,
    // Leva o ponteiro até um momento da tabela.
    mostrar(id) {
      const p = paradas.find((q) => q.item.id === id);
      if (p) soltar(p.s);
    },
  };
};
