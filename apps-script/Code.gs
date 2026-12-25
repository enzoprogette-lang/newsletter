/**
 * Newsletters — seu servidor pessoal no Google Apps Script.
 *
 * Procura no SEU Gmail a edição mais recente de cada newsletter e entrega
 * para o app. Usa só permissão de LEITURA (gmail.readonly): não envia, não
 * apaga e não altera nenhum e-mail. As buscas ficam fixas aqui no código.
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

/** Chamado pelo app (e quando você abre o endereço /exec no navegador). */
function doGet(e) {
  const params = (e && e.parameter) || {};
  const doApp = params.have !== undefined;
  let resposta;
  try {
    const have = lerHave(params.have);
    resposta = { ok: true, at: new Date().toISOString(), items: buscarTudo(have), notes: {} };
    juntarInstagram(resposta, have);
  } catch (err) {
    resposta = { ok: false, error: explicarErro(err) };
  }
  if (!doApp) return paginaDeStatus(resposta);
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
    return '<h2 style="margin:26px 0 4px;font-size:13px;letter-spacing:.04em;text-transform:uppercase;color:#9b0003">' +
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
      escapar(ig ? ig.subject : resposta.notes[INSTAGRAM.id] || semDestaques()) + '</span></li></ul>';
  }
  const html = '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<style>body{font:16px/1.5 -apple-system,Segoe UI,Roboto,Arial,sans-serif;background:#000;color:#fff;' +
    'margin:0;padding:32px 22px}h1{font-size:22px;margin:0 0 6px}p{color:#aaa;margin:0 0 20px}' +
    'ul{list-style:none;padding:0;margin:0}li{background:#fff;color:#111;border-radius:14px;padding:12px 14px;' +
    'margin:0 0 12px;box-shadow:0 5px 0 #9b0003}li span{display:block;color:#666;font-size:14px}' +
    '.err{color:#ff6b6b}</style></head><body>' +
    '<h1>' + (resposta.ok ? '✓ Servidor funcionando' : 'Algo precisa de ajuste') + '</h1>' +
    '<p>' + (resposta.ok ? 'Copie o endereço desta página (termina em /exec) e cole no app.' : '') + '</p>' +
    linhas + '</body></html>';
  return HtmlService.createHtmlOutput(html)
    .setTitle('Newsletters — servidor')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
