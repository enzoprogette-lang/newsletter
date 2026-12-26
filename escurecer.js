'use strict';

// Deixa a edição no clima do leitor: o vidro preto aparece por trás do texto, a letra é a do app,
// clara, e os links são laranja. Textos, fotos e disposição ficam como a newsletter mandou.
self.escurecer = (() => {
  const VIDRO = { L: 0.115, C: 0, h: 0, vidro: true }; // o preto das telas (#050505)
  const LARANJA = 'rgb(255 170 112)';                  // links, como --laranja-claro
  const PLACA = '#e8e5df';                             // atrás de figuras com fundo transparente
  const BRANCO = comLch([255, 255, 255]);
  const LADOS = ['Top', 'Right', 'Bottom', 'Left'];

  // ---------------------------------------------------------------------------
  // Cores: claridade (L), intensidade (C) e matiz (h), na escala OKLCH
  // ---------------------------------------------------------------------------
  function comLch(rgb) {
    const [r, g, b] = rgb.map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    const x = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
    const y = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    return {
      rgb,
      L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      C: Math.hypot(x, y),
      h: (Math.atan2(y, x) * 180) / Math.PI,
    };
  }

  // Lê uma cor calculada pelo navegador, já misturada com o que está atrás dela.
  function ler(texto, atras) {
    const n = /^rgba?\(/.test(texto) ? texto.match(/[\d.]+/g).map(Number) : [];
    const a = n[3] === undefined ? 1 : n[3];
    if (n.length < 3 || a < 0.02) return null;
    return comLch(n.slice(0, 3).map((v, k) => v * a + atras.rgb[k] * (1 - a)));
  }

  const escrita = ({ L, C, h }) => `oklch(${L.toFixed(3)} ${C.toFixed(3)} ${h.toFixed(1)})`;
  const cinza = (L) => ({ L, C: 0.005, h: 85 });
  const iguais = (a, b) => Math.abs(a.L - b.L) < 0.004 && Math.abs(a.C - b.C) < 0.004;
  const viva = (c) => c.C * Math.min(1, c.L / 0.4) > 0.05; // azul-marinho quase preto, por exemplo, não conta

  // O "papel" da edição vira o vidro; o resto fica um tom acima, e o que é colorido continua colorido.
  function fundo(c, papel) {
    if (iguais(c, papel)) return VIDRO;
    const distancia = Math.abs(c.L - papel.L);
    if (c.C < 0.025) return cinza(Math.min(0.3, 0.17 + 0.45 * distancia));
    if (c.L > 0.75) return { L: Math.min(0.32, 0.2 + 0.45 * distancia), C: Math.min(c.C, 0.055), h: c.h };
    return { L: Math.min(c.L, 0.42), C: Math.min(c.C, 0.13), h: c.h };
  }

  // Quanto mais a letra se destacava, mais clara ela fica, sempre com contraste de 4,5 para 1.
  function tinta(c, antes, depois) {
    if (Math.abs(c.L - antes.L) < 0.03 && Math.abs(c.C - antes.C) < 0.03) return depois; // escondida de propósito
    const minimo = Math.cbrt(4.5 * (depois.L ** 3 + 0.05) - 0.05);
    if (viva(c)) return { L: Math.max(0.76, minimo), C: Math.min(c.C, 0.15), h: c.h };
    if (depois.C > 0.06) return cinza(Math.max(minimo, 0.95)); // botões e faixas coloridas
    const L = 0.62 + 0.3 * Math.min(1, Math.abs(c.L - antes.L) / 0.7);
    return cinza(Math.max(minimo, L, !depois.vidro && c.L > antes.L ? c.L : 0));
  }

  function linha(c, antes, depois) {
    const L = Math.min(0.78, depois.L + 0.12 + 0.5 * Math.abs(c.L - antes.L));
    return c.C < 0.025 ? cinza(L) : { L: Math.max(L, 0.45), C: Math.min(c.C, 0.13), h: c.h };
  }

  // ---------------------------------------------------------------------------
  // Primeiro lê a edição inteira; depois decide; só no fim escreve.
  // ---------------------------------------------------------------------------
  function lerEdicao(doc) {
    const achados = new Map([[doc.documentElement, { antes: BRANCO, letras: 0 }]]);
    for (const no of [doc.body, ...doc.body.querySelectorAll('*:not(style, script, title, br, wbr)')]) {
      const pai = achados.get(no.parentElement) || achados.get(doc.body);
      const cs = doc.defaultView.getComputedStyle(no);
      const desenho = cs.backgroundImage;
      const cor = ler(cs.backgroundColor, pai.antes) ||
        (desenho.includes('gradient(') && ler((desenho.match(/rgba?\([^)]+\)/) || [''])[0], pai.antes));
      const texto = [...no.childNodes].reduce((n, f) => n + (f.nodeType === 3 ? f.data.trim().length : 0), 0);
      achados.set(no, {
        no,
        pai,
        texto,
        letras: texto, // as dele e, na volta logo abaixo, as de tudo o que está dentro dele
        antes: cor || pai.antes,
        pintado: !!cor,
        desenho: desenho === 'none' ? '' : desenho,
        cor: ler(cs.color, cor || pai.antes) || BRANCO,
        original: cs.color,
        letra: cs.fontFamily,
        link: pai.link || (no.tagName === 'A' && no.hasAttribute('href')),
        sublinhado: cs.textDecorationLine.includes('underline'),
        bordas: LADOS.filter((l) => parseFloat(cs[`border${l}Width`]) > 0 && !/none|hidden/.test(cs[`border${l}Style`]))
          .map((l) => [l.toLowerCase(), cs[`border${l}Color`]]),
      });
    }
    achados.delete(doc.documentElement);
    const itens = [...achados.values()];
    for (let n = itens.length - 1; n > 0; n--) itens[n].pai.letras += itens[n].letras;
    return itens;
  }

  function decidir(itens) {
    // Quem guarda mais da metade do texto é a página, não uma caixa dentro dela. O "papel" é o fundo
    // da mais de dentro.
    const daPagina = (i) => i === itens[0] || i.letras > itens[0].letras / 2;
    const papel = itens.filter(daPagina).pop().antes;
    const mudancas = [];

    for (const i of itens) {
      const { no, pai, antes } = i;
      const mudar = (prop, valor) => mudancas.push([no, prop, valor]);
      const atras = pai.depois || VIDRO;
      const pagina = daPagina(i);
      const comFoto = i.desenho.includes('url(');
      if (i.texto && !/^geist|mono|courier|menlo|consolas/i.test(i.letra)) mudar('font-family', `Geist, ${i.letra}`);

      // Texto feito para ficar por cima de uma foto continua com as cores dele.
      if (pai.foto) { i.foto = true; continue; }
      if (comFoto && !pagina) {
        i.foto = true;
        mudar('color', i.original);
        if (i.letras) mudar('background-color', `rgb(${antes.rgb.map(Math.round).join(' ')})`);
        continue;
      }

      if (pagina) i.depois = VIDRO;
      else i.depois = !i.pintado || iguais(antes, pai.antes) ? atras : fundo(antes, papel);
      if (i.pintado) mudar('background-color', i.depois.vidro && atras.vidro ? 'transparent' : escrita(i.depois));
      if (i.desenho) {
        mudar('background-image', pagina ? 'none' : i.desenho.replace(/rgba?\([^)]+\)/g, (c) => {
          const lida = ler(c, antes);
          return lida ? escrita(fundo(lida, papel)) : c;
        }));
      }

      if (i.texto || /^(A|U|S|INS|DEL|LI|HR|IMG|INPUT|BUTTON)$/.test(no.tagName)) {
        const emBotao = !i.depois.vidro && (antes.C > 0.05 || Math.abs(antes.L - papel.L) > 0.4);
        const deLink = i.link && !emBotao && viva(i.cor);
        mudar('color', deLink ? LARANJA : escrita(tinta(i.cor, antes, i.depois)));
        if (i.link && !emBotao && i.sublinhado) mudar('text-decoration-color', LARANJA);
      }

      for (const [lado, texto] of i.bordas) {
        const c = ler(texto, antes);
        if (!c) continue;
        mudar(`border-${lado}-color`, iguais(c, antes) ? 'transparent'
          : escrita(iguais(c, pai.antes) ? atras : linha(c, antes, i.depois)));
      }
    }
    return mudancas;
  }

  // Logotipo escuro de fundo transparente sumiria no preto: ganha uma placa clara. Em fotos, que
  // são inteiras, ela nem aparece; espaçadores e marcadores de abertura ficam de fora.
  function porPlacas(itens) {
    for (const { no, antes, foto } of itens) {
      if (no.tagName !== 'IMG' || foto || antes.L < 0.6 || no.hasAttribute('data-nl-keep')) continue;
      if (/\.jpe?g(\?|$)/i.test(no.src)) continue;
      const por = () => {
        if (no.naturalWidth <= 3 || no.naturalHeight <= 3) return;
        no.style.setProperty('background', `${PLACA} content-box`, 'important');
        if (Math.max(no.width, no.height) <= 64) no.style.setProperty('border-radius', '24%', 'important');
      };
      if (no.complete) por(); else no.addEventListener('load', por, { once: true });
    }
  }

  return function escurecer(doc) {
    if (!CSS.supports('color', 'oklch(0.5 0.1 100)')) return;
    const itens = lerEdicao(doc);
    const mudancas = decidir(itens);
    doc.documentElement.style.setProperty('background', 'transparent', 'important');
    for (const [no, prop, valor] of mudancas) no.style.setProperty(prop, valor, 'important');
    porPlacas(itens);
  };
})();
