'use strict';

// Avisos dos suplementos. Quem toca o aviso é o servidor no Google, na hora certa, mesmo com
// o app fechado. Aqui ficam só a chave de ligar e o cadastro deste aparelho.
self.Avisos = (() => {
  const { servidor } = self.APP;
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

  let botao;
  let recado;
  let horarios = '';
  let ocupado = false;

  // ---------------------------------------------------------------------------
  // Mensagens embaixo da chave
  // ---------------------------------------------------------------------------
  function dizer(texto, acao) {
    recado.replaceChildren(texto || '');
    if (!acao) return;
    const n = document.createElement(acao.link ? 'a' : 'button');
    if (acao.link) Object.assign(n, { href: acao.link, target: '_blank', rel: 'noopener' });
    else { n.type = 'button'; n.addEventListener('click', acao.fazer); }
    n.textContent = acao.nome;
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
    caiu: () => dizer('O aparelho cancelou os avisos. Ligue de novo para voltar a receber.'),
    falha: (detalhe) => dizer(`Não deu para ligar os avisos.${detalhe ? ` ${detalhe}` : ''}`),
  };

  function pintar() {
    botao.setAttribute('aria-checked', String(ligado()));
    botao.setAttribute('aria-busy', String(ocupado));
  }

  const ligado = () => suportado && !!ler() && Notification.permission === 'granted';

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
  function cadastro(inscricao) {
    const { endpoint, keys } = inscricao.toJSON();
    return { aparelho: endpoint, chave: keys.p256dh, segredo: keys.auth, horarios };
  }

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
    // O pedido de permissão precisa sair direto do toque, antes de qualquer espera.
    const permissao = await Notification.requestPermission();
    if (permissao !== 'granted') { falar.negado(); return; }
    const chave = await chaveDoServidor();
    if (!chave) { falar.antigo(); return; }
    const inscricao = await inscrever(chave);
    const r = await servidor.chamar({ avisos: 'ligar', ...cadastro(inscricao) });
    guardar({ aparelho: inscricao.endpoint, horarios, em: Date.now() });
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
    }
  }

  // A cada tanto, confirma que o aparelho segue inscrito e que o servidor sabe os horários.
  async function conferir() {
    const salvo = ler();
    if (!salvo || ocupado || !suportado) return;
    if (Notification.permission !== 'granted') { guardar(null); falar.negado(); pintar(); return; }
    const a = servidor.avisos();
    if (a === null) { falar.antigo(); return; }
    if (!a || !a.chave) return;
    try {
      const inscricao = await inscrever(a.chave);
      const igual = inscricao.endpoint === salvo.aparelho && salvo.horarios === horarios;
      if (igual && Date.now() - salvo.em < CONFERIR_A_CADA) return;
      const params = { avisos: 'conferir', ...cadastro(inscricao) };
      if (inscricao.endpoint !== salvo.aparelho) params.antigo = salvo.aparelho;
      await servidor.chamar(params);
      guardar({ aparelho: inscricao.endpoint, horarios, em: Date.now() });
    } catch (err) {
      if (err && err.kind) return;           // sem rede agora: tenta na próxima vez
      guardar(null);
      falar.caiu();
      pintar();
    }
  }

  // ---------------------------------------------------------------------------
  // A chave na tela
  // ---------------------------------------------------------------------------
  function chave(itens) {
    horarios = itens.map((i) => i.hora).join(',');
    const caixa = document.createElement('div');
    caixa.className = 'avisos';
    caixa.innerHTML = '<button class="chave" type="button" role="switch" aria-checked="false">' +
      '<span><b>Avisos</b></span><span class="cursor" aria-hidden="true"><i></i></span></button>' +
      '<p class="recado" role="status"></p>';
    botao = caixa.querySelector('.chave');
    recado = caixa.querySelector('.recado');
    for (const i of itens) {
      const linha = document.createElement('small');
      linha.textContent = `${i.hora} ${i.texto}`;
      botao.firstChild.append(linha);
    }
    botao.addEventListener('click', tocar);
    document.addEventListener('servidor', conferir);
    pintar();
    return caixa;
  }

  return { chave };
})();
