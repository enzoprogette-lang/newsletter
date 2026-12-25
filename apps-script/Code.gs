/**
 * Rotina e newsletters — seu servidor pessoal no Google Apps Script.
 *
 * Procura no SEU Gmail a edição mais recente de cada newsletter e entrega
 * para o app. No Gmail, usa só permissão de LEITURA (gmail.readonly): não envia,
 * não apaga e não altera nenhum e-mail. As buscas ficam fixas aqui no código.
 *
 * Também toca os avisos dos suplementos na hora certa, mesmo com o app fechado.
 * Para isso usa mais duas permissões: acordar sozinho no horário e falar com o
 * serviço de notificações do seu celular (Apple ou Google).
 *
 * Opcional: também separa os destaques do Instagram do Futebol Interativo,
 * pela API oficial da Meta (veja "Destaques do Futebol Interativo" no guia).
 *
 * Guia de instalação: https://github.com/enzoprogette-lang/newsletter#readme
 */

// Como encontrar cada newsletter (mesma sintaxe da busca do Gmail).
// As buscas de cada uma são tentadas em ordem; vale a primeira que achar algo.
// "pt": usa o filtro IGNORAR_PT, para uma manchete como "STF vai confirmar…" não ficar de fora.
const NEWSLETTERS = {
  money: {
    nome: 'Money Stuff',
    buscas: ['from:noreply@news.bloomberg.com "Money Stuff"', 'from:bloomberg "Money Stuff"'],
  },
  nature: {
    nome: 'Nature Briefing',
    buscas: ['from:briefing@nature.com', 'from:nature.com "Nature Briefing"'],
  },
  marketing: {
    nome: 'Marketing Examples',
    buscas: ['from:harry@marketingexamples.com', 'from:marketingexamples.com'],
  },
  investimentos: {
    nome: 'Morning Times',
    // No fim de semana o Money Times manda edições de cripto e agro: ficam de fora.
    buscas: ['from:moneytimes.com.br -subject:("Crypto Times" OR "Agro Times")',
      'from:"Money Times" -subject:("Crypto Times" OR "Agro Times")'],
    pt: true,
  },
  ia: {
    nome: 'Rolou na IA',
    buscas: ['from:rolounaia.com.br', 'from:"Rolou na IA"'],
    pt: true,
  },
  mktdigital: {
    nome: 'Meio & Mensagem',
    buscas: ['from:meioemensagem.com.br', 'from:"Meio & Mensagem"'],
    pt: true,
  },
  mundo: {
    nome: 'Meio',
    buscas: ['from:newsletter@canalmeio.com.br', 'from:canalmeio.com.br'],
    pt: true,
  },
};

// Futebol Interativo (Instagram). O app já mostra os últimos posts sozinho; com a API
// oficial conectada, o servidor também separa o que é importante e tira a propaganda.
const INSTAGRAM = {
  id: 'interativo',
  nome: 'Futebol Interativo',
  perfil: 'futebolinterativobr',
  dias: 7,      // janela dos destaques
  maximo: 10,   // quantos destaques mostrar
};
const META_API = 'https://graph.facebook.com/v27.0/';

// Assuntos dos destaques: começos de palavras, sem acento (com espaço no fim, a palavra exata).
const TEMAS = [
  {
    nome: 'Neurociência e performance',
    termos: ['neuro', 'cerebr', 'cogni', 'mental', 'mente ', 'psicolog', 'emocion', 'ansiedade', 'pressao',
      'tomada de decis', 'concentracao', 'sono ', 'fisiolog', 'fisioterap', 'lesao', 'lesoes', 'recuperacao',
      'preparacao fisica', 'pre-temporada', 'carga', 'nutric', 'desempenho', 'performance', 'ciencia', 'cientific', 'estudo'],
  },
  {
    nome: 'Mercado do futebol',
    termos: ['mercado', 'contrata', 'transferencia', 'milhao', 'milhoes', 'bilhao', 'bilhoes', 'gestao', 'gestor',
      'saf ', 'patrocin', 'receita', 'investi', 'financ', 'faturamento', 'direitos de transmissao', 'diretor',
      'executivo', 'departamento de futebol', 'comissao tecnica', 'scout', 'analise de dados', 'tecnologia',
      'inteligencia artificial', 'marketing', 'liga '],
  },
];

// Trechos que são chamada para curso, aula ou inscrição: saem do texto antes da análise.
const PROPAGANDA = new RegExp('\\b(comente|comenta|inscrev|inscric|matricul|especializacao|link na bio|link da bio|' +
  'no direct|garanta sua vaga|vagas|desconto|cupom|nossos alunos|nossa formacao|nossas formacoes|aula|ao vivo|e hoje)');

// E-mails de confirmação e boas-vindas não são edições: ficam de fora.
const IGNORAR_PT = '-subject:("confirme sua" OR "confirme seu" OR "confirme o" OR "confirmar inscrição" OR ' +
  '"confirmação de inscrição" OR "confirmação de cadastro" OR "bem-vindo" OR "bem-vinda" OR "boas-vindas")';
const IGNORAR = '-subject:(confirm OR confirme OR confirmar OR confirmation OR subscribed OR ' +
  'subscribing OR subscription OR verify OR verification OR welcome OR "bem-vindo" OR "bem-vinda")';

