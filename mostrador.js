'use strict';

// O mostrador do dia. Parado, ele é um relógio: o ponteiro e os números andam sozinhos com a hora
// certa, e o arco mostra o que do dia está ocupado (aceso) e o que está livre (apagado). Com o dedo,
// a escala se abre, com um lugar para cada momento, e o ponteiro passeia por eles.
self.Mostrador = (aoAcender) => {
  const { el, relogio } = self.Desenhos;
  const { Momentos } = self;
  const { minutos, noDia, VIRADA } = Momentos;
  const semMovimento = matchMedia('(prefers-reduced-motion: reduce)');

  const ANGULO = 38;           // até onde o ponteiro vai, para cada lado do centro
  const RAIO = 178;
  const EIXO = 26;             // o eixo do ponteiro fica abaixo da tela
  const LARGURA = 360;
  const ALTURA = 222;
  const SOBRA = 6;             // de madrugada, o ponteiro descansa um pouco fora da escala
  const VOLTA_MS = 6000;       // sem toque, o ponteiro volta sozinho para a hora de agora
  const MOLAS = { dedo: [36, 1], solta: [15, 0.74], volta: [6.5, 0.86] }; // [rapidez, amortecimento]

  const entre = (v, a, b) => Math.max(a, Math.min(b, v));
  const suave = (u) => { const k = entre(u, 0, 1); return k * k * (3 - 2 * k); };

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
  // A escala das horas: o dia inteiro no arco, com o mesmo espaço para cada hora.
  // ---------------------------------------------------------------------------
  const cheia = (h) => noDia(h * 60);
  let inicio = cheia(6);       // onde ela começa e termina, em minutos desde a virada
  let fim = cheia(23);
  let ocupado = [];            // os trechos com algum momento: { de, ate }

  function medir() {
    ocupado = Momentos.blocos();
    const ultimo = Math.max(0, ...ocupado.map((b) => b.ate));
    inicio = Math.min(cheia(6), ocupado.length ? Math.floor(ocupado[0].de / 60) * 60 : 1440);
    fim = Math.max(cheia(22), Math.min(1440, Math.ceil(ultimo / 60) * 60));
  }

  function anguloDaHora(min) {
    if (min < inicio) return -ANGULO - (SOBRA * (inicio - min)) / inicio;
    if (min > fim) return ANGULO + (SOBRA * (min - fim)) / (1440 - fim);
    return (2 * ANGULO * (min - inicio)) / (fim - inicio) - ANGULO;
  }

  // ---------------------------------------------------------------------------
  // A escala aberta, para o dedo: cada momento é uma parada, medida em graus a partir da primeira.
  // ---------------------------------------------------------------------------
  let paradas = [];
  let tiques = [];
  let total = 0;

  function montar(itens) {
    medir();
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

  // Lugar na escala aberta ↔ ângulo do ponteiro. Um dia inteiro sempre cabe em uma passada de dedo.
  const anguloDe = (s) => (total ? (2 * ANGULO * s) / total - ANGULO : 0);
  const lugarEm = (angulo) => entre((angulo + ANGULO) / (2 * ANGULO), 0, 1) * total;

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
    if (!a && !b) return 0;
    if (!a) return -Math.min(SOBRA, (b.min - min) / 10);
    if (!b) return a.s + Math.min(SOBRA, (min - a.min) / 10);
    return a.s + ((b.s - a.s) * (min - a.min)) / (b.min - a.min);
  }

  // ---------------------------------------------------------------------------
  // Movimento: uma mola leva o ponteiro; os números e as luzes vão atrás dele.
  // ---------------------------------------------------------------------------
  let modo = 'agora';          // 'agora', 'dedo' ou 'solto' (explorado, esperando para voltar)
  let mola = MOLAS.volta;
  let teta = -ANGULO - SOBRA;  // o ângulo do ponteiro
  let vel = 0;
  let meta = teta;             // para onde ele vai
  let abre = 0;                // 0: escala das horas; 1: aberta, com os momentos
  let minuto = 0;              // o que os números mostram
  let agora = Momentos.agora();
  let acesa = null;            // com o dedo, a parada em que o ponteiro está
  let escrito;                 // o que está na tela, para só trocar quando muda
  let rodando = false;
  let antes = 0;
  let volta = 0;

  function escrever(chave, frase, semHora, valor, sentido = 1) {
    tela.setAttribute('aria-valuetext', valor);
    if (escrito === chave + frase) return;
    escrito = chave + frase;
    texto.textContent = frase;
    quando.textContent = semHora || '';
    quando.classList.toggle('comprido', quando.textContent.length > 14);
    if (!semMovimento.matches) {
      texto.animate([{ opacity: 0.15, transform: `translateX(${7 * sentido}px)` }, { opacity: 1, transform: 'none' }],
        { duration: 220, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' });
    }
  }

  // Com o dedo: o momento em que o ponteiro está.
  function acender(p) {
    if (p === acesa) return;
    const sentido = acesa && p.s < acesa.s ? -1 : 1;
    acesa = p;
    const { hora, quando: semHora, texto: frase, id } = p.item;
    escrever(id, frase, hora ? '' : semHora, `${hora || semHora}, ${frase}`, sentido);
    tela.setAttribute('aria-valuenow', paradas.indexOf(p) + 1);
    aoAcender(p.item, agora);
  }

  // Sem o dedo: a hora certa e o que é agora. Roda a cada minuto.
  function situar() {
    agora = Momentos.agora();
    acesa = null;
    const { min, item, seguir, estado } = agora;
    const frase = item ? item.texto
      : estado === 'livre' ? `Livre até ${seguir.hora}`
        : seguir ? `${seguir.texto} às ${seguir.hora}` : 'Nenhum momento com horário';
    const h = noDia(min + 2 * VIRADA);                     // de volta para a hora do relógio
    escrever('agora', frase, '', `Agora, ${Math.floor(h / 60)}:${String(h % 60).padStart(2, '0')}. ${frase}`);
    tela.setAttribute('aria-valuenow', Math.max(1, paradas.filter((p) => p.min <= min).length));
    aoAcender(null, agora);
  }

  function quadro(t) {
    const dt = entre((t - antes) / 1000, 0.001, 0.034);
    antes = t;
    const parado = semMovimento.matches;
    const aberta = modo === 'agora' ? 0 : 1;

    if (parado) { teta = meta; vel = 0; }
    const [rapidez, freio] = mola;
    for (let resta = parado ? 0 : dt; resta > 0; resta -= 0.004) {
      const h = Math.min(resta, 0.004);
      vel += (rapidez * rapidez * (meta - teta) - 2 * freio * rapidez * vel) * h;
      teta += vel * h;
    }
    abre += (aberta - abre) * (parado ? 1 : 1 - Math.exp(-dt / (aberta ? 0.09 : 0.16)));
    if (Math.abs(aberta - abre) < 0.004) abre = aberta;

    let alvoMin = agora.min;
    if (modo !== 'agora') {
      // Os números param em cada momento e correm no caminho entre dois.
      const { a, b, u } = vizinhas(lugarEm(teta));
      acender(u < 0.5 ? a : b);
      alvoMin = a.min + (b.min - a.min) * suave((u - 0.2) / 0.6);
    }
    minuto += (alvoMin - minuto) * (parado ? 1 : 1 - Math.exp(-dt / (modo === 'dedo' ? 0.035 : 0.11)));
    if (Math.abs(alvoMin - minuto) < 0.6) minuto = alvoMin;
    const m = Math.round(minuto + VIRADA) % 1440;
    digitos.mostrar(Math.floor(m / 60), m % 60);
    tela.classList.toggle('sem-hora', !!acesa && !acesa.item.hora);
    tela.classList.toggle('certa', modo === 'agora' && minuto === alvoMin);

    let luzes = false;
    for (const p of paradas) {
      const alvo = p === acesa ? 1 : 0;
      p.luz += (alvo - p.luz) * (parado ? 1 : 1 - Math.exp(-dt / 0.07));
      if (Math.abs(alvo - p.luz) < 0.01) p.luz = alvo; else luzes = true;
    }

    pintar();
    rodando = modo === 'dedo' || luzes || minuto !== alvoMin || abre !== aberta ||
      Math.abs(meta - teta) > 0.004 || Math.abs(vel) > 0.02;
    if (rodando) requestAnimationFrame(quadro);
    else teta = meta;
  }

  function andar() {
    if (rodando) return;
    rodando = true;
    antes = performance.now();
    requestAnimationFrame(quadro);
  }

  function irPara(angulo, comQue) {
    meta = angulo;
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

  function letras(frase, angulo) {
    const [x, y] = ponto(angulo, RAIO + 26);
    // No pixel certo, para a letra não borrar.
    g.fillText(frase, Math.round((x - g.measureText(frase).width / 2) * dpr) / dpr, Math.round((y + 4) * dpr) / dpr);
  }

  function pintar() {
    const k = suave(abre);
    const giro = teta - lugarEm(teta);   // quanto a escala aberta correu
    // Onde um minuto do dia está no arco: entre a escala das horas e a dos momentos.
    const naEscala = (min, s = lugarDaHora(min)) => { const a = anguloDaHora(min); return a + (s + giro - a) * k; };
    agulha.style.transform = `rotate(${teta.toFixed(2)}deg)`;
    // No meio da tela o ponteiro passa atrás dos números: ali, só a ponta fica acesa.
    agulha.style.setProperty('--corpo', (0.06 + 0.94 * suave((Math.abs(teta) - 15) / 17)).toFixed(2));

    g.setTransform(dpr, 0, 0, dpr, (LARGURA / 2) * dpr, ALTURA * dpr); // origem: meio da borda de baixo
    g.clearRect(-LARGURA / 2, -ALTURA, LARGURA, ALTURA);

    const arco = (de, ate) => {
      g.beginPath();
      g.arc(0, EIXO, RAIO, ((de - 90) * Math.PI) / 180, ((ate - 90) * Math.PI) / 180);
      g.stroke();
    };
    const degrade = (cores) => {
      const cor = g.createLinearGradient(-128, 0, 128, 0);
      for (const [onde, qual] of cores) cor.addColorStop(onde, qual);
      return cor;
    };

    // O dia livre é um fio cinza; com o dedo, ele acende em laranja perto do ponteiro.
    g.lineWidth = 1.6;
    g.strokeStyle = degrade([[0, 'rgb(190 187 181 / 0)'], [0.16, 'rgb(190 187 181 / 0.5)'], [0.84, 'rgb(190 187 181 / 0.5)'], [1, 'rgb(190 187 181 / 0)']]);
    arco(-47, 47);
    if (k > 0) {
      g.globalAlpha = k;
      g.strokeStyle = degrade([[0, 'rgb(255 106 26 / 0)'], [0.2, 'rgb(255 122 44 / 0.8)'],
        [entre((ponto(teta, RAIO)[0] + 128) / 256, 0.21, 0.79), '#ffc49c'], [0.8, 'rgb(255 122 44 / 0.8)'], [1, 'rgb(255 106 26 / 0)']]);
      arco(-47, 47);
      g.globalAlpha = 1;
    }

    // As partes ocupadas: o que já passou esfria, o de agora é o mais aceso.
    for (const b of ocupado) {
      const de = naEscala(b.de);
      const ate = Math.max(de + 1.1, naEscala(b.ate));
      const v = Math.min(some(de), some(ate));
      if (!v) continue;
      const eAgora = b.de <= agora.min && agora.min < b.ate;
      g.globalAlpha = v;
      g.lineWidth = 5.5;
      g.shadowBlur = b.ate > agora.min ? 7 * dpr : 0;
      g.shadowColor = 'rgb(255 106 26 / 0.8)';
      g.strokeStyle = eAgora ? '#ffd3b4' : b.ate > agora.min ? '#ff8237' : '#83431f';
      arco(de, ate);
      g.shadowBlur = 0;
      g.globalAlpha = 1;
    }

    g.font = '11px "Departure Mono"';
    if (k < 1) {
      for (let min = Math.ceil(inicio / 60) * 60; min <= fim; min += 60) {
        const hora = ((min + VIRADA) / 60) % 24;
        const angulo = naEscala(min);
        const v = some(angulo) * (1 - k);
        const marca = hora % 3 === 0;
        g.lineWidth = marca ? 1.2 : 1;
        g.strokeStyle = `rgb(255 255 255 / ${(marca ? 0.62 : 0.26) * v})`;
        risco(angulo, RAIO + 5, RAIO + (marca ? 12 : 9));
        if (!marca) continue;
        g.fillStyle = `rgb(207 203 196 / ${v})`;
        letras(`${hora}h`, angulo);
      }
    }
    if (!k) return;

    g.lineWidth = 1;
    for (const s of tiques) {
      const v = some(s + giro) * k;
      if (!v) continue;
      g.strokeStyle = `rgb(255 255 255 / ${0.34 * v})`;
      risco(s + giro, RAIO - 5, RAIO + 1);
    }

    g.lineWidth = 1.2;
    for (const p of paradas) {
      const angulo = p.item.hora ? naEscala(p.min, p.s) : p.s + giro;
      const v = some(angulo) * k;
      if (!v) continue;
      g.globalAlpha = v;
      if (p.item.hora) {
        g.strokeStyle = 'rgb(255 170 112)';
        g.setLineDash([2, 2]);
        risco(angulo, RAIO - 15, RAIO + 9);
        g.setLineDash([]);
        g.fillStyle = `rgb(${mistura([207, 203, 196], [255, 170, 112], p.luz)})`;
        letras(p.item.hora, angulo);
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
    irPara(anguloDe(maisPerto(s).s), 'solta');
    clearTimeout(volta);
    volta = setTimeout(voltar, VOLTA_MS);
  }

  function voltar() {
    clearTimeout(volta);
    if (toque && toque.pegou) return;
    modo = 'agora';
    situar();
    irPara(anguloDaHora(agora.min), 'volta');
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
    irPara(anguloDe(comEncaixe(s)), 'dedo');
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
    const n = modo === 'agora' ? paradas.filter((p) => p.min <= agora.min).length - 1 : paradas.indexOf(maisPerto(lugarEm(meta)));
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
    tela.setAttribute('aria-valuemax', Math.max(1, paradas.length));
    escrito = undefined;
    clearTimeout(volta);
    if (toque) toque = null;
    tela.classList.remove('pego');
    if (estreia && !semMovimento.matches) { // o ponteiro sai do repouso à vista, atravessando o dia
      situar();
      irPara(teta, 'volta');
      volta = setTimeout(voltar, 420);
    } else {
      voltar();
    }
    estreia = false;
  }

  preparar();
  document.fonts.load('11px "Departure Mono"').then(pintar, () => {});
  addEventListener('resize', () => { preparar(); pintar(); });
  // O tempo passou ou algo foi feito: o que está ocupado, livre e aceso pode ter mudado.
  const conferir = () => { if (modo === 'agora') { medir(); voltar(); } };
  document.addEventListener('minuto', conferir);
  document.addEventListener('dia', conferir);

  return {
    no: tela,
    trocar,
    // Leva o ponteiro até um momento da tabela.
    mostrar(id) {
      const p = paradas.find((q) => q.item.id === id);
      if (p) soltar(p.s);
    },
    // Tocaram em algo do momento que está à vista: ele fica mais um pouco.
    segurar() {
      if (modo !== 'solto') return;
      clearTimeout(volta);
      volta = setTimeout(voltar, VOLTA_MS);
    },
  };
};
