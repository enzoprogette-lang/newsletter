# Newsletters

Um app simples para ler, num toque, as newsletters que chegam no seu Gmail e as novidades do
Futebol Interativo no Instagram. Cada linha da tela é um assunto:

| Assunto | Esquerda | Direita |
|---|---|---|
| Dinheiro | 💰 **Money Stuff** (Matt Levine, Bloomberg) | 📈 **Morning Times** (Money Times) |
| Ciência e IA | 🧠 **Nature Briefing** | 🤖 **Rolou na IA** |
| Marketing | 📣 **Marketing Examples** (Harry Dry) | 📱 **Meio & Mensagem** |
| Mundo e futebol | 🌎 **Meio** | 🥅 **Futebol Interativo** ([@futebolinterativobr](https://www.instagram.com/futebolinterativobr/)) |

### Assinar as newsletters brasileiras (grátis)

O app só mostra o que chega no seu Gmail, então assine cada uma com ele (ou toque no quadrado vazio, que
tem um botão para isso):

| Newsletter | Quando chega | Onde assinar |
|---|---|---|
| **Morning Times** | seg. a sex., de manhã | https://www.moneytimes.com.br/newsletters/ |
| **Rolou na IA** | seg. a sex. às 6h45, sáb. às 10h | https://rolounaia.com.br/ |
| **Meio & Mensagem** | diária | https://www.meioemensagem.com.br/ → **Newsletter**, no topo (pede cadastro) |
| **Meio** | manhãs de dias úteis | https://www.canalmeio.com.br/ (confirme pelo link que chega no e-mail) |

## Como usar

Você abre o app de manhã, toca num quadrado e a edição mais recente abre na hora. Tudo se atualiza
sozinho: cada vez que você abre o app (ou volta para ele), ele busca as edições novas no seu Gmail.

- **Brilho vermelho forte** embaixo do quadrado = edição nova que você ainda não leu.
- Depois de ler, o brilho fica discreto até chegar a próxima edição.
- No **Futebol Interativo**, os posts vêm ao vivo do Instagram e o brilho acende uma vez por dia. Com os
  [destaques](#destaques-do-futebol-interativo-opcional) ligados, acende só quando há post importante.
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

## Atualizar o servidor

Já tinha instalado o app antes? O app se atualiza sozinho, mas o servidor no Google é seu e precisa ser
trocado à mão (2 minutos, no computador). Até lá, o app avisa "Falta atualizar o servidor".

1. Abra o projeto **Newsletters** em https://script.google.com
2. Copie o [`Code.gs`](apps-script/Code.gs) novo, cole no lugar de todo o antigo e salve (**Ctrl/Cmd + S**).
3. **Implantar** → **Gerenciar implantações** → lápis → *Versão*: **Nova versão** → **Implantar**.

O endereço `/exec` continua o mesmo e o Google não pede permissão nova.

## Destaques do Futebol Interativo (opcional)

Sem configurar nada, o quadrado do futebol já mostra os últimos posts do perfil. O perfil publica várias vezes
por dia e boa parte é divulgação de cursos. Com os destaques ligados, o servidor lê os posts dos últimos 7
dias, tira a propaganda e separa o que importa em **Neurociência e performance** e **Mercado do futebol**.

Isso usa a API oficial da Meta, que é grátis mas exige:

- uma conta **sua** no Instagram do tipo profissional (Comercial ou Criador), ligada a uma Página do Facebook;
- um app seu em https://developers.facebook.com/apps (pode ficar em modo de desenvolvimento).

Passo a passo (uns 20 minutos):

1. Crie o app na Meta e adicione a **API do Instagram com login do Facebook**. Em *Configurações* → *Básico*,
   anote o **ID do app** e a **chave secreta**.
2. Abra https://developers.facebook.com/tools/explorer, escolha o seu app e gere um token de usuário com as
   permissões `instagram_basic`, `instagram_manage_insights`, `pages_read_engagement` e `pages_show_list`.
3. No Apps Script, em **Configurações do projeto** → **Propriedades do script**, crie `IG_APP_ID`,
   `IG_APP_SECRET` e `IG_TOKEN` com esses três valores. Nunca coloque esses valores no código nem no GitHub.
4. No `appsscript.json`, acrescente a permissão de acesso externo e salve:

   ```json
   "oauthScopes": [
     "https://www.googleapis.com/auth/gmail.readonly",
     "https://www.googleapis.com/auth/script.external_request"
   ],
   ```

5. No editor, escolha a função **conectarInstagram**, clique em **Executar** e autorize. O registro deve
   mostrar "Conectado!" e dizer até quando a conexão vale.
6. Publique uma **Nova versão** da implantação (veja "Atualizar o servidor").

Para mudar os assuntos, edite `TEMAS` no topo do `Code.gs`. A separação é por palavras-chave, então às vezes
um post bom fica de fora: todos continuam logo abaixo, em "Últimos posts".

---

## Privacidade e segurança

- O servidor roda **na sua conta Google** e só tem permissão de **leitura** do Gmail.
- Ele só procura **as newsletters da tabela**: as buscas ficam fixas no código, ninguém consegue pedir outros e-mails.
- O endereço `/exec` funciona como uma senha: quem tiver o endereço consegue ler essas newsletters.
  Não compartilhe.
- O quadrado do Futebol Interativo carrega a página do Instagram dentro do app, direto da Meta, e só quando você
  o abre. O servidor só acessa a Meta se você ligar os destaques, e as chaves ficam guardadas na sua conta Google.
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
- **Chegou no Gmail, mas não no app**: a newsletter mudou de remetente. Veja o endereço no e-mail e troque a
  busca dela em `NEWSLETTERS` (veja "Ajustes").
- **"O Instagram não respondeu agora"**: o Instagram às vezes bloqueia a exibição por alguns minutos. Use o botão
  **Abrir no Instagram**.

## Arquivos

| Arquivo | Para quê |
|---|---|
| `index.html`, `app.css`, `app.js` | O app: tela inicial, animação e leitor |
| `sw.js`, `manifest.webmanifest` | Instalação na tela inicial e uso offline |
| `icons/` | Ícone "N" do app |
| `tiles/` | Figuras dos quadrados |
| `apps-script/` | O servidor (Google Apps Script) |
