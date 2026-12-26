'use strict';

// A folha que sobe de baixo para criar ou mudar um momento do dia ou um aviso.
self.Editor = (() => {
  const { ICONES, el, matriz } = self.Desenhos;
  const { Momentos } = self;
  const NOMES = { capsula: 'cápsula', relogio: 'relógio', dolar: 'dólar' };

  const rotina = document.getElementById('rotina');
  const folha = document.getElementById('editor');
  const form = folha.querySelector('.card');
  const campos = form.elements;
  const titulo = document.getElementById('editor-titulo');
  const chave = form.querySelector('.chave');
  const falta = form.querySelector('.falta');
  const recado = form.querySelector('.recado');
  const excluir = form.querySelector('.excluir');

  let aberto = null;     // o que está sendo editado: { item, perto, soAviso, aoSalvar, quem }
  let certeza = 0;       // "Excluir" pede um segundo toque

  form.querySelector('.icones').append(...Object.keys(ICONES).map((nome) => el('label', {},
    el('input', { type: 'radio', name: 'icone', value: nome, 'aria-label': NOMES[nome] || nome }),
    matriz(ICONES[nome], { passo: 2.5, ponto: 1.9 }))));

  // ---------------------------------------------------------------------------
  // Abrir e fechar
  // ---------------------------------------------------------------------------
  // item: o que vai mudar. perto: lugar no dia de um momento novo. Sem nenhum dos dois, é um aviso novo.
  function abrir({ item = null, perto, aoSalvar }) {
    if (aberto) return;
    const soAviso = item ? !Momentos.naTabela(item.id) : !perto;
    aberto = { item, soAviso, aoSalvar, perto: item ? item.perto : perto, quem: document.activeElement };
    const nome = soAviso ? 'aviso' : 'momento';
    titulo.textContent = `${item ? 'Mudar' : 'Novo'} ${nome}`;
    form.classList.toggle('aviso', soAviso);

    const i = item || {};
    for (const c of ['hora', 'ate', 'quando', 'texto', 'nota']) campos[c].value = i[c] || '';
    campos.tipo.value = i.quando ? 'quando' : 'hora';
    campos.icone.value = i.icone || 'relogio';
    chave.setAttribute('aria-checked', String(!!i.aviso));
    listarVizinhos();

    excluir.hidden = !item;
    hesitar();
    arrumar();

    folha.classList.add('open');
    folha.setAttribute('aria-hidden', 'false');
    rotina.inert = true;
    form.scrollTop = 0;
    form.focus({ preventScroll: true });
    try { history.pushState({ nl: 'editor' }, ''); } catch { /* ok */ }
  }

  function fechar() {
    if (!aberto) return;
    const { quem } = aberto;
    aberto = null;
    if (document.activeElement) document.activeElement.blur(); // recolhe o teclado
    folha.classList.remove('open');
    folha.setAttribute('aria-hidden', 'true');
    rotina.inert = false;
    self.APP.focar(quem);
    if (history.state && history.state.nl === 'editor') history.back();
  }

  // ---------------------------------------------------------------------------
  // A folha acompanha o que está sendo escolhido
  // ---------------------------------------------------------------------------
  const comHora = () => aberto.soAviso || campos.tipo.value === 'hora';
  const avisa = () => aberto.soAviso || (comHora() && chave.getAttribute('aria-checked') === 'true');

  function arrumar() {
    falta.textContent = '';
    form.classList.toggle('sem-hora-certa', !comHora());
    for (const c of [campos.hora, campos.ate]) {
      c.previousElementSibling.textContent = c.value || '--:--';
      c.previousElementSibling.classList.toggle('vazio', !c.value);
    }
    // Quem liga um aviso com a chave geral desligada ficaria esperando à toa.
    recado.textContent = avisa() && !self.Avisos.ligado() ? 'Para tocar, a chave Avisos também precisa estar ligada.' : '';
  }

  // Sem hora certa, o momento fica logo depois de outro.
  function listarVizinhos() {
    const { item, perto } = aberto;
    const vizinhos = Momentos.partes().flatMap((p) => p.itens).filter((i) => i.hora && i !== item);
    campos.perto.replaceChildren(el('option', { value: '04:00' }, 'Começo do dia'),
      ...vizinhos.map((i) => el('option', { value: i.hora }, `${i.hora} ${i.texto}`)));
    const aqui = item && item.hora ? Momentos.lugar(item) : Momentos.lugar({ perto: perto || '04:00' });
    campos.perto.selectedIndex = vizinhos.filter((i) => Momentos.lugar(i) <= aqui).length;
    if (!aberto.perto) aberto.perto = campos.perto.value;
  }

  // O horário na tela é desenhado aqui, sempre em 24 horas; o campo do aparelho fica por cima, invisível.
  // No celular o toque já abre a escolha de hora; com mouse, é preciso pedir.
  for (const c of [campos.hora, campos.ate]) {
    c.addEventListener('click', () => {
      if (matchMedia('(pointer: fine)').matches && c.showPicker) c.showPicker();
    });
  }

  campos.perto.addEventListener('change', () => { aberto.perto = campos.perto.value; });
  form.addEventListener('input', arrumar);
  form.addEventListener('change', arrumar);
  chave.addEventListener('click', () => {
    chave.setAttribute('aria-checked', String(chave.getAttribute('aria-checked') !== 'true'));
    arrumar();
  });

  // ---------------------------------------------------------------------------
  // Salvar e excluir
  // ---------------------------------------------------------------------------
  // O que falta aparece no lugar do título, ao lado do botão de salvar.
  function faltou(texto, campo) {
    falta.textContent = texto;
    if (campo) campo.focus();
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!aberto) return;
    const { item, soAviso, perto, aoSalvar } = aberto;
    const [hora, ate, quando, texto, nota] = ['hora', 'ate', 'quando', 'texto', 'nota']
      .map((c) => campos[c].value.trim().replace(/\s+/g, ' '));

    if (comHora() && !hora) { faltou('Falta escolher o horário', campos.hora); return; }
    if (!comHora() && !quando) { faltou('Falta escrever quando é', campos.quando); return; }
    if (!texto) { faltou('Falta escrever o que fazer', campos.texto); return; }
    const id = item ? item.id : `m${Date.now().toString(36)}`;
    if (avisa() && !Momentos.cabe(hora, id)) {
      faltou(`Já são ${Momentos.MAX_HORARIOS} horários com aviso, o máximo`);
      return;
    }

    const novo = { id, ...(comHora() ? { hora } : { quando, perto }), texto };
    if (!soAviso) novo.icone = campos.icone.value;
    if (!soAviso && nota) novo.nota = nota;
    if (!soAviso && comHora() && ate && ate !== hora) novo.ate = ate;
    // O texto do aviso que veio pronto só vale enquanto o momento for o mesmo.
    if (avisa()) novo.aviso = (item && texto === item.texto && nota === (item.nota || '') && item.aviso) || true;

    fechar();
    Momentos.guardar(novo, soAviso ? 'avisos' : 'momentos');
    if (aoSalvar) aoSalvar(id);
  });

  function hesitar() {
    clearTimeout(certeza);
    certeza = 0;
    excluir.textContent = `Excluir ${aberto.soAviso ? 'aviso' : 'momento'}`;
    excluir.classList.remove('certeza');
  }

  excluir.addEventListener('click', () => {
    if (!certeza) {
      excluir.textContent = 'Toque de novo para excluir';
      excluir.classList.add('certeza');
      certeza = setTimeout(() => { if (aberto) hesitar(); }, 3500);
      return;
    }
    const { id } = aberto.item;
    clearTimeout(certeza);
    fechar();
    Momentos.tirar(id);
  });

  folha.querySelector('.scrim').addEventListener('click', fechar);
  form.querySelector('.fecha').addEventListener('click', fechar);
  self.APP.arrastarParaFechar(form, fechar);
  addEventListener('popstate', fechar);
  addEventListener('keydown', (e) => { if (e.key === 'Escape') fechar(); });

  return { abrir, fechar };
})();