// Avisos dos suplementos. Os horários e os textos vêm do app (arquivo minha-rotina.js).
const AVISOS = {
  fuso: 'America/Sao_Paulo',
  antes: 2,            // minutos: o servidor acorda um pouco antes e espera a hora exata
  validade: 30 * 60,   // segundos: se o celular estiver sem internet, o aviso ainda vale por este tempo
  aparelhos: 6,        // máximo de aparelhos cadastrados
  contato: 'mailto:avisos@example.com', // o padrão exige um contato; este é genérico, de propósito
};

/** Chamado pelo app (e quando você abre o endereço /exec no navegador). */
function doGet(e) {
  const params = (e && e.parameter) || {};
  if (params.avisos !== undefined) return emJson(responderAvisos(params));
  const doApp = params.have !== undefined;
  let resposta;
  try {
    const have = lerHave(params.have);
    resposta = { ok: true, at: new Date().toISOString(), items: buscarTudo(have), notes: {} };
    juntarInstagram(resposta, have);
    juntarAvisos(resposta);
  } catch (err) {
    resposta = { ok: false, error: explicarErro(err) };
  }
  return doApp ? emJson(resposta) : paginaDeStatus(resposta);
}

function emJson(resposta) {
  return ContentService.createTextOutput(JSON.stringify(resposta))
    .setMimeType(ContentService.MimeType.JSON);
}

/** Rode esta função no editor para autorizar e conferir o que foi encontrado. */
function testar() {
  const items = buscarTudo({});
  Object.keys(NEWSLETTERS).forEach((id) => {
    const it = items[id];
    console.log(NEWSLETTERS[id].nome + ': ' +
      (it ? it.date + ' — ' + it.subject + ' (' + Math.round(it.html.length / 1024) + ' KB)' : 'nenhuma edição encontrada ainda'));
  });
  const ig = { items: {}, notes: {} };
  juntarInstagram(ig, {});
  const destaques = ig.items[INSTAGRAM.id];
  console.log(INSTAGRAM.nome + ': ' + (destaques ? destaques.subject : ig.notes[INSTAGRAM.id] || semDestaques()));
  console.log('Avisos dos suplementos: ' + resumoDosAvisos());
}

/** "money:abc,nature:def" → { money: 'abc', nature: 'def' } (o que o app já tem salvo). */
function lerHave(texto) {
  const have = {};
  String(texto || '').split(',').forEach((par) => {
    const i = par.indexOf(':');
    if (i > 0) have[par.slice(0, i)] = par.slice(i + 1);
  });
  return have;
}

function buscarTudo(have) {
  const items = {};
  Object.keys(NEWSLETTERS).forEach((id) => {
    const msgId = acharUltima(NEWSLETTERS[id]);
    if (!msgId) items[id] = null;
    else if (have[id] === msgId) items[id] = { id: msgId }; // o app já tem esta edição
    else items[id] = montar(Gmail.Users.Messages.get('me', msgId, { format: 'full' }));
  });
  return items;
}

function acharUltima(newsletter) {
  const ignorar = newsletter.pt ? IGNORAR_PT : IGNORAR;
  for (let i = 0; i < newsletter.buscas.length; i++) {
    const r = Gmail.Users.Messages.list('me', { q: newsletter.buscas[i] + ' ' + ignorar, maxResults: 1 });
    if (r && r.messages && r.messages.length) return r.messages[0].id;
  }
  return null;
}

function montar(msg) {
  const headers = {};
  ((msg.payload && msg.payload.headers) || []).forEach((h) => {
    headers[String(h.name).toLowerCase()] = h.value;
  });
  const partes = { html: null, text: null };
  coletar(msg.id, msg.payload, partes);
  let html = partes.html;
  if (!html && partes.text) html = textoParaHtml(partes.text);
  if (!html) html = textoParaHtml(msg.snippet || '');
  return {
    id: msg.id,
    subject: headers.subject || '',
    from: nomeDoRemetente(headers.from || ''),
    date: new Date(Number(msg.internalDate)).toISOString(),
    html: html,
  };
}

/** Percorre as partes do e-mail (MIME) e guarda a primeira versão HTML e a de texto. */
function coletar(msgId, parte, out) {
  if (!parte) return;
  const tipo = String(parte.mimeType || '').toLowerCase();
  const ehAnexo = parte.filename && String(parte.filename).length > 0;
  if (!ehAnexo && tipo === 'text/html' && !out.html) out.html = decodificar(msgId, parte);
  if (!ehAnexo && tipo === 'text/plain' && !out.text) out.text = decodificar(msgId, parte);
  (parte.parts || []).forEach((p) => coletar(msgId, p, out));
}

function decodificar(msgId, parte) {
  const corpo = parte.body || {};
  let dados = corpo.data;
  if (!dados && corpo.attachmentId) {
    dados = Gmail.Users.Messages.Attachments.get('me', msgId, corpo.attachmentId).data;
  }
  if (!dados) return '';
  const bytes = paraBytes(dados);
  const charset = charsetDa(parte) || 'UTF-8';
  try {
    return Utilities.newBlob(bytes).getDataAsString(charset);
  } catch (e) {
    return Utilities.newBlob(bytes).getDataAsString('UTF-8');
  }
}

/** O serviço do Gmail pode devolver os dados como texto base64url ou já como bytes. */
function paraBytes(dados) {
  if (typeof dados !== 'string') return dados;
  let s = dados.replace(/\s/g, '');
  while (s.length % 4) s += '=';
  return Utilities.base64DecodeWebSafe(s);
}

