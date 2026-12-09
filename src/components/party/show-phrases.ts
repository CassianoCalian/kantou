const groups = [
  {
    min: 0,
    phrases: [
      "O microfone pediu demissão!",
      "Foi uma experiência... diferente!",
      "Até o karaokê ficou sem palavras!",
      "O talento está carregando...",
      "A próxima é sua revanche!"
    ]
  },
  {
    min: 20,
    phrases: [
      "O importante é participar... né?",
      "O vizinho já fechou a janela!",
      "A emoção falou mais alto!",
      "Foi quase uma versão experimental!",
      "A plateia sobreviveu!"
    ]
  },
  {
    min: 40,
    phrases: [
      "A coragem veio, a técnica ficou em casa!",
      "O autotune mandou lembranças!",
      "Uma interpretação muito exclusiva!",
      "O ensaio começa amanhã!",
      "A turnê foi adiada!"
    ]
  },
  {
    min: 50,
    phrases: [
      "O chuveiro é seu maior fã!",
      "Já temos metade de uma estrela!",
      "O show continua!",
      "O empresário ainda está pensando!",
      "Mais uma e você decola!"
    ]
  },
  {
    min: 60,
    phrases: [
      "Já dá pra cantar no churrasco!",
      "O barzinho está contratando!",
      "O fã-clube está nascendo!",
      "Já merece um bis!",
      "A festa ganhou um artista!"
    ]
  },
  {
    min: 70,
    phrases: [
      "Alguém chama o produtor!",
      "Já pode lançar um single!",
      "O palco começou a pegar fogo!",
      "Tem talento escondido aí!",
      "A família vai querer autógrafo!"
    ]
  },
  {
    min: 80,
    phrases: [
      "Respeita que tem artista na casa!",
      "A concorrência ficou preocupada!",
      "Nasceu uma estrela!",
      "O microfone está apaixonado!",
      "A turnê nacional vem aí!"
    ]
  },
  {
    min: 90,
    phrases: [
      "Já pode cobrar cachê!",
      "O empresário está ligando!",
      "Prepare os autógrafos!",
      "Isso aqui virou um show!",
      "O palco é todo seu!"
    ]
  },
  {
    min: 95,
    phrases: [
      "Alô, gravadoras! Temos uma estrela!",
      "A concorrência pediu férias!",
      "Já pode anunciar a turnê mundial!",
      "O estádio está reservado!",
      "O próximo show vai lotar!"
    ]
  },
  {
    min: 100,
    phrases: [
      "O Grammy que lute!",
      "Lenda absoluta do KANTOU!",
      "O microfone acaba de se aposentar!",
      "Fechem as cortinas! Temos uma estrela!",
      "Pode chamar o mundo inteiro!"
    ]
  }
];

export function getShowPhrase(score: number, seed = "") {
  const value = Math.round(Math.max(0, Math.min(100, score)));

  const group = [...groups].reverse().find(
    item => value >= item.min
  ) ?? groups[0];

  return group.phrases[
    Math.floor((Array.from(seed).reduce((hash, char) => (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0, 2166136261) % 10000 / 10000) * group.phrases.length)
  ];
}