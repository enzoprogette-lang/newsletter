// Tudo o que está escrito na tela da rotina, do jeito que ela vem.
// A manhã, a noite e os avisos você muda pelo próprio app. Depois da primeira mudança, eles ficam
// guardados no aparelho e o que está aqui em "manha" e "noite" deixa de valer para ele.
//
//   hora    aparece no mostrador e na lista ("20:30")
//   ate     quando termina, se tiver hora para terminar ("06:55")
//   quando  no lugar da hora, quando o momento não tem horário certo
//   nota    linha menor, embaixo do texto
//   aviso   o que chega na notificação, depois da hora; sem "aviso", o item só aparece na tela
//   icone   um dos desenhos de ICONES, em desenhos.js
self.ROTINA = {
  letreiro: 'Não se preocupe se não seguir à risca a rotina, é só um norte.',

  dia: 'Momentos do dia',

  manha: {
    titulo: 'Parte da manhã',
    itens: [
      { hora: '06:30', icone: 'despertador', texto: 'Acordar' },
      { hora: '06:35', icone: 'copo', texto: 'Shake' },
      { hora: '06:40', ate: '06:55', icone: 'sol', texto: 'Exposição ao sol', nota: 'Para ajuste do ciclo circadiano' },
      { quando: 'A todo momento', icone: 'gota', texto: 'Tomar água' },
      { hora: '06:55', ate: '07:05', icone: 'livro', texto: 'Ler um livro' },
      { hora: '07:05', ate: '07:10', icone: 'carta', texto: 'Newsletter', nota: 'Pós escovar dente' },
      { hora: '07:10', icone: 'bola', texto: 'Vídeos e melhores momentos de futebol', nota: 'Até o treino' },
      { quando: '5 min antes do treino', icone: 'raio', texto: 'Tomar carbogel', nota: 'Independente do horário' },
    ],
  },

  noite: {
    titulo: 'Parte da noite',
    itens: [
      { hora: '18:30', icone: 'talher', texto: 'Janta' },
      { quando: 'Pós-janta', icone: 'filme', texto: 'Assistir um vídeo ou um filme' },
      { hora: '20:30', icone: 'copo', texto: 'Shake', aviso: { titulo: 'Hora do shake' } },
      {
        hora: '21:30',
        icone: 'capsula',
        texto: 'Tomar melatonina',
        nota: 'Sem tela de celular 1h antes tbm',
        aviso: { titulo: 'Tomar melatonina', texto: 'Sem tela de celular a partir de agora.' },
      },
      { hora: '22:30', icone: 'lua', texto: 'Dormir' },
    ],
  },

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
};
