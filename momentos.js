'use strict';

// Tudo o que a rotina guarda. Um item é sempre o mesmo e só muda de lugar: nasce como ideia, vira
// algo para fazer quando der (livre), ganha um momento no dia e termina nos feitos.
// Começa com o que está em minha-rotina.js; depois da primeira mudança feita pelo app, vale o seu.
// A tela e o service worker (que mostra os avisos) usam este mesmo arquivo.
self.Momentos = (() => {
  const R = self.ROTINA;
  const GUARDADO = 'rt.momentos';  // momentos, livres e feitos
  const IDEIAS = 'rt.ideias';
  const DIA = 'rt.dia';            // o tipo do dia de hoje e o que já foi feito nele
  // Cópia dos avisos e do dia: o service worker não lê o localStorage.
  const CACHE = 'rt-avisos';
  const COPIAS = ['__avisos__.json', '__dia__.json'].map((nome) => new URL(nome, self.location.href).href);
  const VIRADA = 4 * 60;           // às 04:00 começa um dia novo
  const DURA = 30;                 // minutos de um momento que não diz até quando vai
  const LIVRE_MIN = 10;            // menos que isso até o próximo não conta como tempo livre
  const MAX_HORARIOS = 16;         // com aviso: o Google aceita 20 despertadores por projeto
  const MAX_ESSENCIAIS = 3;        // o que fica no dia leve
  const MAX_FEITOS = 200;
  const TIPOS = [
    { id: 'normal', nome: 'Normal' },
    { id: 'corrido', nome: 'Corrido' },
    { id: 'descanso', nome: 'Descanso' },
    { id: 'viagem', nome: 'Viagem' }, // dura mais de um dia: só muda quando a pessoa mudar
  ];
  const PARTES = [
    { titulo: R.manha.titulo, desde: '04:00' },
    { titulo: 'Parte da tarde', desde: '12:00' },
    { titulo: R.noite.titulo, desde: '18:00' },
  ];

  // ---------------------------------------------------------------------------
  // Horas
  // ---------------------------------------------------------------------------
  const dois = (n) => String(n).padStart(2, '0');
  const minutos = (hora) => { const [h, m] = hora.split(':').map(Number); return h * 60 + m; };
  const emHora = (min) => { const m = ((min % 1440) + 1440) % 1440; return `${dois(Math.floor(m / 60))}:${dois(m % 60)}`; };
  // Minutos desde a virada, para 00:30 vir depois de 22:30.
  const noDia = (min) => (min - VIRADA + 1440) % 1440;
  const doRelogio = (d) => noDia(d.getHours() * 60 + d.getMinutes());
  // 15 vira "15 min"; 90 vira "1 h 30".
  const emTempo = (min) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? ` ${dois(min % 60)}` : ''}`);

  function dataDe(d) {
    const v = new Date(d.getTime() - VIRADA * 60000);
    return `${v.getFullYear()}-${dois(v.getMonth() + 1)}-${dois(v.getDate())}`;
  }

  // Sem hora certa, o lugar no dia é logo depois da hora guardada em "perto".
  const lugar = (i) => noDia(minutos(i.hora || i.perto)) + (i.hora ? 0 : 0.5);

  // Na ordem do dia. Quem chega depois de outro fica colado nele.
  function emOrdem(itens) {
    const filhos = new Map();
    const soltos = [];
    for (const i of itens) {
      const base = i.gatilho && i.gatilho.lado === 'depois' && itens.find((b) => b.id === i.gatilho.de);
      if (base) filhos.set(base.id, [...(filhos.get(base.id) || []), i]);
      else soltos.push(i);
    }
    const comFilhos = (i) => [i, ...(filhos.get(i.id) || []).flatMap(comFilhos)];
    return soltos.sort((a, b) => lugar(a) - lugar(b)).flatMap(comFilhos);
  }

  // ---------------------------------------------------------------------------
  // O que está guardado
  // ---------------------------------------------------------------------------
  let pedido = false;
  function escrever(chave, valor) {
    // Pede ao navegador para não apagar a rotina quando faltar espaço.
    if (!pedido && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    pedido = true;
    try { self.localStorage.setItem(chave, JSON.stringify(valor)); return true; } catch { return false; } // sem espaço
  }
  const buscar = (chave) => {
    try { return JSON.parse(self.localStorage.getItem(chave)); } catch { return null; } // o service worker não tem localStorage
  };

  function doArquivo() {
    const momentos = [];
    for (const [parte, desde] of [['manha', PARTES[0].desde], ['noite', PARTES[2].desde]]) {
      let perto = desde;
      R[parte].itens.forEach((i, n) => {
        perto = i.hora || perto;
        momentos.push({ id: `${parte}-${n}`, ...i, ...(!i.hora && { perto }) });
      });
    }
    for (const i of momentos) {
      const base = i.depois && momentos.find((b) => b.texto === i.depois);
      delete i.depois;
      if (base) i.gatilho = { de: base.id, lado: 'depois', min: 0 };
    }
    return { momentos, livres: R.livre.itens.map((i, n) => ({ id: `livre-${n}`, ...i })) };
  }

  function ler() {
    const arquivo = doArquivo();
    const d = buscar(GUARDADO);
    if (!d || !Array.isArray(d.momentos)) return { ...arquivo, feitos: [], avisos: [] }; // nada guardado: vale o arquivo

    // Guardado antes das abas: o que a pessoa mudou fica como está, e o resto ganha o que é novo.
    if (!Array.isArray(d.livres)) {
      d.livres = arquivo.livres;
      for (const i of arquivo.momentos) {
        const seu = d.momentos.find((s) => s.id === i.id);
        if (!seu && i.id === 'manha-8') d.momentos.push(i); // o banho pós-treino morava em outro quadro
        if (!seu || seu.texto !== i.texto) continue;
        for (const c of ['acao', 'menos', 'essencial']) if (i[c] !== undefined) seu[c] = i[c];
        if (i.gatilho && !seu.hora) seu.gatilho = i.gatilho;
      }
    }
    // Os avisos soltos da versão antiga viram momentos que tocam.
    d.momentos.push(...(d.avisos || []).map((a) => ({ icone: 'relogio', aviso: true, ...a })));
    d.avisos = [];
    d.feitos = d.feitos || [];
    return d;
  }

  const dados = { ...ler(), ideias: (buscar(IDEIAS) || []).filter((i) => i.texto && i.texto.trim()) };
  acertar();

  // Quem depende de outro acompanha: antes dele, ganha uma hora de verdade, que até toca;
  // depois dele, vem logo em seguida. Se o outro saiu do dia, fica como estava, sem depender de nada.
  function acertar() {
    const prontos = new Set();
    const ver = (i, caminho = []) => {
      if (!i.gatilho || prontos.has(i)) return;
      const { de, lado, min } = i.gatilho;
      const base = dados.momentos.find((b) => b.id === de);
      if (!base || base === i || caminho.includes(base)) { delete i.gatilho; return; } // saiu do dia, ou é um círculo
      ver(base, [...caminho, i]);
      prontos.add(i);
      if (lado === 'antes' && base.hora) {
        i.hora = emHora(minutos(base.hora) - min);
        delete i.perto;
      } else {
        delete i.hora;
        i.perto = base.hora || base.perto;
      }
    };
    for (const i of dados.momentos) ver(i);
  }

  const contar = (evento, detalhe) => document.dispatchEvent(new CustomEvent(evento, { detail: detalhe }));

  function salvar(mudado) {
    acertar();
    dados.momentos = emOrdem(dados.momentos);
    const { ideias, ...resto } = dados;
    const foi = escrever(GUARDADO, resto);
    copiar();
    contar('momentos', mudado);
    return foi;
  }

  function salvarIdeias(mudada) {
    dados.ideias.sort((a, b) => b.em - a.em);
    const foi = escrever(IDEIAS, dados.ideias);
    contar('ideias', mudada);
    return foi;
  }

  // ---------------------------------------------------------------------------
  // O dia de hoje
  // ---------------------------------------------------------------------------
  // ultimas: quando cada item foi feito pela última vez, para as sugestões variarem.
  const novoDia = (data, antes) => ({
    data,
    tipo: antes && antes.tipo === 'viagem' ? 'viagem' : 'normal',
    leve: false,
    feitos: {},
    marcas: {},
    crono: null,
    ultimas: (antes && antes.ultimas) || {},
  });

  let dia = buscar(DIA) || novoDia(dataDe(new Date()));

  // Passou das 04:00, começa um dia novo: tudo por fazer, nada atrasado.
  function hoje() {
    const data = dataDe(new Date());
    if (dia.data !== data) virar(data);
    return dia;
  }

  function amanha() {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return novoDia(dataDe(d), hoje());
  }

  function virar(data) {
    const { feitos, marcas } = dia;
    const livre = (id) => dados.livres.some((i) => i.id === id);
    const velho = dia;
    dia = novoDia(data, velho);
    // A lista de um item livre continua de onde parou, até ele ser feito.
    for (const id of Object.keys(marcas)) if (livre(id) && !feitos[id]) dia.marcas[id] = marcas[id];

    // O que era só de um dia não fica para trás: feito, vai para os feitos; se não deu, volta a ser livre.
    const passou = [
      ...dados.momentos.filter((i) => i.dia && i.dia < data),
      ...dados.livres.filter((i) => i.uma && feitos[i.id]),
    ];
    if (passou.length) {
      for (const i of passou) {
        const solto = soltar(i);
        dados.momentos = dados.momentos.filter((m) => m !== i);
        dados.livres = dados.livres.filter((m) => m !== i);
        if (i.uma && feitos[i.id]) { dados.feitos.unshift({ ...solto, feito: feitos[i.id] }); continue; }
        if (dados.livres.some((m) => m.prioridade)) delete solto.prioridade; // já tem outra no lugar dela
        dados.livres.push(solto);
      }
      dados.feitos.length = Math.min(dados.feitos.length, MAX_FEITOS);
      salvar();
    } else {
      copiar();
    }
    for (const id of Object.keys(dia.ultimas)) if (!livre(id)) delete dia.ultimas[id]; // só servem para as sugestões
    escrever(DIA, dia); // por último: se o app fechar no meio, a virada recomeça sem perder nada
    contar('dia');
  }

  // O item sem o que só vale dentro do dia.
  function soltar({ hora, ate, quando, perto, gatilho, aviso, dia: _, ...item }) { return item; }

  function guardarDia(mudado) {
    escrever(DIA, dia);
    copiar();
    contar('dia', mudado);
  }

  // Aparece neste dia? O que é de um dia só não depende do tipo e não some no dia leve.
  const vale = (i, d) => (i.dia ? i.dia === d.data : !(i.menos || []).includes(d.tipo) && (!d.leve || !!i.essencial));

  const feito = (id) => !!hoje().feitos[id];

  function marcar(id, sim = !feito(id)) {
    const d = hoje();
    if (sim) {
      d.feitos[id] = Date.now();
      d.ultimas[id] = d.feitos[id];
      if (d.crono && d.crono.id === id) d.crono = null;
    } else {
      delete d.feitos[id];
    }
    guardarDia(id);
  }

  const mudarTipo = (tipo) => { hoje().tipo = tipo; guardarDia(); };
  const mudarLeve = (sim) => { hoje().leve = sim; guardarDia(); };

  // A lista de dentro de um item: o que já foi riscado.
  const marcas = (id) => hoje().marcas[id] || [];
  function riscar(id, n) {
    const antes = marcas(id);
    hoje().marcas[id] = antes.includes(n) ? antes.filter((m) => m !== n) : [...antes, n];
    guardarDia(id);
  }

  // O cronômetro é um só: começar outro larga o que estava correndo. Conta pela hora em que
  // começou, então continua certo com o app fechado.
  function comecar(id) {
    const d = hoje();
    const mesmo = d.crono && d.crono.id === id ? d.crono : { id, soma: 0 };
    d.crono = { ...mesmo, desde: Date.now() };
    delete d.feitos[id];
    guardarDia(id);
  }

  function pausar() {
    const { crono } = hoje();
    if (!crono || !crono.desde) return;
    crono.soma += Date.now() - crono.desde;
    crono.desde = null;
    guardarDia(crono.id);
  }

  function crono(id) {
    const c = hoje().crono;
    if (!c || c.id !== id) return { correndo: false, ms: 0 };
    return { correndo: !!c.desde, ms: c.soma + (c.desde ? Date.now() - c.desde : 0) };
  }

  // ---------------------------------------------------------------------------
  // Agora e a seguir, pelo relógio do aparelho
  // ---------------------------------------------------------------------------
  // As partes ocupadas de um dia: [de, ate], em minutos desde a virada.
  function blocos(d = hoje()) {
    const lista = emOrdem(dados.momentos).filter((i) => i.hora && vale(i, d)).map((i) => {
      const de = noDia(minutos(i.hora));
      const dura = i.ate ? (minutos(i.ate) - minutos(i.hora) + 1440) % 1440 : DURA;
      return { item: i, de, ate: Math.min(1440, de + dura) };
    });
    // Sem hora para terminar, vai no máximo até o próximo começar.
    return lista.map((b) => {
      const proximo = !b.item.ate && lista.find((o) => o.de > b.de);
      return proximo ? { ...b, ate: Math.min(b.ate, proximo.de) } : b;
    });
  }

  // item: o que está acontecendo. seguir: o próximo com hora, e em quantos minutos.
  // estado: 'momento' (tem item), 'livre' (dá tempo de algo) ou 'espera' (o próximo já vem, ou o dia acabou).
  function agora() {
    const d = hoje();
    const min = doRelogio(new Date());
    const todos = blocos(d);
    const abertos = todos.filter((b) => !d.feitos[b.item.id]);
    const atual = abertos.filter((b) => b.de <= min && min < b.ate).pop();
    const proximo = abertos.find((b) => b.de > min);
    const primeiro = !proximo && blocos(amanha())[0];

    // Quem dependia de outro chega quando ele é marcado, e fica até o próximo horário.
    const chamado = !atual && dados.momentos.filter((i) => {
      if (!i.gatilho || i.gatilho.lado !== 'depois' || !vale(i, d) || d.feitos[i.id] || !d.feitos[i.gatilho.de]) return false;
      const desde = doRelogio(new Date(d.feitos[i.gatilho.de])) + i.gatilho.min;
      return desde <= min && !todos.some((b) => b.de > desde && b.de <= min);
    }).sort((a, b) => d.feitos[a.gatilho.de] - d.feitos[b.gatilho.de]).pop();
    // Um momento livre com o cronômetro correndo.
    const correndo = !atual && !chamado && d.crono && d.crono.desde && dados.livres.find((i) => i.id === d.crono.id);

    const item = (atual && atual.item) || chamado || correndo || null;
    const seguir = proximo ? proximo.item : primeiro ? primeiro.item : null;
    const faltam = proximo ? proximo.de - min : primeiro ? primeiro.de + 1440 - min : 0;
    const livre = !item && proximo && min >= todos[0].de && faltam >= LIVRE_MIN;
    return { min, item, seguir, faltam, estado: item ? 'momento' : livre ? 'livre' : 'espera', amanha: !proximo };
  }

  // O que cabe em um tempo livre: a prioridade primeiro, depois o que está há mais tempo sem ser feito.
  function sugestoes(min) {
    const { feitos, ultimas } = hoje();
    return dados.livres.filter((i) => !feitos[i.id] && (i.dura || 60) <= min)
      .sort((a, b) => !!b.prioridade - !!a.prioridade || (ultimas[a.id] || 0) - (ultimas[b.id] || 0));
  }

  // ---------------------------------------------------------------------------
  // Leitura
  // ---------------------------------------------------------------------------
  const LISTAS = ['momentos', 'livres', 'ideias', 'feitos'];
  const onde = (id) => LISTAS.find((l) => dados[l].some((i) => i.id === id));
  const achar = (id) => { const l = onde(id); return l && dados[l].find((i) => i.id === id); };

  const parteDe = (min) => PARTES.filter((p) => noDia(minutos(p.desde)) <= min).pop();

  // Só o que vale hoje. Uma parte vazia só aparece se for a de agora.
  function partes() {
    const d = hoje();
    const atual = parteDe(doRelogio(new Date()));
    const lista = PARTES.map((p) => ({ ...p, atual: p === atual, itens: [] }));
    for (const i of emOrdem(dados.momentos.filter((m) => vale(m, d)))) {
      lista[PARTES.indexOf(parteDe(lugar(i)))].itens.push(i);
    }
    return lista.filter((p) => p.atual || p.itens.length);
  }

  // "06:40 até 06:55", "15:55, 5 min antes de Treino" ou "Pós-janta".
  function quando(i) {
    if (!i.hora) return i.quando || '';
    return i.gatilho ? `${i.hora}, ${i.quando}` : i.ate ? `${i.hora} até ${i.ate}` : i.hora;
  }

  // Todos os que tocam, na ordem do dia, com o texto pronto da notificação.
  function avisos() {
    const curto = (t) => (t && t.length > 140 ? `${t.slice(0, 139)}…` : t);
    return emOrdem(dados.momentos).filter((i) => i.aviso && i.hora).map((i) => ({
      id: i.id,
      hora: i.hora,
      texto: i.texto,
      titulo: i.aviso.titulo || i.texto,
      corpo: [i.hora, curto(i.aviso.texto || i.nota)].filter(Boolean).join('. '),
      menos: i.menos,
      essencial: i.essencial,
      dia: i.dia,
    }));
  }

  // Os horários que o servidor precisa saber: os de hoje e os de amanhã, para tocar mesmo se o app
  // não for aberto.
  function horarios() {
    const dias = [hoje(), amanha()];
    return [...new Set(avisos().filter((a) => dias.some((d) => vale(a, d))).map((a) => a.hora))];
  }

  // Cabe mais um horário com aviso?
  const cabe = (hora, id) =>
    new Set([hora, ...avisos().filter((a) => a.id !== id).map((a) => a.hora)]).size <= MAX_HORARIOS;

  // Cabe mais um essencial?
  const cabeEssencial = (id) => dados.momentos.filter((i) => i.essencial && i.id !== id).length < MAX_ESSENCIAIS;

  // Quem pode servir de gatilho para um momento: todos, menos ele e os que já dependem dele.
  function bases(id) {
    const depende = (i) => !!i && (i.id === id || (!!i.gatilho && depende(dados.momentos.find((b) => b.id === i.gatilho.de))));
    return emOrdem(dados.momentos).filter((i) => !depende(i));
  }

  // ---------------------------------------------------------------------------
  // Mudanças
  // ---------------------------------------------------------------------------
  // Guarda um item em 'momentos', 'livres' ou 'ideias'. Se ele estava em outro lugar, sai de lá.
  function guardar(item, para) {
    const { feitos } = hoje();
    const de = onde(item.id);
    const velho = achar(item.id);
    if (de === para) {
      dados[de] = dados[de].map((i) => (i === velho ? item : i));
    } else {
      if (de) dados[de] = dados[de].filter((i) => i !== velho);
      dados[para] = [...dados[para], item];
      if (feitos[item.id]) { delete feitos[item.id]; escrever(DIA, dia); }
    }
    if (item.prioridade) for (const i of dados.livres) if (i !== item) delete i.prioridade;

    // Mudou a hora: quem vinha logo depois dele, sem hora certa, vai junto.
    if (de === 'momentos' && para === 'momentos' && velho.hora && item.hora && !dados.momentos.some((i) => i.hora === velho.hora)) {
      for (const i of dados.momentos) if (i.perto === velho.hora) i.perto = item.hora;
    }
    return salvarOnde([de, para], item.id);
  }

  function tirar(id) {
    const d = hoje();
    const de = onde(id);
    if (!de) return;
    dados[de] = dados[de].filter((i) => i.id !== id);
    if (d.crono && d.crono.id === id) { d.crono = null; escrever(DIA, d); }
    salvarOnde([de], id);
  }

  function salvarOnde(listas, id) {
    const ideias = !listas.includes('ideias') || salvarIdeias(id);
    const resto = !listas.some((l) => l && l !== 'ideias') || salvar(id);
    return ideias && resto;
  }

  // ---------------------------------------------------------------------------
  // Avisos no service worker
  // ---------------------------------------------------------------------------
  function copiar() {
    if (!('caches' in self)) return;
    const { data, tipo, leve, feitos } = dia;
    const valores = [avisos(), { data, tipo, leve, feitos }];
    caches.open(CACHE).then((c) => Promise.all(COPIAS.map((onde, n) => c.put(onde,
      new Response(JSON.stringify(valores[n]), { headers: { 'content-type': 'application/json' } })))))
      .catch(() => { /* sem espaço */ });
  }

  // Sem a cópia, valem os avisos do arquivo.
  async function avisosCopiados() {
    try {
      const c = await caches.open(CACHE);
      const [lista, ultimo] = await Promise.all(COPIAS.map(async (onde) => { const r = await c.match(onde); return r && r.json(); }));
      return { avisos: lista || avisos(), dia: ultimo || null };
    } catch {
      return { avisos: avisos(), dia: null };
    }
  }

  // Como um aviso está no dia "data": 'toca', 'feito', 'leve', o tipo do dia que tirou ele da lista
  // ou, se for de um dia só, 'antes' ou 'passou'.
  function noAviso(a, ultimo, data) {
    const d = ultimo && ultimo.data === data ? ultimo : novoDia(data, ultimo);
    if (a.dia && data < a.dia) return 'antes';
    if (d.feitos[a.id] || (a.dia && ultimo && ultimo.feitos[a.id])) return 'feito';
    if (a.dia && a.dia < data) return 'passou';
    return vale(a, d) ? 'toca' : d.leve ? 'leve' : d.tipo;
  }

  return {
    MAX_HORARIOS, MAX_ESSENCIAIS, VIRADA, TIPOS,
    minutos, noDia, emHora, emTempo, lugar, dataDe,
    hoje, amanha, feito, marcar, mudarTipo, mudarLeve, marcas, riscar, comecar, pausar, crono,
    blocos, agora, sugestoes, partes, quando, onde, achar, bases, avisos, horarios, cabe, cabeEssencial,
    momentos: () => dados.momentos, livres: () => dados.livres, feitos: () => dados.feitos, ideias: () => dados.ideias,
    vale: (i) => vale(i, hoje()), soltar, guardar, tirar, copiar, avisosCopiados, noAviso,
  };
})();