function charsetDa(parte) {
  const ct = (parte.headers || []).filter((h) => String(h.name).toLowerCase() === 'content-type')[0];
  const m = ct && /charset\s*=\s*"?([^";\s]+)"?/i.exec(ct.value);
  return m ? m[1] : null;
}

// ---------------------------------------------------------------------------
// Futebol Interativo: destaques do Instagram pela API oficial da Meta
// (Business Discovery, que lê posts públicos de contas profissionais).
// ---------------------------------------------------------------------------

/** Um problema no Instagram nunca derruba as newsletters: vira só um aviso. */
function juntarInstagram(resposta, have) {
  resposta.items[INSTAGRAM.id] = null;
  const props = PropertiesService.getScriptProperties();
  const token = props.getProperty('IG_TOKEN_FINAL');
  const conta = props.getProperty('IG_CONTA');
  if (!token || !conta) return; // não conectado: o app mostra os posts sem destaques
  try {
    const edicao = montarDestaques(lerPosts(conta, token), new Date());
    if (edicao) resposta.items[INSTAGRAM.id] = have[INSTAGRAM.id] === edicao.id ? { id: edicao.id } : edicao;
  } catch (err) {
    resposta.notes[INSTAGRAM.id] = explicarErroInstagram(err);
  }
}

function lerPosts(conta, token) {
  const campos = 'business_discovery.username(' + INSTAGRAM.perfil + ')' +
    '{media.limit(40){id,caption,permalink,timestamp,media_type}}';
  const r = chamarMeta(conta, { fields: campos, access_token: token });
  return (r.business_discovery && r.business_discovery.media && r.business_discovery.media.data) || [];
}

function chamarMeta(caminho, params) {
  const query = Object.keys(params).map((k) => k + '=' + encodeURIComponent(params[k])).join('&');
  const r = UrlFetchApp.fetch(META_API + caminho + '?' + query, { muteHttpExceptions: true });
  let json = {};
  try { json = JSON.parse(r.getContentText()); } catch (e) { /* tratado abaixo */ }
  if (json.error) {
    const erro = new Error(json.error.message || 'erro da Meta');
    erro.codigo = json.error.code;
    throw erro;
  }
  if (r.getResponseCode() !== 200) throw new Error('a Meta respondeu com o código ' + r.getResponseCode());
  return json;
}

/** Escolhe os posts importantes e monta a "edição". Devolve null se não houver nenhum. */
function montarDestaques(posts, agora) {
  const limite = agora.getTime() - INSTAGRAM.dias * 864e5;
  const destaques = posts
    .map((post) => {
      const texto = semPropaganda(post.caption);
      return { id: post.id, link: post.permalink, data: new Date(dataIso(post.timestamp)), texto: texto, tema: temaDe(texto) };
    })
    .filter((d) => d.tema && d.data.getTime() >= limite)
    .sort((a, b) => b.data - a.data)
    .slice(0, INSTAGRAM.maximo);
  if (!destaques.length) return null;
  return {
    id: 'ig-' + destaques[0].id,
    subject: destaques.length === 1 ? '1 destaque da semana' : destaques.length + ' destaques da semana',
    from: '@' + INSTAGRAM.perfil,
    date: destaques[0].data.toISOString(),
    html: htmlDosDestaques(destaques),
  };
}

/** A Meta manda "2026-12-23T17:58:41+0000"; o padrão pede "+00:00". */
function dataIso(t) {
  return String(t || '').replace(/([+-]\d\d)(\d\d)$/, '$1:$2');
}

