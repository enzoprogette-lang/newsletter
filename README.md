# Newsletters

Um app simples para ler, num toque, as 4 newsletters que chegam no seu Gmail:

| | Newsletter |
|---|---|
| 💰 Saco de dinheiro | **Money Stuff** (Matt Levine, Bloomberg) |
| 🧠 Cérebro | **Nature Briefing** |
| 📣 Megafone | **Marketing Examples** (Harry Dry) |
| 🥅 Trave de gol | **Flashscore** (Football Weekender) |

Você abre o app de manhã, toca num quadrado e a edição mais recente abre na hora. Tudo se atualiza
sozinho: cada vez que você abre o app (ou volta para ele), ele busca as edições novas no seu Gmail.

- **Brilho vermelho forte** embaixo do quadrado = edição nova que você ainda não leu.
- Depois de ler, o brilho fica discreto até chegar a próxima edição.
- Para voltar: seta no topo ou arraste da borda esquerda para a direita.
- O texto pequeno no rodapé ("Atualizado às…") mostra o status. Toque nele para ver detalhes ou "Atualizar agora".

## Como funciona

1. **O app** (esta pasta) fica hospedado de graça no GitHub Pages e você instala no celular como um app,
   com o seu ícone "N".
2. **Um servidor seu no Google** (Google Apps Script, grátis) procura no seu Gmail a edição mais recente
   de cada newsletter. Ele tem **permissão só de leitura**: não envia, não apaga e não altera nada.
3. O app guarda as edições no próprio celular, então abre na hora (e funciona até sem internet).

A instalação é feita **uma vez só** e leva uns 10 minutos.

---

## Passo 1 — Publicar o app (1 minuto)

1. Aqui no GitHub, abra **Settings** → **Pages**.
2. Em *Build and deployment* → *Source*, escolha **Deploy from a branch**.
3. Em *Branch*, escolha a branch onde estão estes arquivos e a pasta **/ (root)**. Clique em **Save**.
4. Em cerca de 1 minuto o app estará em: **https://enzoprogette-lang.github.io/newsletter/**

## Passo 2 — Criar o seu servidor no Google (5 minutos, no computador)

1. Acesse **https://script.google.com** (com a conta do Gmail que recebe as newsletters) e clique em
   **Novo projeto**. Clique em "Projeto sem título" e dê o nome **Newsletters**.
2. Abra o arquivo [`apps-script/Code.gs`](apps-script/Code.gs) aqui no GitHub, clique no botão
   **Copy raw file** (ícone de copiar) e cole no lugar de todo o conteúdo do `Código.gs` do editor.
3. No menu da esquerda, clique na engrenagem **Configurações do projeto** e marque
   **"Mostrar o arquivo de manifesto 'appsscript.json' no editor"**.
4. Volte ao **Editor** (ícone `< >`), abra o `appsscript.json` e substitua tudo pelo conteúdo de
   [`apps-script/appsscript.json`](apps-script/appsscript.json). Salve (**Ctrl/Cmd + S**).
5. Clique em **Implantar** → **Nova implantação** → engrenagem ao lado de "Selecionar tipo" → **App da Web**.
   - *Executar como*: **Eu**
   - *Quem pode acessar*: **Qualquer pessoa**
   - Clique em **Implantar**.
6. Clique em **Autorizar acesso**, escolha sua conta e, na tela "O Google não verificou este app",
   clique em **Avançado** → **Acessar Newsletters (não seguro)** → **Permitir**.
   É o seu próprio script, por isso o aviso. A única permissão pedida é **ver suas mensagens de e-mail**.
7. Copie o **URL do app da Web** (termina em `/exec`). Para conferir, abra esse endereço no navegador:
   deve aparecer **"✓ Servidor funcionando"** com a lista das newsletters.

## Passo 3 — Instalar no celular

**iPhone**

1. No **Safari**, abra **https://enzoprogette-lang.github.io/newsletter/**
2. Toque em **Compartilhar** (quadrado com seta) → **Adicionar à Tela de Início** → **Adicionar**.
3. Abra o app pelo ícone "N" novo, cole o endereço `/exec` e toque em **Conectar**.

> Para levar o endereço do computador para o celular: mande para você mesmo (WhatsApp, e-mail, Notas)
> ou, com Mac e iPhone, copie num e cole no outro.
> Conecte **pelo ícone da Tela de Início**: no iPhone, o app instalado não compartilha dados com o Safari.

**Android**: no Chrome, abra o mesmo endereço → menu **⋮** → **Instalar app** (ou "Adicionar à tela inicial").

Pronto. Daqui em diante é só abrir o app.

---

## Privacidade e segurança

- O servidor roda **na sua conta Google** e só tem permissão de **leitura** do Gmail.
- Ele só procura **estas 4 newsletters**: as buscas ficam fixas no código, ninguém consegue pedir outros e-mails.
- O endereço `/exec` funciona como uma senha: quem tiver o endereço consegue ler essas newsletters.
  Não compartilhe.
- As edições ficam salvas **só no seu celular**. Este repositório não contém nenhum e-mail seu.
- Para desligar tudo: em https://myaccount.google.com/permissions, remova o acesso do "Newsletters"
  (ou, no Apps Script, **Implantar** → **Gerenciar implantações** → arquivar).

## Ajustes

Cada newsletter é encontrada por uma busca do Gmail, definida em `NEWSLETTERS`, no topo do
[`Code.gs`](apps-script/Code.gs). E-mails de confirmação e boas-vindas são ignorados. Se mudar algo:
salve, vá em **Implantar** → **Gerenciar implantações** → lápis → *Versão*: **Nova versão** → **Implantar**.
O endereço `/exec` continua o mesmo.

## Problemas comuns

- **"Não consegui falar com o servidor"**: confira se *Quem pode acessar* está como **Qualquer pessoa**
  (e não "Qualquer pessoa com Conta do Google") e se o endereço termina em `/exec`.
- **"A Gmail API não está ativada"**: no editor do Apps Script, clique em **Serviços (+)** →
  **Gmail API** → **Adicionar**. Depois crie uma nova versão da implantação (veja "Ajustes").
- **Uma newsletter não aparece**: confira se a inscrição foi confirmada (clique no link do e-mail de
  confirmação). O quadrado mostra "Nenhuma edição ainda" até a primeira edição chegar.

## Arquivos

| Arquivo | Para quê |
|---|---|
| `index.html`, `app.css`, `app.js` | O app: tela inicial, animação e leitor |
| `sw.js`, `manifest.webmanifest` | Instalação na tela inicial e uso offline |
| `icons/` | Ícone "N" do app |
| `tiles/` | Figuras dos quatro quadrados |
| `apps-script/` | O servidor (Google Apps Script) |
