/**
 * Regras numéricas do jogo. "Confirmado" = dito pelo autor (docs/REGRAS.md).
 * "PROVISÓRIO" = ainda sem resposta; o número é o de docs/PERGUNTAS.md.
 */
export const CONFIG = Object.freeze({
  maoInicial: 5,                 // confirmado
  compraPorTurno: 1,             // confirmado
  dropsPorTurno: 2,              // confirmado (até 2, qualquer combinação de cores)
  limiteMao: 10,                 // confirmado (descarta na Etapa Final)
  primeiroTurnoAtaca: false,     // confirmado
  primeiroTurnoCompra: false,    // confirmado: quem começa pula a etapa de compra
  tamanhoMonteDrops: 10,         // confirmado: 10 por partida, escolhidos antes de começar
  dropsDisponiveisPorCor: 10,    // confirmado: entre 10 de cada cor (20 disponíveis)
  // Confirmado e fixo em jogo.js: defensivas absorvem primeiro, da última jogada para a
  // primeira, e só depois a defesa do Alter Ego; perde quem chega à etapa de compra sem deck.
});