function semAcento(t) {
  return String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

/** Tira hashtags e frases de propaganda. Se o post for quase todo propaganda, devolve ''. */
function semPropaganda(legenda) {
  const original = String(legenda || '').replace(/(^|\s)#[^\s#]+/g, '$1');
  const limpo = original.split(/\n+/)
    .map((paragrafo) => (paragrafo.match(/.+?(?:[.!?…]+[^\s\wÀ-ÿ]*(?=\s|$)|$)/g) || [])
      .filter((frase) => !PROPAGANDA.test(semAcento(frase)))
      .join('').trim())
    .filter((paragrafo) => /[a-zà-ÿ]/i.test(paragrafo))
    .join('\n');
  return limpo.length >= original.trim().length * 0.4 ? limpo : '';
}

/** O tema com mais termos no texto, ou null se o post não for sobre nenhum deles. */
function temaDe(texto) {
  if (texto.length < 60) return null; // sobrou só uma frase solta depois de tirar a propaganda
  const t = ' ' + semAcento(texto).replace(/[^a-z0-9-]+/g, ' ') + ' ';
  let melhor = null;
  let pontos = 0;
  TEMAS.forEach((tema) => {
    const n = tema.termos.filter((termo) => t.indexOf(' ' + termo) >= 0).length;
    if (n > pontos) { melhor = tema.nome; pontos = n; }
  });
  return melhor;
}

function htmlDosDestaques(destaques) {
  const secoes = TEMAS.map((tema) => {
    const doTema = destaques.filter((d) => d.tema === tema.nome);
    if (!doTema.length) return '';
    return '<h2 style="margin:26px 0 4px;font-size:13px;letter-spacing:.04em;text-transform:uppercase;color:#b03c04">' +
      escapar(tema.nome) + '</h2>' + doTema.map(htmlDoDestaque).join('');
  }).join('');
  return '<div style="font:16px/1.5 -apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#111;padding:0 16px 20px">' +
    secoes + '</div>';
}

function htmlDoDestaque(d) {
  const linhas = d.texto.split('\n');
  const quando = Utilities.formatDate(d.data, 'America/Sao_Paulo', 'dd/MM HH:mm');
  const link = /^https:\/\/www\.instagram\.com\//.test(d.link || '') ? d.link : 'https://www.instagram.com/' + INSTAGRAM.perfil + '/';
  return '<div style="padding:14px 0;border-bottom:1px solid #ebebeb">' +
    '<p style="margin:0 0 6px;font-weight:650">' + escapar(linhas[0]) + '</p>' +
    linhas.slice(1).map((l) => '<p style="margin:0 0 6px;color:#444">' + escapar(l) + '</p>').join('') +
    '<p style="margin:0;font-size:14px;color:#8c8c8c">' + quando + ' · <a style="color:#111;font-weight:600" href="' +
    escapar(link) + '">Ver o post</a></p></div>';
}

function explicarErroInstagram(err) {
  const msg = String((err && err.message) || err);
  if (err && err.codigo === 190) return 'a conexão com o Instagram expirou. Refaça o passo “conectarInstagram” do guia.';
  if (/external_request|UrlFetchApp/i.test(msg)) {
    return 'falta a permissão de acesso externo no appsscript.json (veja “Destaques do Futebol Interativo” no guia).';
  }
  return 'não consegui ler os destaques agora (' + msg.replace(/access_token=[^&\s]+/g, 'access_token=…') + ').';
}

function semDestaques() {
  const ligado = PropertiesService.getScriptProperties().getProperty('IG_TOKEN_FINAL');
  return ligado ? 'nenhum destaque nos últimos ' + INSTAGRAM.dias + ' dias' : 'posts ao vivo no app (destaques não conectados)';
}

/**
 * Rode UMA vez no editor para ligar os destaques. Antes, em Configurações do projeto →
 * Propriedades do script, crie IG_APP_ID, IG_APP_SECRET e IG_TOKEN (passo a passo no guia).
 */
function conectarInstagram() {
  const props = PropertiesService.getScriptProperties();
  const pegar = (nome) => {
    const v = String(props.getProperty(nome) || '').trim();
    if (!v) throw new Error('Falta a propriedade ' + nome + ' em Configurações do projeto → Propriedades do script.');
    return v;
  };
  const longo = chamarMeta('oauth/access_token', {
    grant_type: 'fb_exchange_token',
    client_id: pegar('IG_APP_ID'),
    client_secret: pegar('IG_APP_SECRET'),
    fb_exchange_token: pegar('IG_TOKEN'),
  }).access_token;
  const paginas = chamarMeta('me/accounts', {
    fields: 'name,access_token,instagram_business_account', access_token: longo,
  }).data || [];
  const pagina = paginas.filter((p) => p.instagram_business_account)[0];
  if (!pagina) {
    throw new Error('Nenhuma Página do Facebook com Instagram profissional ligado. Confira o vínculo e gere o IG_TOKEN de novo.');
  }
  const conta = pagina.instagram_business_account.id;

  // O token da Página não tem data para expirar; se a Meta não aceitar, fica o seu, de uns 60 dias.
  let token = pagina.access_token;
  let validade = 'sem data para expirar';
  let posts;
  try {
    posts = lerPosts(conta, token);
  } catch (e) {
    token = longo;
    validade = 'válida por cerca de 60 dias; depois, gere um IG_TOKEN novo e rode esta função de novo';
    posts = lerPosts(conta, token);
  }
  props.setProperties({ IG_CONTA: conta, IG_TOKEN_FINAL: token });
  props.deleteProperty('IG_TOKEN');
  props.deleteProperty('IG_APP_SECRET');
  console.log('Conectado! Li ' + posts.length + ' posts de @' + INSTAGRAM.perfil + '. Conexão ' + validade + '.');
}

// ---------------------------------------------------------------------------
// Avisos dos suplementos. O app cadastra aqui o aparelho e os horários; um acionador
// do Google acorda o servidor na hora, e ele manda o aviso para o celular.
// ---------------------------------------------------------------------------

/** Um problema nos avisos nunca derruba as newsletters. */
function juntarAvisos(resposta) {
  try {
    resposta.avisos = { chave: chavesDosAvisos().publica };
  } catch (err) {
    resposta.avisos = { erro: explicarErroAvisos(err) };
  }
}

/** Pedidos da chave "Avisos" do app: ligar, conferir ou desligar um aparelho. */
function responderAvisos(params) {
  try {
    return { ok: true, avisos: comTrava(() => cadastrarAparelho(params)) };
  } catch (err) {
    return { ok: false, error: explicarErroAvisos(err) };
  }
}

function cadastrarAparelho(params) {
  const aparelho = { url: String(params.aparelho || ''), chave: String(params.chave || ''), segredo: String(params.segredo || '') };
  let lista = lerSalvo('AVISOS_APARELHOS', []).filter((a) => a.url !== aparelho.url && a.url !== params.antigo);
  if (params.avisos !== 'desligar') {
    const horarios = String(params.horarios || '').split(',');
    // Só serviços de notificação conhecidos: o endereço vem de fora.
    if (!/^https:\/\/([\w-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)\//.test(aparelho.url)) {
      throw new Error('este aparelho usa um serviço de notificação desconhecido');
    }
    if (!horarios.every((h) => /^([01]\d|2[0-3]):[0-5]\d$/.test(h))) throw new Error('horário inválido');
    lista = [aparelho].concat(lista).slice(0, AVISOS.aparelhos);
    salvar('AVISOS_HORARIOS', horarios);
  }
  salvar('AVISOS_APARELHOS', lista);
  marcarProximos();
  if (params.avisos !== 'ligar') return { aparelhos: lista.length };
  const envio = enviarAviso(aparelho, { teste: true });
  return envio.ok ? { aparelhos: lista.length, teste: true } : { aparelhos: lista.length, teste: false, erro: envio.erro };
}

/** O Google chama esta função uma vez por dia, para repor algum horário que tenha se perdido. */
function agendarAvisos() {
  comTrava(marcarProximos);
}

/** Deixa marcada a próxima vez de cada horário (hoje ou amanhã) e apaga as sobras. */
function marcarProximos() {
  const agora = Date.now();
  const marcados = lerSalvo('AVISOS_AGENDA', {});
  const horarios = lerSalvo('AVISOS_APARELHOS', []).length ? lerSalvo('AVISOS_HORARIOS', []) : [];
  const sobras = {};
  const diarios = [];
  ScriptApp.getProjectTriggers().forEach((t) => {
    if (t.getHandlerFunction() === 'tocarAviso') sobras[t.getUniqueId()] = t;
    if (t.getHandlerFunction() === 'agendarAvisos') diarios.push(t);
  });

  const agenda = {};
  horarios.forEach((hora) => {
    const m = marcados[hora];
    if (m && sobras[m.id] && m.quando > agora - 15 * 6e4) { // já está marcado, ou só um pouco atrasado
      agenda[hora] = m;
      delete sobras[m.id];
      return;
    }
    const quando = proximaVez(hora, agora);
    const acordar = new Date(Math.max(quando - AVISOS.antes * 6e4, agora + 5000));
    const t = ScriptApp.newTrigger('tocarAviso').timeBased().at(acordar).create();
    agenda[hora] = { id: t.getUniqueId(), quando: quando };
  });
  salvar('AVISOS_AGENDA', agenda);

  Object.keys(sobras).forEach((id) => ScriptApp.deleteTrigger(sobras[id]));
  if (horarios.length && !diarios.length) {
    ScriptApp.newTrigger('agendarAvisos').timeBased().everyDays(1).atHour(12).create();
  }
  if (!horarios.length) diarios.forEach((t) => ScriptApp.deleteTrigger(t));
}

function proximaVez(hora, agora) {
  const noDia = (t) => {
    const d = new Date(t);
    return new Date(Utilities.formatDate(d, AVISOS.fuso, 'yyyy-MM-dd') + 'T' + hora + ':00' +
      Utilities.formatDate(d, AVISOS.fuso, 'XXX')).getTime();
  };
  return noDia(agora) > agora ? noDia(agora) : noDia(agora + 864e5);
}

/** O Google chama esta função um pouco antes de cada horário. */
function tocarAviso(e) {
  const agenda = lerSalvo('AVISOS_AGENDA', {});
  const horas = Object.keys(agenda);
  const distancia = (h) => Math.abs(agenda[h].quando - Date.now());
  // Acha o horário pelo acionador que chamou; na falta dele, vale o mais próximo de agora.
  const hora = horas.filter((h) => e && String(agenda[h].id) === String(e.triggerUid))[0] ||
    horas.filter((h) => distancia(h) < 15 * 6e4).sort((a, b) => distancia(a) - distancia(b))[0];
  if (!hora) return; // sobra de um horário que já mudou
  const quando = agenda[hora].quando;
  const falta = Math.min(quando - Date.now(), 280000);
  if (falta > 0) Utilities.sleep(falta + 200);
  try {
    if (Date.now() - quando < AVISOS.validade * 1000) avisarTodos({ hora: hora });
  } finally {
    comTrava(() => {
      const atual = lerSalvo('AVISOS_AGENDA', {});
      delete atual[hora];
      salvar('AVISOS_AGENDA', atual);
      marcarProximos();
    });
  }
}

function avisarTodos(dados) {
  const sumiram = lerSalvo('AVISOS_APARELHOS', []).filter((aparelho) => {
    const r = enviarAviso(aparelho, dados);
    console.log('Aviso das ' + dados.hora + ': ' + (r.ok ? 'enviado' : r.erro));
    return r.sumiu;
  }).map((a) => a.url);
  if (!sumiram.length) return;
  comTrava(() => salvar('AVISOS_APARELHOS',
    lerSalvo('AVISOS_APARELHOS', []).filter((a) => sumiram.indexOf(a.url) < 0)));
}

/**
 * Manda o aviso cifrado: só o seu celular consegue ler. Se o serviço recusar, tenta sem
 * conteúdo; nesse caso o app escolhe o texto pela hora.
 */
function enviarAviso(aparelho, dados) {
  const chaves = chavesDosAvisos();
  const origem = aparelho.url.match(/^https:\/\/[^/]+/)[0];
  let erro = '';
  for (let tentativa = 0; tentativa < 3; tentativa++) {
    try {
      const pedido = {
        method: 'post',
        muteHttpExceptions: true,
        headers: {
          TTL: String(AVISOS.validade),
          Urgency: 'high',
          Authorization: 'vapid t=' + cracha(origem, chaves) + ', k=' + chaves.publica,
        },
      };
      if (tentativa !== 1) {
        pedido.contentType = 'application/octet-stream';
        pedido.headers['Content-Encoding'] = 'aes128gcm';
        pedido.payload = comSinal(cifrar(JSON.stringify(dados), aparelho));
      }
      const r = UrlFetchApp.fetch(aparelho.url, pedido);
      const codigo = r.getResponseCode();
      if (codigo >= 200 && codigo < 300) return { ok: true };
      if (codigo === 404 || codigo === 410) return { ok: false, sumiu: true, erro: 'o aparelho cancelou os avisos' };
      erro = 'o serviço de notificação respondeu ' + codigo + ' ' + String(r.getContentText()).slice(0, 120);
    } catch (err) {
      erro = explicarErroAvisos(err);
    }
    if (tentativa === 1) Utilities.sleep(2000);
  }
  return { ok: false, erro: erro };
}

function resumoDosAvisos() {
  try {
    ScriptApp.getProjectTriggers(); // só para saber se já foi autorizado
  } catch (err) {
    return explicarErroAvisos(err);
  }
  const n = lerSalvo('AVISOS_APARELHOS', []).length;
  if (!n) return 'desligados. Ligue a chave “Avisos” no app.';
  return lerSalvo('AVISOS_HORARIOS', []).join(' e ') + ', em ' + n + (n === 1 ? ' aparelho' : ' aparelhos');
}

function explicarErroAvisos(err) {
  const msg = String((err && err.message) || err);
  if (/scriptapp|external_request|permiss|authoriz|autoriza/i.test(msg)) {
    return 'Falta autorizar os avisos no servidor. Cole também o appsscript.json novo, rode a função “testar” ' +
      'e publique uma nova versão (veja “Atualizar o servidor” no guia).';
  }
  return msg;
}

function lerSalvo(nome, padrao) {
  const texto = PropertiesService.getScriptProperties().getProperty(nome);
  return texto ? JSON.parse(texto) : padrao;
}

function salvar(nome, valor) {
  PropertiesService.getScriptProperties().setProperty(nome, JSON.stringify(valor));
}

/** Um pedido por vez mexe no cadastro e na agenda. */
let travado = false;
function comTrava(fazer) {
  if (travado) return fazer();
  const trava = LockService.getScriptLock();
  trava.waitLock(20000);
  travado = true;
  try {
    return fazer();
  } finally {
    travado = false;
    trava.releaseLock();
  }
}

// ---------------------------------------------------------------------------
// Assinatura e cifra dos avisos, nos padrões da Web (RFC 8292 e RFC 8291). O Apps Script
// não tem isso pronto. Não precisa mexer em nada daqui.
// ---------------------------------------------------------------------------
const ZERO = BigInt(0);
const UM = BigInt(1);
const DOIS = BigInt(2);
const TRES = BigInt(3);
const CURVA = { // P-256
  p: BigInt('0xffffffff00000001000000000000000000000000ffffffffffffffffffffffff'),
  n: BigInt('0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551'),
  g: [
    BigInt('0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296'),
    BigInt('0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5'),
  ],
};

/** O par de chaves nasce aqui, no primeiro uso, e fica só na sua conta Google. */
function chavesDosAvisos() {
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('AVISOS_CHAVE_PUBLICA')) {
    comTrava(() => {
      if (props.getProperty('AVISOS_CHAVE_PUBLICA')) return;
      const d = sorteio();
      props.setProperties({ AVISOS_CHAVE_PRIVADA: d.toString(16), AVISOS_CHAVE_PUBLICA: base64url(pontoEmBytes(vezes(d, CURVA.g))) });
    });
  }
  return { privada: BigInt('0x' + props.getProperty('AVISOS_CHAVE_PRIVADA')), publica: props.getProperty('AVISOS_CHAVE_PUBLICA') };
}

/** Crachá que prova ao serviço de notificação quem está mandando. Reaproveitado por 5 horas. */
function cracha(origem, chaves) {
  const cache = CacheService.getScriptCache();
  const nome = 'cracha ' + origem + ' ' + chaves.publica.slice(0, 20);
  const salvo = cache.get(nome);
  if (salvo) return salvo;
  const parte = (o) => base64url(textoEmBytes(JSON.stringify(o)));
  const texto = parte({ typ: 'JWT', alg: 'ES256' }) + '.' +
    parte({ aud: origem, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: AVISOS.contato });
  const token = texto + '.' + base64url(assinar(textoEmBytes(texto), chaves.privada));
  cache.put(nome, token, 5 * 3600);
  return token;
}

function assinar(bytes, privada) {
  const z = emNumero(sha256(bytes));
  const k = sorteio();
  const r = resto(vezes(k, CURVA.g)[0], CURVA.n);
  const s = resto(inverso(k, CURVA.n) * (z + r * privada), CURVA.n);
  return emBytes(r, 32).concat(emBytes(s, 32));
}

/** Corpo "aes128gcm": só quem tem a chave do aparelho abre. */
function cifrar(texto, aparelho) {
  const chaveDele = semSinal(paraBytes(aparelho.chave));
  const efemera = sorteio();
  const minha = pontoEmBytes(vezes(efemera, CURVA.g));
  const ponto = [emNumero(chaveDele.slice(1, 33)), emNumero(chaveDele.slice(33, 65))];
  const segredo = emBytes(vezes(efemera, ponto)[0], 32);
  const sal = aleatorio().slice(0, 16);
  return montarCifrado(textoEmBytes(texto), semSinal(paraBytes(aparelho.segredo)), segredo, chaveDele, minha, sal);
}

function montarCifrado(texto, auth, segredo, chaveDele, minha, sal) {
  const info = textoEmBytes('WebPush: info').concat([0], chaveDele, minha, [1]);
  const base = hmac(sal, hmac(hmac(auth, segredo), info));
  const chave = hmac(base, textoEmBytes('Content-Encoding: aes128gcm').concat([0, 1])).slice(0, 16);
  const nonce = hmac(base, textoEmBytes('Content-Encoding: nonce').concat([0, 1])).slice(0, 12);
  return sal.concat([0, 0, 16, 0, minha.length], minha, aesGcm(texto.concat([2]), chave, nonce));
}

function aesGcm(texto, chave, nonce) {
  const rodadas = aesExpandir(chave);
  const h = emNumero(aesBloco(Array(16).fill(0), rodadas));
  const contador = (n) => aesBloco(nonce.concat(emBytes(BigInt(n), 4)), rodadas);
  const cifrado = [];
  let selo = ZERO;
  for (let i = 0; i < texto.length; i += 16) {
    const fluxo = contador(2 + i / 16);
    const bloco = texto.slice(i, i + 16).map((b, j) => b ^ fluxo[j]);
    bloco.forEach((b) => cifrado.push(b));
    selo = gcmVezes(selo ^ emNumero(bloco.concat(Array(16 - bloco.length).fill(0))), h);
  }
  selo = gcmVezes(selo ^ BigInt(texto.length * 8), h) ^ emNumero(contador(1));
  return cifrado.concat(emBytes(selo, 16));
}

function gcmVezes(x, y) {
  const polinomio = BigInt('0xe1000000000000000000000000000000');
  let z = ZERO;
  for (let i = 127; i >= 0; i--) {
    if ((x >> BigInt(i)) & UM) z ^= y;
    y = y & UM ? (y >> UM) ^ polinomio : y >> UM;
  }
  return z;
}

const dobro = (b) => ((b << 1) ^ (b & 128 ? 27 : 0)) & 255; // multiplica por 2 no corpo do AES

let caixaS = null;
function aesCaixa() {
  if (caixaS) return caixaS;
  caixaS = [99];
  let p = 1;
  let q = 1;
  do {
    p ^= dobro(p);
    q ^= q << 1;
    q ^= q << 2;
    q = (q ^ (q << 4)) & 255;
    if (q & 128) q ^= 9;
    const v = q | (q << 8);
    caixaS[p] = ((v ^ (v >> 7) ^ (v >> 6) ^ (v >> 5) ^ (v >> 4)) & 255) ^ 99;
  } while (p !== 1);
  return caixaS;
}

function aesExpandir(chave) {
  const s = aesCaixa();
  const w = chave.slice();
  let constante = 1;
  for (let i = 16; i < 176; i += 4) {
    let t = w.slice(i - 4, i);
    if (i % 16 === 0) {
      t = [s[t[1]] ^ constante, s[t[2]], s[t[3]], s[t[0]]];
      constante = dobro(constante);
    }
    for (let j = 0; j < 4; j++) w[i + j] = w[i + j - 16] ^ t[j];
  }
  return w;
}

function aesBloco(bloco, rodadas) {
  const s = aesCaixa();
  let e = bloco.map((b, i) => b ^ rodadas[i]);
  for (let r = 1; r <= 10; r++) {
    e = e.map((b, i) => s[e[(i * 5) % 16]]);
    if (r < 10) {
      e = e.map((b, i) => {
        const c = i - (i % 4);
        const a1 = e[c + ((i + 1) % 4)];
        return dobro(b) ^ dobro(a1) ^ a1 ^ e[c + ((i + 2) % 4)] ^ e[c + ((i + 3) % 4)];
      });
    }
    e = e.map((b, i) => b ^ rodadas[r * 16 + i]);
  }
  return e;
}

function resto(a, m) {
  const r = a % m;
  return r < ZERO ? r + m : r;
}

function inverso(a, m) {
  let r0 = m;
  let r1 = resto(a, m);
  let s0 = ZERO;
  let s1 = UM;
  while (r1 > ZERO) {
    const q = r0 / r1;
    const r2 = r0 - q * r1;
    const s2 = s0 - q * s1;
    r0 = r1; r1 = r2;
    s0 = s1; s1 = s2;
  }
  return resto(s0, m);
}

function somar(a, b) {
  if (!a || !b) return a || b;
  const p = CURVA.p;
  if (a[0] === b[0] && a[1] !== b[1]) return null;
  const l = a[0] === b[0]
    ? resto(TRES * (a[0] * a[0] - UM) * inverso(DOIS * a[1], p), p)
    : resto((b[1] - a[1]) * inverso(b[0] - a[0], p), p);
  const x = resto(l * l - a[0] - b[0], p);
  return [x, resto(l * (a[0] - x) - a[1], p)];
}

function vezes(k, ponto) {
  let r = null;
  for (let q = ponto; k > ZERO; k >>= UM) {
    if (k & UM) r = somar(r, q);
    q = somar(q, q);
  }
  return r;
}

/** Número secreto entre 1 e n-1. */
function sorteio() {
  return resto(emNumero(aleatorio()), CURVA.n - UM) + UM;
}

/** 32 bytes imprevisíveis: cada UUID do Google traz 122 bits sorteados. */
function aleatorio() {
  return sha256(textoEmBytes([1, 2, 3, 4].map(() => Utilities.getUuid()).join('')));
}

// O Apps Script usa bytes de -128 a 127; as contas aqui usam de 0 a 255.
function semSinal(bytes) { return bytes.map((b) => b & 255); }
function comSinal(bytes) { return bytes.map((b) => (b > 127 ? b - 256 : b)); }
function textoEmBytes(t) { return semSinal(Utilities.newBlob(t).getBytes()); }
function base64url(bytes) { return Utilities.base64EncodeWebSafe(comSinal(bytes)).replace(/=+$/, ''); }
function sha256(bytes) { return semSinal(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, comSinal(bytes))); }
function hmac(chave, bytes) { return semSinal(Utilities.computeHmacSha256Signature(comSinal(bytes), comSinal(chave))); }
function pontoEmBytes(p) { return [4].concat(emBytes(p[0], 32), emBytes(p[1], 32)); }
function emNumero(bytes) { return BigInt('0x' + bytes.map((b) => ('0' + b.toString(16)).slice(-2)).join('')); }
function emBytes(n, tamanho) {
  const hex = n.toString(16).padStart(tamanho * 2, '0');
  return hex.match(/../g).map((h) => parseInt(h, 16));
}

function nomeDoRemetente(from) {
  const m = /^\s*"?([^"<]*?)"?\s*<[^>]+>\s*$/.exec(from);
  return (m && m[1]) || from;
}

