// Tudo o que está escrito na rotina, do jeito que ela vem. Pelo próprio app você cria, muda e apaga
// cada item. Depois da primeira mudança, eles ficam guardados no aparelho e o que está aqui em
// "manha", "noite" e "livre" deixa de valer para ele.
//
// Um momento do dia:
//   hora       aparece no mostrador e na lista ("20:30")
//   ate        quando termina, se tiver hora para terminar ("06:55")
//   quando     no lugar da hora, quando o momento não tem horário certo
//   depois     o texto de outro momento: quando ele é marcado como feito, este chega
//   nota       linha menor, embaixo do texto
//   aviso      o que chega na notificação, depois da hora; sem "aviso", o item só aparece na tela
//   icone      um dos desenhos de ICONES, em desenhos.js
//   acao       o que ele abre: 'leitura', 'lista' ou 'cronometro'
//   menos      tipos de dia em que ele não aparece: 'corrido', 'descanso' ou 'viagem'
//   essencial  fica no dia leve (até três)
//
// Um momento livre também tem:
//   dura       quantos minutos ele pede
//   prioridade fica no topo, com o 01
//   lista      o que riscar dentro dele
self.ROTINA = {
  letreiro: 'Não se preocupe se não seguir à risca a rotina, é só um norte.',

  dia: 'Momentos do dia',

  manha: {
    titulo: 'Parte da manhã',
    itens: [
      { hora: '06:30', icone: 'despertador', texto: 'Acordar' },
      { hora: '06:35', icone: 'copo', texto: 'Shake', menos: ['viagem'] },
      { hora: '06:40', ate: '06:55', icone: 'sol', texto: 'Exposição ao sol', nota: 'Para ajuste do ciclo circadiano', acao: 'cronometro', menos: ['corrido'] },
      { quando: 'A todo momento', icone: 'gota', texto: 'Tomar água', essencial: true },
      { hora: '06:55', ate: '07:05', icone: 'livro', texto: 'Ler um livro', acao: 'cronometro', menos: ['corrido'] },
      { hora: '07:05', ate: '07:10', icone: 'carta', texto: 'Newsletter', nota: 'Pós escovar dente', acao: 'leitura', menos: ['corrido'] },
      { hora: '07:10', icone: 'bola', texto: 'Vídeos e melhores momentos de futebol', nota: 'Até o treino', menos: ['corrido'] },
      { quando: '5 min antes do treino', icone: 'raio', texto: 'Tomar carbogel', nota: 'Independente do horário', menos: ['descanso'] },
      { quando: 'Pós-treino', icone: 'gota', texto: 'Banho', menos: ['descanso'] },
    ],
  },

  noite: {
    titulo: 'Parte da noite',
    itens: [
      { hora: '18:30', icone: 'talher', texto: 'Janta', essencial: true },
      { quando: 'Pós-janta', depois: 'Janta', icone: 'filme', texto: 'Assistir um vídeo ou um filme', menos: ['corrido'] },
      { hora: '20:30', icone: 'copo', texto: 'Shake', aviso: { titulo: 'Hora do shake' }, menos: ['viagem'] },
      {
        hora: '21:30',
        icone: 'capsula',
        texto: 'Tomar melatonina',
        nota: 'Sem tela de celular 1h antes tbm',
        aviso: { titulo: 'Tomar melatonina', texto: 'Sem tela de celular a partir de agora.' },
      },
      { hora: '22:30', icone: 'lua', texto: 'Dormir', essencial: true },
    ],
  },

  livre: {
    titulo: 'Momentos livres',
    selo: 'Prioridade maior de todas',
    itens: [
      {
        icone: 'apito',
        texto: 'Analisar',
        prioridade: true,
        acao: 'lista',
        lista: ['Juventude Samas', 'RDB', 'Goiás'],
        nota: 'Jogos de ponta a ponta, pelo menos 3 de cada um.',
        dura: 120,
      },
      { icone: 'controle', texto: 'Jogar DLS', dura: 15 },
      { icone: 'livro', texto: 'Ler livros', dura: 15 },
      { icone: 'picareta', texto: 'Jogar Minecraft', nota: 'Pesquisar um objetivo e construção para fazer dentro do jogo', dura: 60 },
      { icone: 'chip', texto: 'Aulas do curso Entendendo a I.A de Flavio Cecci', dura: 60 },
      { icone: 'estrutura', texto: 'Trabalhar na estruturação da SVYRA', dura: 120 },
      { icone: 'dolar', texto: 'Descobrir algumas maneiras de ganhar em dólar', dura: 60 },
      { icone: 'casa', texto: 'Resenhar e viver o alojamento', dura: 15 },
      {
        icone: 'halter',
        texto: 'Academia quando estiver bem e identificar que é necessário e vai somar',
        nota: 'Pedir sempre orientação pra I.A sobre como fazer a periodização correta, ' +
          'especificamente pra um atleta em alto rendimento e profissional de futebol',
        dura: 60,
      },
      { icone: 'relogio', texto: 'Redefinir a estética dos meus acessórios, tela do celular, Garmin, essas fita vc tlg', dura: 60 },
    ],
  },
};
