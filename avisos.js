'use strict';

// Avisos da rotina. Quem toca o aviso é o servidor no Google, na hora certa, mesmo com o app
// fechado. Aqui ficam a chave de ligar, a lista dos horários e o cadastro deste aparelho.
self.Avisos = (() => {
  const { servidor } = self.APP;
  const { Momentos, Editor } = self;
  const { SINAIS, el, matriz } = self.Desenhos;
  const GUARDADO = 'rt.avisos';              // o que já foi cadastrado no servidor
  const CONFERIR_A_CADA = 6 * 60 * 60 * 1000;

  const instalado = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const iOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const suportado = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

  const ler = () => { try { return JSON.parse(localStorage.getItem(GUARDADO)); } catch { return null; } };
  const guardar = (v) => {
    try { if (v) localStorage.setItem(GUARDADO, JSON.stringify(v)); else localStorage.removeItem(GUARDADO); } catch { /* ok */ }
  };

  const horarios = () => [...new Set(Momentos.avisos().map((a) => a.hora))];

  let botao;
  let recado;
  let lista;
  let ocupado = false;

  // ---------------------------------------------------------------------------
  // Mensagens embaixo da chave
  // ---------------------------------------------------------------------------
  function dizer(texto, acao) {
    recado.replaceChildren(texto || '');
    if (!acao) return;
    const n = acao.link
      ? el('a', { href: acao.link, target: '_blank', rel: 'noopener' }, acao.nome)
      : el('button', { type: 'button' }, acao.nome);
    if (acao.fazer) n.addEventListener('click', acao.fazer);
    recado.append(' ', n, '.');
  }

  const falar = {
    instalar: () => dizer('Os avisos só chegam no app instalado. No Safari, toque em Compartilhar, depois em “Adicionar à Tela de Início”, e abra pelo ícone.'),
    semSuporte: () => dizer('Este navegador não recebe avisos.'),
    semServidor: () => dizer('Os avisos saem do seu servidor no Google, que ainda não está conectado.', { nome: 'Conectar', fazer: servidor.conectar }),
    antigo: () => dizer('Seu servidor no Google é a versão antiga, que ainda não manda avisos.', { nome: 'Veja como atualizar', link: servidor.guia }),
    negado: () => dizer(iOS
      ? 'As notificações deste app estão bloqueadas. Libere em Ajustes, Notificações, e ligue de novo.'
      : 'As notificações deste site estão bloqueadas. Libere nas configurações do navegador e ligue de novo.'),
    semRede: () => dizer('Não consegui falar com o servidor. Confira a internet e tente de novo.'),
    ligado: () => dizer('Ligado. Um aviso de teste está chegando agora.'),
    vazio: () => dizer('Nenhum aviso na lista. Adicione um para ele tocar.'),
    reprogramando: () => dizer('Reprogramando os avisos…'),
    reprogramado: () => dizer('Pronto, avisos reprogramados.'),
    pendente: () => dizer('Não consegui falar com o servidor agora. A mudança vale assim que o app conseguir.'),
    caiu: () => dizer('O aparelho cancelou os avisos. Ligue de novo para voltar a receber.'),
    falha: (detalhe) => dizer(`Não deu para ligar os avisos.${detalhe ? ` ${detalhe}` : ''}`),
  };

  const ligado = () => suportado && !!ler() && Notification.permission === 'granted';

  function pintar() {
    botao.setAttribute('aria-checked', String(ligado()));
    botao.setAttribute('aria-busy', String(ocupado));
    lista.classList.toggle('ligada', ligado());
  }

  // ---------------------------------------------------------------------------
  // Cadastro
  // ---------------------------------------------------------------------------
  function bytes(base64url) {
    const b = atob(base64url.replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(b, (c) => c.charCodeAt(0));
  }

  const mesmaChave = (inscricao, chave) => {
    const atual = inscricao.options && inscricao.options.applicationServerKey;
    if (!atual) return true;
    const a = new Uint8Array(atual);
    const b = bytes(chave);
    return a.length === b.length && a.every((x, i) => x === b[i]);
  };

  // Sem o service worker de pé, "ready" espera para sempre: melhor desistir e avisar.
  const pronto = () => Promise.race([
    navigator.serviceWorker.ready,
    new Promise((_, falhou) => setTimeout(() => falhou(Object.assign(new Error(), { detail: 'Feche e abra o app, e tente de novo.' })), 10000)),
  ]);

  async function inscrever(chave) {
    const reg = await pronto();
    let inscricao = await reg.pushManager.getSubscription();
    if (inscricao && !mesmaChave(inscricao, chave)) {
      await inscricao.unsubscribe();
      inscricao = null;
    }
    return inscricao || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(chave) });
  }

  // Endereço e chaves que o servidor precisa para mandar (e cifrar) o aviso deste aparelho.
  function cadastro(inscricao, horas) {
    const { endpoint, keys } = inscricao.toJSON();
    return { aparelho: endpoint, chave: keys.p256dh, segredo: keys.auth, horarios: horas.join(',') };
  }

  const anotar = (inscricao, horas) => guardar({ aparelho: inscricao.endpoint, horarios: horas.join(','), em: Date.now() });

  async function chaveDoServidor() {
    if (servidor.avisos() === undefined) await servidor.sincronizar();
    const a = servidor.avisos();
    if (a === undefined) throw Object.assign(new Error(), { kind: 'network' });
    if (a && a.erro) throw Object.assign(new Error(), { kind: 'server', detail: a.erro });
    return a && a.chave;
  }

  async function ligar() {
    if (!suportado) { if (iOS && !instalado) falar.instalar(); else falar.semSuporte(); return; }
    if (!servidor.conectado()) { falar.semServidor(); return; }
    const horas = horarios();
    if (!horas.length) { falar.vazio(); return; }
    // O pedido de permissão precisa sair direto do toque, antes de qualquer espera.
    const permissao = await Notification.requestPermission();
    if (permissao !== 'granted') { falar.negado(); return; }
    const chave = await chaveDoServidor();
    if (!chave) { falar.antigo(); return; }
    const inscricao = await inscrever(chave);
    const r = await servidor.chamar({ avisos: 'ligar', ...cadastro(inscricao, horas) });
    anotar(inscricao, horas);
    if (r.avisos.teste === true) falar.ligado();
    else dizer(`Ligado, mas o aviso de teste não saiu${r.avisos.erro ? `: ${r.avisos.erro}` : '.'}`);
  }

  async function desligar() {
    const salvo = ler();
    guardar(null);
    dizer('');
    const reg = await pronto();
    const inscricao = await reg.pushManager.getSubscription();
    if (inscricao) await inscricao.unsubscribe();
    // Sem rede, tudo bem: o servidor descobre sozinho no próximo envio e apaga o cadastro.
    if (servidor.conectado()) await servidor.chamar({ avisos: 'desligar', aparelho: salvo.aparelho }).catch(() => {});
  }

  async function tocar() {
    if (ocupado) return;
    ocupado = true;
    const desligando = ligado();
    pintar();
    try {
      await (desligando ? desligar() : ligar());
    } catch (err) {
      if (err && (err.kind === 'network' || err.kind === 'timeout')) falar.semRede();
      else falar.falha(err && err.detail);
    } finally {
      ocupado = false;
      pintar();
      atualizar(); // se a lista mudou enquanto isso
    }
  }

  // Confirma que o aparelho segue inscrito e que o servidor sabe os horários. Responde false
  // quando não dá para falar com o servidor agora.
  async function conferir() {
    const salvo = ler();
    if (!salvo || !suportado) return true;
    if (ocupado) return false;
    if (Notification.permission !== 'granted') { guardar(null); falar.negado(); pintar(); return true; }
    const a = servidor.avisos();
    if (a === null) { falar.antigo(); return true; }
    if (!a || !a.chave) return false;
    const horas = horarios();
    try {
      const inscricao = await inscrever(a.chave);
      const igual = inscricao.endpoint === salvo.aparelho && salvo.horarios === horas.join(',');
      if (igual && Date.now() - salvo.em < CONFERIR_A_CADA) return true;
      if (horas.length) await contar(inscricao, horas, salvo);
      else await servidor.chamar({ avisos: 'desligar', aparelho: salvo.aparelho });
      if (ler()) anotar(inscricao, horas); // a chave pode ter sido desligada enquanto isso
      return true;
    } catch (err) {
      if (err && err.kind) return false;     // sem rede agora: tenta na próxima vez
      guardar(null);
      falar.caiu();
      pintar();
      return true;
    }
  }

  async function contar(inscricao, horas, salvo) {
    const mandar = (quais) => servidor.chamar({
      avisos: 'conferir',
      ...cadastro(inscricao, quais),
      ...(inscricao.endpoint !== salvo.aparelho && { antigo: salvo.aparelho }),
    });
    // O Google aceita 20 despertadores por projeto, e o servidor marca os novos antes de apagar os
    // velhos: numa troca grande, saem primeiro os que não valem mais.
    const antes = salvo.horarios ? salvo.horarios.split(',') : [];
    if (new Set([...antes, ...horas]).size > 18) {
      const ficam = horas.filter((h) => antes.includes(h));
      await mandar(ficam.length ? ficam : horas.slice(0, 1));
    }
    await mandar(horas);
  }

  // Roda quando a lista muda e quando o servidor responde: um pedido de cada vez.
  let fila = Promise.resolve();
  async function atualizar() {
    const mudou = ligado() && ler().horarios !== horarios().join(',');
    if (mudou) falar.reprogramando();
    fila = fila.then(conferir);
    const foi = await fila;
    if (!mudou || !ligado()) return;
    if (!foi) falar.pendente();
    else if (horarios().length) falar.reprogramado();
    else falar.vazio();
  }

  // ---------------------------------------------------------------------------
  // Na tela: a chave e a lista. Tocar num aviso muda o horário e o que fazer.
  // ---------------------------------------------------------------------------
  function linha(a) {
    const b = el('button', { class: 'passo-botao', type: 'button', 'aria-label': `Mudar aviso: ${a.hora}, ${a.texto}` },
      el('span', { class: 'passo-hora' }, el('time', { datetime: a.hora }, a.hora)),
      el('span', { class: 'passo-texto' }, a.texto),
      matriz(SINAIS.lapis, { passo: 2, ponto: 1.5 }));
    b.addEventListener('click', () => Editor.abrir({ item: Momentos.achar(a.id) }));
    return el('li', { class: 'passo' }, b);
  }

  function linhaVaga() {
    const b = el('button', { class: 'passo-botao', type: 'button' },
      el('span', { class: 'passo-hora', 'aria-hidden': 'true' }, '--:--'),
      el('span', { class: 'passo-texto' }, 'Adicionar aviso'),
      matriz(SINAIS.mais, { passo: 2, ponto: 1.5 }));
    b.addEventListener('click', () => Editor.abrir({}));
    return el('li', { class: 'passo vaga' }, b);
  }

  const listar = () => lista.replaceChildren(...Momentos.avisos().map(linha), linhaVaga());

  function painel() {
    botao = el('button', { class: 'chave', type: 'button', role: 'switch' },
      el('b', {}, 'Avisos'), el('span', { class: 'cursor', 'aria-hidden': 'true' }, el('i')));
    recado = el('p', { class: 'recado', role: 'status' });
    lista = el('ul', { class: 'tela passos avisos-lista' });
    botao.addEventListener('click', tocar);
    document.addEventListener('servidor', atualizar);
    document.addEventListener('momentos', () => { listar(); atualizar(); });
    listar();
    pintar();
    return el('div', { class: 'avisos' }, botao, recado, lista);
  }

  return { painel, ligado };
})();