function escapar(t) {
  return String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
}

function textoParaHtml(texto) {
  const corpo = escapar(texto).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1">$1</a>');
  return '<div style="font:16px/1.55 -apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#111;' +
    'padding:20px;white-space:pre-wrap;word-wrap:break-word">' + corpo + '</div>';
}

function explicarErro(err) {
  const msg = String((err && err.message) || err);
  if (/Gmail is not defined|ReferenceError: Gmail/i.test(msg)) {
    return 'O serviço “Gmail API” não está ativado no projeto. No editor do Apps Script, ' +
      'clique em Serviços (+), escolha Gmail API e Adicionar. Depois crie uma nova implantação.';
  }
  if (/has not been used|is disabled|accessNotConfigured/i.test(msg)) {
    return 'A Gmail API está desativada neste projeto. No editor, abra Serviços (+), adicione a ' +
      'Gmail API e crie uma nova implantação.';
  }
  if (/insufficient|scope|permission/i.test(msg)) {
    return 'Falta a permissão de leitura do Gmail. Confira o arquivo appsscript.json, ' +
      'rode a função “testar” no editor para autorizar e crie uma nova implantação.';
  }
  if (/rate|quota|limit/i.test(msg)) {
    return 'O Gmail pediu uma pausa (limite de uso). Tente de novo em alguns minutos.';
  }
  return 'Erro no servidor: ' + msg;
}

