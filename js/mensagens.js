/*
 * Textos e ajustes da experiência.
 * As mensagens de cada colaborador ficam em data/colaboradores.json.
 */
const CONFIG = {
  arquivoColaboradores: 'data/colaboradores.json',
  fotoPadrao: 'assets/imagens/foto-padrao.webp',

  video: {
    caminho: 'assets/videos/kobyte-procurando.mp4',
    comSom: true,
    esperaMaxima: 6,       // segundos aguardando o vídeo carregar antes de usar a cena reserva
    duracaoReserva: 8,     // segundos da cena reserva (rack com o Kobyte)
  },

  musica: {
    caminho: 'assets/audio/noite-feliz.mp3',
    iniciarLigada: false,  // true: começa quando a pessoa abre o envelope
    volume: 0.35,
  },

  // Duração de cada parte da abertura, em segundos
  abertura: {
    abrirSozinho: 5,
    cartao: 6,
    familia: 5,
    usarVideo: true,
    video: { vertical: 'assets/videos/abertura-vertical.mp4', horizontal: 'assets/videos/abertura-horizontal.mp4' },
  },
};

const TEXTOS = {
  abertura: {
    dica: 'Toque para abrir',
    pular: 'Pular',
    linha1: 'Feliz',
    linha2: 'Natal',
    linha3: 'e um próspero Ano Novo',
  },

  identificacao: {
    titulo: 'Feliz Natal! 🎄',
    subtitulo: 'Preparamos uma mensagem especial para você!',
    paragrafo1: 'Neste Natal, a equipe de Tecnologia da Informação quer deixar uma pequena lembrança e uma mensagem de carinho para quem faz parte da nossa história.',
    paragrafo2: 'Mas antes, queremos saber quem está recebendo essa surpresa.',
    pergunta: 'Como podemos chamar você?',
    botao: 'Enviar',
    nomeVazio: 'Digite seu nome para eu começar a procurar.',
    variosNomes: 'Encontrei mais de um presente com esse nome. Qual é o seu?',
  },

  busca: [
    'Deixa eu procurar sua mensagem...',
    'Acessando os arquivos secretos do TI...',
    'Procurando seu presente de Natal...',
    'Só mais um instante!',
  ],

  mensagem: {
    chamada: 'este presente foi preparado especialmente para você!',
    padrao: 'Que o seu Natal seja cheio de paz, alegria e bons momentos ao lado de quem você ama. Obrigado por fazer parte da nossa história!',
    assinatura1: 'Com carinho,',
    assinatura2: 'equipe de Tecnologia da Informação',
    botao: 'Abrir outro presente',
  },

  naoEncontrado: {
    titulo: 'Ops! Não encontrei sua mensagem... 👀',
    piada: 'Será que o TI realmente esqueceu de você ou você fez a gente passar muita raiva durante o ano? 😂',
    convite: 'Tente digitar seu nome novamente. Vou fazer mais uma busca para ver se encontro seu presente!',
    procurado: 'Procurei por “{nome}”.',
    botao: 'Tentar novamente',
  },

  // Aparece se a lista não puder ser carregada (sem internet ou erro no JSON)
  semConexao: {
    titulo: 'O trenó da rede atolou na neve... ❄️',
    piada: 'Desta vez a culpa é do TI mesmo. Pode cobrar!',
    convite: 'Confira sua internet e tente de novo em alguns segundos. Seu presente continua guardado.',
  },

  rodape: 'Com carinho, equipe de Tecnologia da Informação 💚',
};
