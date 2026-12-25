// Tudo o que está escrito na tela da rotina. Para mudar um texto ou um horário, mexa só aqui.
//
//   hora    aparece no mostrador e na lista ("20:30")
//   quando  no lugar da hora, quando o momento não tem horário certo
//   nota    linha menor, embaixo do texto
//   aviso   o que chega na notificação; sem "aviso", o item só aparece na tela
//   icone   um dos desenhos de ICONES, em rotina.js
self.ROTINA = {
  letreiro: 'Não se preocupe se não seguir à risca a rotina, é só um norte.',

  diversas: {
    titulo: 'Horários e situações de rotina diversas',
    posTreino: { titulo: 'Pós-treino', icone: 'gota', texto: 'Banho' },
    livres: {
      titulo: 'Momentos livres',
      prioridade: {
        numero: '01',
        selo: 'Prioridade maior de todas',
        texto: 'Analisar',
        lista: ['Juventude Samas', 'RDB', 'Goiás'],
        nota: 'Jogos de ponta a ponta, pelo menos 3 de cada um.',
      },
      itens: [
        { icone: 'controle', texto: 'Jogar DLS' },
        { icone: 'livro', texto: 'Ler livros' },
        { icone: 'picareta', texto: 'Jogar Minecraft', nota: 'Pesquisar um objetivo e construção para fazer dentro do jogo' },
        { icone: 'chip', texto: 'Aulas do curso Entendendo a I.A de Flavio Cecci' },
        { icone: 'estrutura', texto: 'Trabalhar na estruturação da SVYRA' },
        { icone: 'dolar', texto: 'Descobrir algumas maneiras de ganhar em dólar' },
        { icone: 'casa', texto: 'Resenhar e viver o alojamento' },
        {
          icone: 'halter',
          texto: 'Academia quando estiver bem e identificar que é necessário e vai somar',
          nota: 'Pedir sempre orientação pra I.A sobre como fazer a periodização correta, ' +
            'especificamente pra um atleta em alto rendimento e profissional de futebol',
        },
        { icone: 'relogio', texto: 'Redefinir a estética dos meus acessórios, tela do celular, Garmin, essas fita vc tlg', larga: true },
      ],
    },
  },

  noite: {
    titulo: 'Parte da noite',
    itens: [
      { hora: '18:30', icone: 'talher', texto: 'Janta' },
      { quando: 'Pós-janta', icone: 'filme', texto: 'Assistir um vídeo ou um filme' },
      { hora: '20:30', icone: 'copo', texto: 'Shake', aviso: { titulo: 'Hora do shake', texto: '20:30' } },
      {
        hora: '21:30',
        icone: 'capsula',
        texto: 'Tomar melatonina',
        nota: 'Sem tela de celular 1h antes tbm',
        aviso: { titulo: 'Tomar melatonina', texto: '21:30. Sem tela de celular a partir de agora.' },
      },
      { hora: '22:30', icone: 'lua', texto: 'Dormir' },
    ],
  },
};