function paginaDeStatus(resposta) {
  let linhas;
  if (!resposta.ok) {
    linhas = '<p class="err">' + escapar(resposta.error) + '</p>';
  } else {
    linhas = '<ul>' + Object.keys(NEWSLETTERS).map((id) => {
      const it = resposta.items[id];
      const info = it ? escapar(Utilities.formatDate(new Date(it.date), 'America/Sao_Paulo', 'dd/MM HH:mm') +
        ' — ' + it.subject) : 'aguardando a primeira edição';
      return '<li><b>' + escapar(NEWSLETTERS[id].nome) + '</b><span>' + info + '</span></li>';
    }).join('');
    const ig = resposta.items[INSTAGRAM.id];
    linhas += '<li><b>' + escapar(INSTAGRAM.nome) + '</b><span>' +
      escapar(ig ? ig.subject : resposta.notes[INSTAGRAM.id] || semDestaques()) + '</span></li>' +
      '<li><b>Avisos dos suplementos</b><span>' + escapar(resposta.avisos.erro || resumoDosAvisos()) + '</span></li></ul>';
  }
  const html = '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<style>body{font:16px/1.5 -apple-system,Segoe UI,Roboto,Arial,sans-serif;background:#000;color:#fff;' +
    'margin:0;padding:32px 22px}h1{font-size:22px;margin:0 0 6px}p{color:#aaa;margin:0 0 20px}' +
    'ul{list-style:none;padding:0;margin:0}li{background:#fff;color:#111;border-radius:14px;padding:12px 14px;' +
    'margin:0 0 12px;box-shadow:0 5px 14px #ff6a1a}li span{display:block;color:#666;font-size:14px}' +
    '.err{color:#ff6b6b}</style></head><body>' +
    '<h1>' + (resposta.ok ? '✓ Servidor funcionando' : 'Algo precisa de ajuste') + '</h1>' +
    '<p>' + (resposta.ok ? 'Copie o endereço desta página (termina em /exec) e cole no app.' : '') + '</p>' +
    linhas + '</body></html>';
  return HtmlService.createHtmlOutput(html)
    .setTitle('Rotina — servidor')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
