'use strict';

// Os momentos do dia e os avisos: os de minha-rotina.js ou, depois da primeira mudança feita
// pelo app, os seus. A tela e o service worker (que mostra os avisos) usam este mesmo arquivo.
self.Momentos = (() => {
  const R = self.ROTINA;
  const GUARDADO = 'rt.momentos';
  const CACHE = 'rt-avisos';       // cópia dos avisos: o service worker não lê o localStorage
  const ENDERECO = new URL('__avisos__.json', self.location.href).href;
  const VIRADA = 4 * 60;           // às 04:00 começa um dia novo
  const MAX_HORARIOS = 16;         // com aviso: o Google aceita 20 despertadores por projeto
  const PARTES = [
    { titulo: R.manha.titulo, desde: '04:00' },
    { titulo: 'Parte da tarde', desde: '12:00' }, // só aparece se tiver algum momento
    { titulo: R.noite.titulo, desde: '18:00' },
  ];

  const minutos = (hora) => { const [h, m] = hora.split(':').map(Number); return h * 60 + m; };
  // Minutos desde a virada, para 00:30 vir depois de 22:30.
  const noDia = (min) => (min - VIRADA + 1440) % 1440;
  // Sem hora certa (como "Pós-janta"), o lugar no dia é logo depois da hora guardada em "perto".
  const lugar = (i) => noDia(minutos(i.hora || i.perto)) + (i.hora ? 0 : 0.5);
  const emOrdem = (itens) => [...itens].sort((a, b) => lugar(a) - lugar(b));

  // ---------------------------------------------------------------------------
  // O que está guardado. momentos: a tabela. avisos: os que só tocam, sem aparecer nela.
  // ---------------------------------------------------------------------------
  function doArquivo(parte, desde) {
    let perto = desde;
    return R[parte].itens.map((i, n) => {
      perto = i.hora || perto;
      return { id: `${parte}-${n}`, ...i, ...(!i.hora && { perto }) };
    });
  }

  function ler() {
    try {
      const d = JSON.parse(self.localStorage.getItem(GUARDADO));
      if (Array.isArray(d.momentos) && Array.isArray(d.avisos)) return d;
    } catch { /* nada guardado: vale o arquivo */ }
    return { momentos: [...doArquivo('manha', PARTES[0].desde), ...doArquivo('noite', PARTES[2].desde)], avisos: [] };
  }

  const dados = ler();

  function salvar(mudado) {
    dados.momentos = emOrdem(dados.momentos);
    try { self.localStorage.setItem(GUARDADO, JSON.stringify(dados)); } catch { /* sem espaço */ }
    copiar();
    document.dispatchEvent(new CustomEvent('momentos', { detail: mudado }));
  }

  // ---------------------------------------------------------------------------
  // Leitura
  // ---------------------------------------------------------------------------
  function partes() {
    const lista = PARTES.map((p) => ({ ...p, itens: [] }));
    for (const i of emOrdem(dados.momentos)) {
      lista.filter((p) => noDia(minutos(p.desde)) <= lugar(i)).pop().itens.push(i);
    }
    return lista.filter((p, n) => n !== 1 || p.itens.length);
  }

  // Todos os que tocam, na ordem do dia, com o texto pronto da notificação.
  function avisos() {
    return emOrdem([...dados.momentos.filter((i) => i.aviso && i.hora), ...dados.avisos]).map((i) => ({
      id: i.id,
      hora: i.hora,
      texto: i.texto,
      titulo: i.aviso.titulo || i.texto,
      corpo: [i.hora, i.aviso.texto || i.nota].filter(Boolean).join('. '),
    }));
  }

  const naTabela = (id) => dados.momentos.some((i) => i.id === id);
  const achar = (id) => [...dados.momentos, ...dados.avisos].find((i) => i.id === id);

  // Cabe mais um horário com aviso?
  const cabe = (hora, id) =>
    new Set([hora, ...avisos().filter((a) => a.id !== id).map((a) => a.hora)]).size <= MAX_HORARIOS;

  // ---------------------------------------------------------------------------
  // Mudanças
  // ---------------------------------------------------------------------------
  // Quem já existe fica na lista em que está; quem é novo entra em "momentos" ou em "avisos".
  function guardar(item, lista) {
    const velho = achar(item.id);
    if (velho) lista = naTabela(item.id) ? 'momentos' : 'avisos';
    dados[lista] = velho ? dados[lista].map((i) => (i === velho ? item : i)) : [...dados[lista], item];

    // Mudou a hora: quem vinha logo depois dele, sem hora certa, vai junto.
    if (velho && velho.hora && item.hora && lista === 'momentos' && !dados.momentos.some((i) => i.hora === velho.hora)) {
      for (const i of dados.momentos) if (i.perto === velho.hora) i.perto = item.hora;
    }
    salvar(item.id);
  }

  function tirar(id) {
    dados.momentos = dados.momentos.filter((i) => i.id !== id);
    dados.avisos = dados.avisos.filter((i) => i.id !== id);
    salvar();
  }

  // ---------------------------------------------------------------------------
  // Cópia para o service worker
  // ---------------------------------------------------------------------------
  function copiar() {
    if (!('caches' in self)) return;
    const copia = new Response(JSON.stringify(avisos()), { headers: { 'content-type': 'application/json' } });
    caches.open(CACHE).then((c) => c.put(ENDERECO, copia)).catch(() => { /* sem espaço */ });
  }

  async function avisosCopiados() {
    try {
      const r = await (await caches.open(CACHE)).match(ENDERECO);
      if (r) return await r.json();
    } catch { /* vale o arquivo */ }
    return avisos();
  }

  return { MAX_HORARIOS, VIRADA, minutos, noDia, lugar, partes, avisos, naTabela, achar, cabe, guardar, tirar, copiar, avisosCopiados };
})();
