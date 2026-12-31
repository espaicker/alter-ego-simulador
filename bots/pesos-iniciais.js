/**
 * Bom senso básico para o bot jogar antes de ter partidas para aprender.
 * São valores de partida, escolhidos à mão; o treino ajusta em cima deles.
 */
export const PESOS_INICIAIS = {
  "passar:turno livre": -2, "passar:podia atacar": -3,
  "atacar": 1.5, "atacar:dano": 1, "atacar:letal": 10, "atacar:ainda tinha ofensiva": -2.5,
  "jogar": 0.5, "jogar:ofensiva antes de atacar": 2, "jogar:ofensiva sem ataque": -1, "jogar:defensiva": 1.5, "jogar:sobre efeito meu": -2,
  "habilidade": 1, "habilidade:deck acabando": -2,
  "gatilho:usar": 1.5, "drops": 2, "drops:cor que falta": 1.5, "monte:desequilíbrio": -3,
  "exumar:jogar": 2, "superior:fica a ativa": 1, "ordem:prepara": 2, "ordem:confere": -2,
  "pagar:trava carta da mão": -1.5,
  "troca": -0.5, "troca:custo": 2, "limiteMao:custo": 1, "descartar:custo": -0.5,
  // Cartas que fazem mal ao alvo: mirar no rival.
  ...Object.fromEntries(["jogar:ACE-0001", "jogar:REE-0001", "jogar:ACA-0002", "jogar:REA-0001", "jogar:REA-0005", "jogar:REE-0003", "jogar:REE-0009", "jogar:REE-0011",
    "gatilho:AE-0003:aoComprar", "gatilho:RED-0001:aoAnexar", "gatilho:ACD-0001:aoDestruir", "gatilho:TAB-0001:aoDestruir", "gatilho:ACD-0015:aoAnexar", "gatilho:ACO-0002:aoAtacar",
    // Etapa 3
    "jogar:REE-0002", "jogar:REE-0007", "jogar:REA-0002", "jogar:REA-0003", "jogar:REE-0010", "jogar:REA-0007", "jogar:ACE-0006", "jogar:REA-0011",
    "habilidade:TAB-0002:0", "gatilho:ACD-0006:aoAnexar", "destruirEscolha", "prenderTatica",
    "jogar:ACO-0014", "jogar:ACE-0002", "jogar:ACE-0002:alvo2", "gatilho:ACO-0018:aoAtacar", "gatilho:ACO-0022:aoFimCombate", "gatilho:ACD-0020:aoAnexar"]
    .flatMap((k) => [[`${k}:rival`, 1], [`${k}:meu`, -4]])),
};
