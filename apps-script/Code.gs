/**
 * Newsletters — seu servidor pessoal no Google Apps Script.
 *
 * Procura no SEU Gmail a edição mais recente de cada newsletter e entrega
 * para o app. Usa só permissão de LEITURA (gmail.readonly): não envia, não
 * apaga e não altera nenhum e-mail. As buscas ficam fixas aqui no código.
 *
 * Guia de instalação: https://github.com/enzoprogette-lang/newsletter#readme
 */

// Como encontrar cada newsletter (mesma sintaxe da busca do Gmail).
// As buscas de cada uma são tentadas em ordem; vale a primeira que achar algo.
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
  futebol: {
    nome: 'Flashscore',
    buscas: ['from:newsletter@mkt.flashscore.com', 'from:flashscore'],
  },
};

// E-mails de confirmação e boas-vindas não são edições: ficam de fora.
const IGNORAR = '-subject:(confirm OR confirme OR confirmar OR confirmation OR subscribed OR ' +
  'subscribing OR subscription OR verify OR verification OR welcome OR "bem-vindo" OR "bem-vinda")';

/** Chamado pelo app (e quando você abre o endereço /exec no navegador). */
function doGet(e) {
  const params = (e && e.parameter) || {};
  const doApp = params.have !== undefined;
  let resposta;
  try {
    resposta = { ok: true, at: new Date().toISOString(), items: buscarTudo(lerHave(params.have)) };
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
    const msgId = acharUltima(NEWSLETTERS[id].buscas);
    if (!msgId) items[id] = null;
    else if (have[id] === msgId) items[id] = { id: msgId }; // o app já tem esta edição
    else items[id] = montar(Gmail.Users.Messages.get('me', msgId, { format: 'full' }));
  });
  return items;
}

function acharUltima(buscas) {
  for (let i = 0; i < buscas.length; i++) {
    const r = Gmail.Users.Messages.list('me', { q: buscas[i] + ' ' + IGNORAR, maxResults: 1 });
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
    }).join('') + '</ul>';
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
