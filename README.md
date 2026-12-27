# rotina2000s

O app da sua rotina, com as newsletters e as suas ideias por dentro. Ele mostra o que é agora, o que vem a
seguir e o que cabe no tempo livre, e avisa os horários que você escolher, mesmo fechado.

São quatro abas, com um **+** no meio:

| Aba | O que tem |
|---|---|
| **Hoje** | O letreiro, o mostrador com a hora de agora e a lista do dia. Só a parte atual do dia fica aberta |
| **Livre** | O que fazer quando der tempo, com a prioridade 01 no topo e um filtro: 15 min, 1 h ou a tarde toda |
| **Ideias** | Um bloco de notas com duas divisões: curto prazo e longo prazo |
| **Leitura** | As newsletters que você escolheu ver. Cada LED aceso é uma edição nova |

## Hoje

- **O ponteiro anda sozinho**, pela hora do celular. No arco, os trechos laranja são os momentos do dia e o resto
  é tempo livre. Arraste o ponteiro para passear pelo dia: ele volta para agora em alguns segundos.
- Embaixo dele ficam o que é **agora**, com as teclas para usar, e o que vem **a seguir**. Num tempo livre, aparece
  algo de **Livre** que cabe nele.
- **Marcar como feito** é tocar no ícone ao lado do momento. Ninguém cobra o que ficou para trás: às 4h da manhã
  começa um dia novo.
- **Tipo do dia**: normal, corrido, descanso ou viagem. Cada momento sabe em quais deles aparece. Corrido e descanso
  valem só para hoje; viagem fica até você mudar.
- **Dia leve**: mostra só o essencial, até três coisas.

## Criar e mudar

O **+** faz uma pergunta só: **quando?**

| Resposta | Onde fica |
|---|---|
| **Tem hora** | No dia: todo dia, só hoje ou só amanhã |
| **Depende de algo** | No dia, antes ou depois de outro momento. "Depois da janta" chega quando a janta é marcada como feita |
| **Quando der** | Em **Livre** |
| **Um dia** | Em **Ideias** |

É sempre o mesmo item, que muda de lugar: uma ideia pode virar algo livre, ganhar um horário e ir para os feitos.
Para mudar ou excluir, toque nele e em **Mudar**. Em **Mais opções** ficam o que ele abre (as newsletters, uma lista
ou um cronômetro), em que dias aparece, se fica no dia leve e o ícone.

**Avisar nesse horário**, dentro de cada momento, faz a notificação tocar. A chave **Avisos**, no fim da aba
**Hoje**, precisa estar ligada.

A frase do letreiro fica em [`minha-rotina.js`](minha-rotina.js): edite aqui no GitHub e depois abra o app, feche e
abra de novo. Os momentos e o que vem em Livre também estão nesse arquivo, mas ele só vale para eles até a primeira
mudança feita pelo app.

## Ideias

Toque no **+** para anotar. A primeira linha vira o título, e tudo é salvo enquanto você escreve. Com a ideia aberta,
o seletor do topo muda ela de prazo, a lixeira exclui (são dois toques) e **Colocar em prática** leva ela para Livre
ou para o dia.

Quando uma ideia fica uma semana parada, aparece a **Revisão da semana**: para cada uma, agendar, adiar ou apagar.

> As ideias e as mudanças na rotina ficam **só neste celular**. Se você remover o app, elas somem.

## Newsletters

As que chegam no seu Gmail e as novidades do Futebol Interativo no Instagram. Cada linha é um assunto:

