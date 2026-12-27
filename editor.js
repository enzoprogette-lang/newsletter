'use strict';

// O "+" e o "Mudar" são a mesma folha. Ela faz uma pergunta só, quando?, e a resposta diz onde o
// item fica: no dia (tem hora ou depende de algo), em Livre (quando der) ou em Ideias (um dia).
// Trocar a resposta de um item que já existe é mudar ele de lugar.
self.Editor = (() => {
  const { APP, Abas, Momentos } = self;
  const { ICONES, el, matriz } = self.Desenhos;
  const { emTempo } = Momentos;
  const NOMES = { capsula: 'cápsula', relogio: 'relógio', dolar: 'dólar' };
  const LISTAS = { hora: 'momentos', depende: 'momentos', livre: 'livres', ideia: 'ideias' };
  const FOLGAS = ['depois:0', 'depois:10', 'depois:30', 'depois:60', 'antes:5', 'antes:10', 'antes:15', 'antes:30', 'antes:60'];

  const no = document.getElementById('editor');
  const form = no.querySelector('.card');
  const campos = form.elements;
  const titulo = document.getElementById('editor-titulo');
  const falta = form.querySelector('.falta');
  const recado = form.querySelector('.recado');
  const excluir = form.querySelector('.excluir');
  const maisOpcoes = form.querySelector('.mais-opcoes');
  const tipos = form.querySelector('.tipos');
  const chaves = Object.fromEntries([...form.querySelectorAll('[data-chave]')].map((c) => [c.dataset.chave, c]));

  let aberto = null;     // o que está sendo editado: { item, perto, aoFechar }
  let certeza = 0;       // "Excluir" pede um segundo toque

  const folha = APP.folha({
    node: no,
    onClose: () => {
      const { aoFechar } = aberto;
      aberto = null;
      return aoFechar && aoFechar();
    },
  });

  form.querySelector('.icones').append(...Object.keys(ICONES).map((nome) => el('label', {},
    el('input', { type: 'radio', name: 'icone', value: nome, 'aria-label': NOMES[nome] || nome }),
    matriz(ICONES[nome], { passo: 2.5, ponto: 1.9 }))));
  tipos.append(...Momentos.TIPOS.map((t) => el('label', {},
    el('input', { type: 'checkbox', name: 'tipos', value: t.id }), el('span', {}, t.nome))));

  const ligada = (nome) => chaves[nome].getAttribute('aria-checked') === 'true';
  const ligar = (nome, sim) => chaves[nome].setAttribute('aria-checked', String(!!sim));

  // ---------------------------------------------------------------------------
  // Abrir
  // ---------------------------------------------------------------------------
  const lugarDe = (item) => ({
    momentos: item.hora && !item.gatilho ? 'hora' : 'depende', ideias: 'ideia',
  }[Momentos.onde(item.id)] || 'livre');

  // item: o que vai mudar; sem ele, é um novo. lugar: a resposta que já vem escolhida.
  // de: a folha que dá lugar a esta. aoFechar: roda ao salvar ou desistir, e pode devolver outra folha.
  function abrir({ item = null, lugar, de, aoFechar }) {
    if (aberto) return;
    const i = item || {};
    const veio = item && lugarDe(item);
    const vai = lugar || veio || 'hora';
    aberto = { item, aoFechar, perto: i.perto };
    titulo.textContent = item ? 'Mudar' : 'Novo';

    // A primeira linha de uma ideia é o nome dela; o resto vira observação, se ela sair do papel.
    const [nome, ...resto] = veio === 'ideia' && vai !== 'ideia' ? i.texto.trim().split('\n') : [i.texto || ''];
    campos.texto.value = nome;
    campos.nota.value = resto.join('\n').trim() || i.nota || '';
    for (const c of ['hora', 'ate', 'quando']) campos[c].value = i[c] || '';
    campos.lista.value = (i.lista || []).join('\n');
    campos.lugar.value = vai;
    campos.vez.value = i.dia ? (i.dia > Momentos.hoje().data ? 'amanha' : 'hoje') : !item || Momentos.onde(i.id) === 'momentos' ? 'sempre' : 'hoje';
    campos.dura.value = (i.dura || 60) <= 15 ? '15' : (i.dura || 60) <= 60 ? '60' : '120';
    campos['prazo-novo'].value = i.prazo || self.Ideias.prazo();
    campos.acao.value = i.acao || '';
    campos.icone.value = i.icone || 'relogio';
    for (const t of campos.tipos) t.checked = !(i.menos || []).includes(t.value);
    ligar('aviso', i.aviso);
    ligar('essencial', i.essencial);
    ligar('prioridade', i.prioridade);
    ligar('volta', veio === 'livre' && !i.uma);
    listarMomentos(i);
    mostrarOpcoes(false);

    excluir.hidden = !item;
    hesitar();
    folha.open(de);
    arrumar();
  }

  // Os momentos de que este pode depender e os que podem ficar antes dele na lista.
  function listarMomentos(i) {
    const nome = (m) => [m.hora || m.quando, m.texto].join(' ');
    campos.base.replaceChildren(el('option', { value: '' }, 'Outra coisa (escrever)'),
      ...Momentos.bases(i.id).map((m) => el('option', { value: m.id }, nome(m))));
    campos.base.value = i.gatilho ? i.gatilho.de : '';
    campos.folga.replaceChildren(...FOLGAS.map((f) => el('option', { value: f }, textoDaFolga(f))));
    campos.folga.value = i.gatilho ? `${i.gatilho.lado}:${i.gatilho.min}` : FOLGAS[0];

    const vizinhos = Momentos.momentos().filter((m) => m.hora && m.id !== i.id);
    campos.perto.replaceChildren(el('option', { value: '04:00' }, 'Começo do dia'),
      ...vizinhos.map((m) => el('option', { value: m.hora }, nome(m))));
    const aqui = i.hora || i.perto ? Momentos.lugar(i) : Momentos.agora().min;
    campos.perto.selectedIndex = vizinhos.filter((m) => Momentos.lugar(m) <= aqui).length;
    if (!aberto.perto) aberto.perto = campos.perto.value;
  }

  function textoDaFolga(valor) {
    const [lado, min] = valor.split(':');
    return min === '0' ? 'Logo depois' : `${emTempo(+min)} ${lado}`;
  }

  // ---------------------------------------------------------------------------
  // A folha acompanha o que está sendo escolhido
  // ---------------------------------------------------------------------------
  const linhas = (texto) => texto.split('\n').map((l) => l.trim().replace(/\s+/g, ' ')).filter(Boolean);
  const curto = (texto) => (texto.length > 24 ? `${texto.slice(0, 24).replace(/\s+\S*$/, '')}…` : texto);

  function gatilho() {
    if (campos.lugar.value !== 'depende' || !campos.base.value) return null;
    const [lado, min] = campos.folga.value.split(':');
    return { de: campos.base.value, lado, min: +min };
  }

  // A hora em que o item vai tocar, se der para saber.
  function horaDele() {
    if (campos.lugar.value === 'hora') return campos.hora.value;
    const g = gatilho();
    const base = g && Momentos.achar(g.de);
    return g && g.lado === 'antes' && base.hora ? Momentos.emHora(Momentos.minutos(base.hora) - g.min) : '';
  }

  function arrumar() {
    const lugar = campos.lugar.value;
    const g = gatilho();
    const hora = horaDele();
    falta.textContent = '';
    for (const n of form.querySelectorAll('[data-em]')) n.hidden = !n.dataset.em.split(' ').includes(lugar);
    for (const n of form.querySelectorAll('.com-base')) n.hidden = !g;
    for (const n of form.querySelectorAll('.sem-base')) n.hidden = !!g;
    form.querySelector('.com-lista').hidden = campos.acao.value !== 'lista';
    chaves.aviso.hidden = lugar !== 'hora' && !hora;
    form.querySelector('.opcoes').hidden = lugar === 'ideia' || maisOpcoes.getAttribute('aria-expanded') !== 'true';

    for (const c of [campos.hora, campos.ate]) {
      c.previousElementSibling.textContent = c.value || '--:--';
      c.previousElementSibling.classList.toggle('vazio', !c.value);
    }

    recado.textContent = explicar(lugar, g, hora);
    crescer();
  }

  function explicar(lugar, g, hora) {
    if (g) {
      const base = Momentos.achar(g.de);
      if (g.lado === 'depois') return `Chega sozinho quando “${curto(base.texto)}” for marcado como feito.`;
      if (!hora) return `“${curto(base.texto)}” não tem hora certa, então este também não toca.`;
      if (!ligada('aviso')) return `Fica às ${hora} e acompanha se “${curto(base.texto)}” mudar de hora.`;
    }
    // Quem liga um aviso com a chave geral desligada ficaria esperando à toa.
    if (LISTAS[lugar] === 'momentos' && ligada('aviso') && hora && !self.Avisos.ligado()) {
      return 'Para tocar, a chave Avisos, no fim da aba Hoje, também precisa estar ligada.';
    }
    if (lugar === 'hora' && campos.vez.value === 'hoje' && hora && Momentos.noDia(Momentos.minutos(hora)) < Momentos.agora().min) {
      return 'Essa hora já passou hoje.';
    }
    return '';
  }

  // As caixas de texto crescem com o que está escrito.
  function crescer() {
    for (const c of form.querySelectorAll('textarea')) {
      c.style.height = '';
      if (c.scrollHeight > c.clientHeight) c.style.height = `${c.scrollHeight}px`;
    }
  }

  function mostrarOpcoes(sim) {
    maisOpcoes.setAttribute('aria-expanded', String(sim));
    maisOpcoes.textContent = sim ? 'Menos opções' : 'Mais opções';
  }

  maisOpcoes.addEventListener('click', () => {
    mostrarOpcoes(maisOpcoes.getAttribute('aria-expanded') !== 'true');
    arrumar();
  });

  // O horário na tela é desenhado aqui, sempre em 24 horas; o campo do aparelho fica por cima, invisível.
  // No celular o toque já abre a escolha de hora; com mouse, é preciso pedir.
  for (const c of [campos.hora, campos.ate]) {
    c.addEventListener('click', () => {
      if (matchMedia('(pointer: fine)').matches && c.showPicker) c.showPicker();
    });
  }

  // Só uma ideia tem várias linhas: nos outros, o "ir" do teclado termina de escrever.
  campos.texto.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || campos.lugar.value === 'ideia') return;
    e.preventDefault();
    campos.texto.blur();
  });

  campos.perto.addEventListener('change', () => { aberto.perto = campos.perto.value; });
  form.addEventListener('input', arrumar);
  form.addEventListener('change', arrumar);
  for (const [nome, chave] of Object.entries(chaves)) {
    chave.addEventListener('click', () => { ligar(nome, !ligada(nome)); arrumar(); });
  }

  // ---------------------------------------------------------------------------
  // Salvar e excluir
  // ---------------------------------------------------------------------------
  // O que falta aparece no lugar do título, ao lado do botão de salvar.
  function faltou(texto, campo) {
    falta.textContent = texto;
    if (campo) campo.focus();
  }

  // O item como ele fica no lugar novo. Em cada lugar só vale uma parte do que está na folha.
  function montar(id) {
    const { item, perto } = aberto;
    const lugar = campos.lugar.value;
    const lista = linhas(campos.lista.value);
    const acao = campos.acao.value === 'lista' && !lista.length ? '' : campos.acao.value;
    const novo = { id, icone: campos.icone.value, ...(acao && { acao }), ...(lista.length && { lista }), ...(item && item.dura && { dura: item.dura }) };

    // Numa ideia, o nome e a observação são um texto só.
    if (lugar === 'ideia') {
      novo.texto = [campos.texto.value.trim(), campos.nota.value.trim()].filter(Boolean).join('\n');
      return { ...novo, prazo: campos['prazo-novo'].value, em: Date.now() };
    }

    const [texto, ...resto] = linhas(campos.texto.value);
    const nota = [...resto, campos.nota.value.trim()].filter(Boolean).join('\n');
    novo.texto = texto;
    if (nota) novo.nota = nota;
    if (lugar === 'livre') {
      const dura = +campos.dura.value;
      if (!novo.dura || (dura === 15) !== (novo.dura <= 15) || (dura === 120) !== (novo.dura > 60)) novo.dura = dura;
      if (ligada('prioridade')) novo.prioridade = true;
      if (!ligada('volta')) novo.uma = true;
      return novo;
    }

    if (item && item.prioridade) novo.prioridade = true;
    const menos = [...campos.tipos].filter((t) => !t.checked).map((t) => t.value);
    if (menos.length) novo.menos = menos;
    if (ligada('essencial')) novo.essencial = true;
    if (lugar === 'hora') {
      const [hora, ate] = [campos.hora.value, campos.ate.value];
      novo.hora = hora;
      if (ate && ate !== hora) novo.ate = ate;
      if (campos.vez.value !== 'sempre') {
        novo.dia = (campos.vez.value === 'hoje' ? Momentos.hoje() : Momentos.amanha()).data;
        // Um livre que sempre volta continua voltando; o resto é feito uma vez só.
        if (!item || item.uma || Momentos.onde(id) !== 'livres') novo.uma = true;
      }
    } else {
      const g = gatilho();
      const velho = item && item.gatilho;
      novo.perto = perto;
      if (g) novo.gatilho = g;
      const igual = g ? velho && ['de', 'lado', 'min'].every((c) => velho[c] === g[c]) : false;
      novo.quando = igual ? item.quando : g ? `${textoDaFolga(campos.folga.value).replace('Logo depois', 'Depois')} de ${curto(Momentos.achar(g.de).texto)}`
        : campos.quando.value.trim().replace(/\s+/g, ' ');
    }
    // O texto do aviso que veio pronto só vale enquanto o momento for o mesmo.
    if (ligada('aviso') && horaDele()) novo.aviso = (item && texto === item.texto && nota === (item.nota || '') && item.aviso) || true;
    return novo;
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!aberto) return;
    const { item } = aberto;
    const lugar = campos.lugar.value;
    const id = item ? item.id : `m${Date.now().toString(36)}`;

    if (!linhas(campos.texto.value).length) { faltou('Falta escrever o que é', campos.texto); return; }
    if (lugar === 'hora' && !campos.hora.value) { faltou('Falta escolher o horário', campos.hora); return; }
    if (lugar === 'depende' && !campos.base.value && !campos.quando.value.trim()) { faltou('Falta escrever quando é', campos.quando); return; }
    if (LISTAS[lugar] === 'momentos') {
      if (ligada('aviso') && horaDele() && !Momentos.cabe(horaDele(), id)) {
        faltou(`Já são ${Momentos.MAX_HORARIOS} horários com aviso, o máximo`);
        return;
      }
      if (![...campos.tipos].some((t) => t.checked)) { faltou('Falta um tipo de dia'); return; }
      if (ligada('essencial') && !Momentos.cabeEssencial(id)) { faltou(`O dia leve já tem ${Momentos.MAX_ESSENCIAIS} coisas`); return; }
    }

    const de = item && Momentos.onde(id);
    const novo = montar(id);
    folha.close();
    guardar(novo, de, LISTAS[lugar]);
  });

  function guardar(novo, de, para) {
    if (!Momentos.guardar(novo, para)) { Abas.dizer('Sem espaço no celular: não deu para salvar'); return; }
    // Quem mudou de lugar, ou não aparece hoje, diz onde foi parar.
    const some = para === 'momentos' && !Momentos.vale(novo);
    if (some) Abas.dizer(novo.dia ? 'Marcado para amanhã' : 'Guardado. Não aparece no dia de hoje', para);
    else if (de !== para) Abas.dizer({ ideias: 'Guardado em Ideias', livres: 'Guardado em Livre', momentos: 'Entrou no seu dia' }[para], para);
    document.dispatchEvent(new CustomEvent('guardado', { detail: { id: novo.id, para } }));
  }

  function hesitar() {
    clearTimeout(certeza);
    certeza = 0;
    excluir.textContent = 'Excluir';
    excluir.classList.remove('certeza');
  }

  excluir.addEventListener('click', () => {
    if (!certeza) {
      excluir.textContent = 'Toque de novo para excluir';
      excluir.classList.add('certeza');
      certeza = setTimeout(hesitar, 3500);
      return;
    }
    const { id } = aberto.item;
    clearTimeout(certeza);
    folha.close();
    Momentos.tirar(id);
  });

  form.querySelector('.fecha').addEventListener('click', () => folha.close());

  return { abrir };
})();