| Assunto | Esquerda | Direita |
|---|---|---|
| Dinheiro | 💰 **Money Stuff** (Matt Levine, Bloomberg) | 📈 **Morning Times** (Money Times) |
| Ciência e IA | 🧠 **Nature Briefing** | 🤖 **Rolou na IA** |
| Marketing | 📣 **Marketing Examples** (Harry Dry) | 📱 **Meio & Mensagem** |
| Mundo e futebol | 🌎 **Meio** | 🥅 **Futebol Interativo** ([@futebolinterativobr](https://www.instagram.com/futebolinterativobr/)) |

### Assinar as newsletters brasileiras (grátis)

O app só mostra o que chega no seu Gmail, então assine cada uma com ele (ou toque na newsletter vazia, que
tem um botão para isso):

| Newsletter | Quando chega | Onde assinar |
|---|---|---|
| **Morning Times** | seg. a sex., de manhã | https://www.moneytimes.com.br/newsletters/ |
| **Rolou na IA** | seg. a sex. às 6h45, sáb. às 10h | https://rolounaia.com.br/ |
| **Meio & Mensagem** | diária | https://www.meioemensagem.com.br/ → **Newsletter**, no topo (pede cadastro) |
| **Meio** | manhãs de dias úteis | https://www.canalmeio.com.br/ (confirme pelo link que chega no e-mail) |

## Como usar

Na aba **Leitura**, toque numa delas e a edição mais recente abre na hora. Tudo se atualiza
sozinho: cada vez que você abre o app (ou volta para ele), ele busca as edições novas no seu Gmail.

- **Luz laranja acesa** = edição nova que você ainda não leu.
- Depois de ler, ela fica apagada até chegar a próxima edição.
- As cores de cada e-mail são adaptadas ao fundo preto do app. Fotos e textos continuam os mesmos.
- No **Futebol Interativo**, os posts vêm ao vivo do Instagram e a luz acende uma vez por dia. Com os
  [destaques](#destaques-do-futebol-interativo-opcional) ligados, acende só quando há post importante.
- O botão no canto de cima escolhe quais newsletters aparecem.
- Para voltar: seta no topo ou arraste da borda esquerda para a direita.
- O texto pequeno no rodapé ("Atualizado às…") mostra o status. Toque nele para ver detalhes ou "Atualizar agora".

## Como funciona

1. **O app** (esta pasta) fica hospedado de graça no GitHub Pages e você instala no celular como um app.
2. **Um servidor seu no Google** (Google Apps Script, grátis) procura no seu Gmail a edição mais recente
   de cada newsletter. No Gmail, ele tem **permissão só de leitura**: não envia, não apaga e não altera nada.
3. **Na hora de cada aviso**, esse mesmo servidor acorda sozinho e manda a notificação para o celular.
4. O app guarda as edições no próprio celular, então abre na hora (e funciona até sem internet).

A instalação é feita **uma vez só** e leva uns 10 minutos.

---

## Passo 1 — Publicar o app (1 minuto)

1. Aqui no GitHub, abra **Settings** → **Pages**.
2. Em *Build and deployment* → *Source*, escolha **Deploy from a branch**.
3. Em *Branch*, escolha a branch onde estão estes arquivos e a pasta **/ (root)**. Clique em **Save**.
4. Em cerca de 1 minuto o app estará em: **https://enzoprogette-lang.github.io/newsletter/**

## Passo 2 — Criar o seu servidor no Google (5 minutos, no computador)

1. Acesse **https://script.google.com** (com a conta do Gmail que recebe as newsletters) e clique em
   **Novo projeto**. Clique em "Projeto sem título" e dê o nome **Rotina**.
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
   clique em **Avançado** → **Acessar Rotina (não seguro)** → **Permitir**.
   É o seu próprio script, por isso o aviso. São três permissões: **ver suas mensagens de e-mail** (para as
   newsletters), **conectar a um serviço externo** e **rodar quando você não está presente** (para os avisos).
7. Copie o **URL do app da Web** (termina em `/exec`). Para conferir, abra esse endereço no navegador:
   deve aparecer **"✓ Servidor funcionando"** com a lista das newsletters.

## Passo 3 — Instalar no celular

**iPhone**

1. No **Safari**, abra **https://enzoprogette-lang.github.io/newsletter/**
2. Toque em **Compartilhar** (quadrado com seta) → **Adicionar à Tela de Início** → **Adicionar**.
3. Abra o app pelo ícone novo, toque na aba **Leitura**, cole o endereço `/exec` e toque em **Conectar**.
4. Na aba **Hoje**, ligue a chave **Avisos** (no fim) e toque em **Permitir**. Um aviso de teste chega na hora.

> Para levar o endereço do computador para o celular: mande para você mesmo (WhatsApp, e-mail, Notas)
> ou, com Mac e iPhone, copie num e cole no outro.
> Conecte **pelo ícone da Tela de Início**: no iPhone, o app instalado não compartilha dados com o Safari.

**Android**: no Chrome, abra o mesmo endereço → menu **⋮** → **Instalar app** (ou "Adicionar à tela inicial").
Depois siga os itens 3 e 4 acima.

Pronto. Daqui em diante é só abrir o app. No iPhone, os avisos precisam do iOS 16.4 ou mais novo.

---

## Atualizar o servidor

Já usava o app de newsletters? O app se atualiza sozinho (abra, feche e abra de novo), mas o servidor no Google
é seu e precisa ser trocado à mão (5 minutos, no computador). Até lá, as newsletters continuam funcionando e só
os avisos ficam de fora.

1. Abra o seu projeto em https://script.google.com (antes ele se chamava **Newsletters**).
2. Copie o [`Code.gs`](apps-script/Code.gs) novo e cole no lugar de todo o antigo.
3. Faça o mesmo com o [`appsscript.json`](apps-script/appsscript.json). Se ele não aparece na lista de arquivos,
   marque **"Mostrar o arquivo de manifesto"** na engrenagem **Configurações do projeto**.
4. Salve (**Ctrl/Cmd + S**), escolha a função **testar** no topo do editor e clique em **Executar**. O Google pede
   as duas permissões dos avisos: autorize como na primeira vez (**Avançado** → **Acessar…** → **Permitir**).
5. **Implantar** → **Gerenciar implantações** → lápis → *Versão*: **Nova versão** → **Implantar**.
6. No celular, abra o app e ligue a chave **Avisos**. Um aviso de teste chega na hora.

O endereço `/exec` continua o mesmo. Faça o item 4 antes do 5: sem autorizar, a versão nova não responde.

> **Nome e ícone novos**: o celular só troca o nome e o ícone na Tela de Início se você remover o app e adicionar de novo.
> Isso apaga o que estava salvo nele (as ideias e as mudanças na rotina também), e você vai precisar do endereço
> `/exec` para conectar outra vez.

## Destaques do Futebol Interativo (opcional)

Sem configurar nada, o Futebol Interativo já mostra os últimos posts do perfil. O perfil publica várias vezes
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
4. No editor, escolha a função **conectarInstagram**, clique em **Executar** e autorize. O registro deve
   mostrar "Conectado!" e dizer até quando a conexão vale.
5. Publique uma **Nova versão** da implantação (veja "Atualizar o servidor").

Para mudar os assuntos, edite `TEMAS` no topo do `Code.gs`. A separação é por palavras-chave, então às vezes
um post bom fica de fora: todos continuam logo abaixo, em "Últimos posts".

---

## Privacidade e segurança

- O servidor roda **na sua conta Google** e, no Gmail, só tem permissão de **leitura**.
- Ele só procura **as newsletters da tabela**: as buscas ficam fixas no código, ninguém consegue pedir outros e-mails.
- O endereço `/exec` funciona como uma senha: quem tiver o endereço consegue ler essas newsletters.
  Não compartilhe.
- O Futebol Interativo carrega a página do Instagram dentro do app, direto da Meta, e só quando você
  o abre. O servidor só acessa a Meta se você ligar os destaques, e as chaves ficam guardadas na sua conta Google.
- Os avisos passam pelo serviço de notificações da Apple (ou do Google), como os de qualquer app. Eles vão cifrados
  e levam só o horário; o texto já está no celular. As chaves são criadas e guardadas na sua conta Google.
- As edições, as ideias e as mudanças na rotina ficam salvas **só no seu celular**. Este repositório não contém
  nenhum e-mail seu, mas é público: quem abrir o site vê os textos da rotina que estão em `minha-rotina.js`.
- Para desligar tudo: em https://myaccount.google.com/permissions, remova o acesso do projeto
  (ou, no Apps Script, **Implantar** → **Gerenciar implantações** → arquivar). Só os avisos: desligue a chave no app.

## Ajustes

Cada newsletter é encontrada por uma busca do Gmail, definida em `NEWSLETTERS`, no topo do
[`Code.gs`](apps-script/Code.gs). E-mails de confirmação e boas-vindas são ignorados. Se mudar algo:
salve, vá em **Implantar** → **Gerenciar implantações** → lápis → *Versão*: **Nova versão** → **Implantar**.
O endereço `/exec` continua o mesmo.

## Problemas comuns

- **O aviso de teste não chegou**: confira em **Ajustes** → **Notificações** → **rotina2000s** se estão permitidas (em
  instalações antigas, o nome lá é **Rotina** ou **Newsletters**) e se o iPhone não está no modo Foco. No iPhone, os avisos só funcionam
  no app aberto pelo ícone da Tela de Início.
- **Um aviso atrasou ou não veio**: o servidor acorda 2 minutos antes e espera a hora certa, mas o Google às vezes
  atrasa. Sem internet no celular, o aviso ainda vale por 30 minutos. No Apps Script, **Execuções** mostra cada envio.
- **"Não consegui falar com o servidor"**: confira se *Quem pode acessar* está como **Qualquer pessoa**
  (e não "Qualquer pessoa com Conta do Google") e se o endereço termina em `/exec`.
- **"A Gmail API não está ativada"**: no editor do Apps Script, clique em **Serviços (+)** →
  **Gmail API** → **Adicionar**. Depois crie uma nova versão da implantação (veja "Ajustes").
- **Uma newsletter não aparece**: confira se a inscrição foi confirmada (clique no link do e-mail de
  confirmação). O app mostra "Nenhuma edição ainda" até a primeira edição chegar.
- **Chegou no Gmail, mas não no app**: a newsletter mudou de remetente. Veja o endereço no e-mail e troque a
  busca dela em `NEWSLETTERS` (veja "Ajustes").
- **"O Instagram não respondeu agora"**: o Instagram às vezes bloqueia a exibição por alguns minutos. Use o botão
  **Abrir no Instagram**.

## Arquivos

| Arquivo | Para quê |
|---|---|
| `minha-rotina.js` | Os textos e horários com que a rotina começa |
| `momentos.js` | O que está guardado: os itens, o dia de hoje, o que é agora e o que vem a seguir |
| `abas.js` | As quatro abas, o "+" e os recados em cima da barra |
| `rotina.js`, `mostrador.js` | A aba Hoje: letreiro, ponteiro e a lista do dia |
| `livre.js` | A aba Livre |
| `ideias.js` | A aba Ideias e a revisão da semana |
| `editor.js`, `ficha.js` | A folha do "+" e de mudar, e a folha que abre ao tocar num item |
| `avisos.js` | A chave que liga as notificações |
| `desenhos.js`, `rotina.css` | Os ícones e números de LED, e o visual das telas |
| `index.html`, `app.css`, `app.js` | A página e a aba Leitura: grade, animação e leitor |
| `escurecer.js` | Adapta as cores dos e-mails ao fundo preto |
| `sw.js`, `manifest.webmanifest` | Instalação na tela inicial, uso offline e o texto das notificações |
| `fonts/` | As letras Departure Mono e Geist, com as licenças (SIL Open Font License) |
| `icons/`, `tiles/` | Ícone do app e figuras das newsletters |
| `apps-script/` | O servidor (Google Apps Script) |
