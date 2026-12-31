import { readFileSync } from "node:fs";

const ler = (arquivo) => JSON.parse(readFileSync(new URL(`../data/${arquivo}`, import.meta.url), "utf8"));
const correcoes = ler("correcoes.json").cartas;
/** Cartas do site com as correções vindas das imagens por cima. */
export const CARTAS = new Map(ler("modelo_cartas.json").cards.map((c) => [c.id, { ...c, ...correcoes[c.id] }]));

/**
 * Comportamento das cartas, em dados. Cada efeito é uma lista de operações
 * (definidas em operacoes.js): ["operação", ...argumentos].
 *   alvo         alvo escolhido ao jogar: nome (nucleo.js, alvosBrutos), filtro ou lista de filtros (vale qualquer um).
 *                Quem pode ser alvo sai da frase: "de um oponente" = rival; "de um jogador" = qualquer um (V2)
 *   efeito       ao resolver (auxiliares e especiais)
 *   alvo2        segundo alvo, também escolhido ao jogar (Crematório)
 *   gatilhos     aoAnexar, aoAtacar, aoDestruir, aoEntrar, aoFimCombate, aoComprar, aoTaticaSair,
 *                aoOponenteComprar, aoRetornarAnexo, aoAnexoGanhar (Alter Ego)
 *   habilidades  ativadas; custo: { desativa, drops }; rapida: true quando a carta diz
 *                "todos os turnos" ou "em qualquer turno"
 *                umaVez: uma vez por turno; vale também em gatilho ("Ao atacar, uma vez durante o seu turno")
 *   transpor, improvisar, custoVida, custoDescarte
 *   bonus        bônus contínuo no atributo
 *   cresce       "enquanto anexado, até o final desse turno, toda vez que ...": oponentePerde, comprou,
 *                descartouTopo, ativou (C1)
 *   exumar       pode ser jogada de graça quando descartada do topo pelos seus efeitos (C6)
 *   exigeDesativadas  só pode ser jogada se houver N cartas desativadas no seu campo, contando os DROPs
 *                que o próprio custo vai desativar (Ordem do Caçador, C8b)
 *   soUmaAnexada  não pode ser jogada com outra cópia já anexada ao seu Alter Ego (Reforço perene)
 *   desanexaFimTurno  não desanexa no final do ataque, só no final do seu turno (Reforço perene, C10)
 * Carta fora desta lista NÃO está implementada e o motor recusa o deck.
 */
const perde = (n) => ({ alvo: "alterEgo", ops: [["perderVida", "alvo", n]] });
/** "O Alter Ego de um oponente perderá n Pontos de Vida." */
const rivalPerde = (n) => ({ alvo: "alterEgoRival", ops: [["perderVida", "alvo", n]] });
const resist = (alvo, n) => ({ alvo, ops: [["perderResistencia", n]] });

export const COMPORTAMENTO = {
  // Alter Egos
  "AE-0001": { habilidades: [
    // "Uma vez durante o turno" (sem "seu") = rápida: vale nos dois turnos (autor, 24/12/2026).
    { custo: { drops: 1 }, rapida: true, umaVez: true, ops: [["perderVida", "oponentes", 1]] },
    { custo: {}, rapida: true, umaVez: true, condicao: "causouPerda", ops: [["descartarTopo", 2], ["liberarDescartadas"]] },
  ] },
  "AE-0003": { gatilhos: {
    aoAtacar: { custoDrops: 2, umaVez: true, ops: [["comprar", 1]] },
    aoComprar: rivalPerde(1),
  } },

  // Vermelho
  "ACE-0001": { alvo: "alterEgoRival", efeito: [["perderVida", "alvo", 2]] },
  "REE-0001": { improvisar: true, alvo: "alterEgo", efeito: [["perderVida", "alvo", 1]] },
  "ACA-0001": { improvisar: true, custoVida: 2, efeito: [["comprar", 2]] },
  "ACA-0002": { improvisar: true, alvo: "defensiva", efeito: [["perderResistencia", 3]] },
  "REA-0001": { alvo: "defensiva", efeito: [["perderResistencia", 1]] },
  "REO-0001": {},
  "RED-0001": { gatilhos: { aoAnexar: perde(1) } },
  "ACD-0001": { gatilhos: { aoDestruir: rivalPerde(2) } },
  "ACD-0015": { gatilhos: { aoAnexar: resist("acaoDefensiva", 2) } },
  "ACO-0002": { gatilhos: { aoAtacar: resist({ zona: "anexos", de: "rival", tipo: "Ação", subtipo: "defensiva" }, 2) } }, // "de um oponente"
  "ACO-0017": { gatilhos: { aoAnexar: { ops: [["perderVida", "voce", 2]] } } },
  "TAB-0001": {
    gatilhos: { aoDestruir: perde(1) },
    habilidades: [{ custo: { desativa: true, drops: 1 }, ops: [["perderVida", "oponentes", 1]] }],
  },
  "TAS-0001": { habilidades: [{ custo: { desativa: true, drops: 1 }, ops: [["danoBaseProximoCombate", 1]] }] },

  // Azul
  "ACO-0003": { gatilhos: { aoAnexar: { ops: [["comprar", 1]] } } },
  "ACO-0004": { gatilhos: { aoAnexar: { ops: [["premeditar", 2]] } } },
  "ACO-0005": { bonus: { seMaoTem: 5, valor: 4 } },
  "ACD-0002": { gatilhos: { aoAnexar: { opcional: true, ops: [["comprar", 1]] } } },
  "ACD-0003": { gatilhos: { aoAnexar: { ops: [["premeditar", 1]] } } },
  "REA-0004": { transpor: true, efeito: [["maoParaFundo"], ["seFez", ["comprar", 2]]] },
  "REA-0005": { alvo: "tatica", efeito: [["devolverParaMao"]] },
  "REE-0003": { alvo: "cartaRivalAte3", efeito: [["cancelar"]] },
  "REE-0009": { alvo: "habilidadeAlterEgo", efeito: [["cancelar"]] },
  "REE-0011": { alvo: "cartaRival", efeito: [["cancelar", "topo"]] },
  "TAS-0003": {
    gatilhos: { aoEntrar: { ops: [["premeditar", 1]] } },
    habilidades: [{ custo: { desativa: true, drops: 1 }, rapida: true, ops: [["comprar", 1]] }],
  },

  // Verde
  "ACD-0011": { custoDescarte: 1 },
  "ACD-0012": { gatilhos: { aoAnexar: { alvo: "outroAnexoSeu", ops: [["ganharAtributo", 2, "permanente"]] } } },
  "ACD-0008": { gatilhos: { aoAnexar: [
    { alvo: "outroAnexoSeu", ops: [["ganharAtributo", 1, "permanente"]] },
    { ops: [["comprar", 1], ["descartarDaMao"]] },
  ] } },
  "ACO-0007": { gatilhos: { aoAnexar: { ops: [["olharTopoEscolher", 2]] } } },
  "ACO-0008": { gatilhos: { aoAtacar: { ops: [["ganharVidaIgualAtributo"]] } } },
  "REA-0006": { alvo: { zona: "anexos", de: "seu", subtipo: "ofensiva" }, efeito: [["ganharAtributo", 2, "turno"]] }, // "a Ofensiva": Ação ou Reação
  "TAB-0003": {
    gatilhos: { aoTaticaSair: { ops: [["ganharVida", 1]] } },
    habilidades: [{ custo: { desativa: true, drops: 1 }, ops: [["ganharVida", 1]] }],
  },
  "TAS-0004": { habilidades: [{ custo: { desativa: true, drops: 2 }, rapida: true, ops: [["descartarDaMao"], ["seFez", ["comprar", 2]]] }] },

  /* ---- Etapa 3 ---- */

  // Vermelho
  "ACE-0005": { efeito: [["efeitoAteSeuTurno", "tributo"]] },
  "REE-0002": { transpor: true, alvo: "alterEgoRival", efeito: [["perderVidaPorMaos", 3]] },
  "REE-0006": { efeito: [["destruirSeu"], ["seFez", ["destruirEscolha", { zona: "campo" }]]] },
  "REE-0007": { alvo: { zona: "anexos", de: "rival" }, efeito: [["donoPerdeVidaAtributo"]] },
  "TAS-0002": { gatilhos: { aoOponenteComprar: { ops: [["perderVida", "oponentes", 1]] } } },
  "ACO-0001": { cresce: "oponentePerde" },
  "ACE-0002": { alvo: "alterEgoRival", alvo2: { zona: "campo", tipo: "Tática", subtipo: "básico" }, efeito: [["perderVida", "alvo", 1], ["destruirAlvo", "alvo2"]] },

  // Azul
  "REA-0002": { alvo: { zona: "anexos", subtipo: "defensiva", custoMax: 2 }, efeito: [["devolverParaMao"]] },
  "REA-0003": { alvo: [{ zona: "campo" }, { zona: "anexos", de: "rival" }], efeito: [["paraFundoAlvo"]] }, // V3
  "REE-0004": { alvo: { zona: "anexos", de: "seu" }, efeito: [["devolverParaMao"]] },
  "REE-0010": { alvo: { zona: ["campo", "anexos"] }, efeito: [["devolverParaMao"]] },
  "ACD-0004": { cresce: "comprou" },
  "ACD-0005": { transpor: true, gatilhos: { aoAnexar: { ops: [["devolverAnexoAte", "seu"], ["devolverAnexoAte", "rival"]] } } },
  "REE-0008": { efeito: [["efeitoAteSeuTurno", "punir"]] },
  "ACO-0018": { gatilhos: { aoAtacar: { alvo: { zona: "anexos", subtipo: "defensiva", custoMax: 2 }, ops: [["devolverParaMao"]] } } },
  "TAB-0002": { habilidades: [{ custo: { desativa: true, drops: 2 }, alvo: { zona: ["campo", "anexos"] }, ops: [["fonteParaFundo"], ["seFez", ["paraFundoAlvo"]]] }] },

  // Verde
  "ACD-0006": { gatilhos: { aoAnexar: { alvo: { zona: "anexos", de: "rival", tipo: "Ação", subtipo: "defensiva", custoMax: 2 }, ops: [["destruirAlvo"]] } } },
  "ACD-0007": { transpor: true, gatilhos: { aoAnexar: { alvo: { zona: "descarte", de: "seu", cor: "Verde", custoMax: 2, excetoSi: true }, ops: [["descarteParaMao"]] } } },
  "ACD-0009": { gatilhos: { aoAnexar: { alvo: { zona: "descarte", de: "seu", tipo: "Ação", subtipo: "ofensiva", custoMax: 3 }, ops: [["anexarDoDescarte"]] } } },
  "ACD-0016": { gatilhos: { aoAnexar: { ops: [["fonteGanhaPorDescarte", 4]] } } },
  "ACO-0006": { transpor: true, gatilhos: { aoAnexar: { ops: [["descartarTopo", 1], ["escolherDescarteParaMao", { custoMax: 1 }]] } } },
  "ACO-0009": { gatilhos: { aoAnexar: { alvo: { zona: "descarte", de: "seu", tipo: "Ação", subtipo: "defensiva", custoMax: 3 }, ops: [["anexarDoDescarte"]] } } },
  "ACO-0019": { gatilhos: { aoAtacar: { ops: [["investida", 8]] } } },
  "REA-0007": { alvo: "tatica", efeito: [["descartarDaMao"], ["seFez", ["destruirAlvo"]]] },
  "REA-0008": { alvo: { zona: "anexos", de: "seu", cor: "Verde" }, efeito: [["ganharAtributo", 2, "permanente"]] },
  "REA-0010": { efeito: [["olharTopoEscolher", 3]] },
  "RED-0003": { gatilhos: { aoAnexar: { alvo: { zona: "descarte", de: "seu", tipo: "Ação", subtipo: ["ofensiva", "defensiva"], custoMax: 2 }, ops: [["descarteParaMao"]] } } }, // C4
  "ACD-0010": { gatilhos: { aoAnexar: { opcional: true, ops: [["descartarTopo", 3], ["seFez", ["escolherDescarteParaMao", { custoMax: 2 }]]] } } },

  "AE-0002": {
    habilidades: [{ custo: { drops: 1 }, rapida: true, umaVez: true, alvo: { zona: "anexos", de: "seu" }, ops: [["ganharAtributo", 2, "permanente"]] }],
    gatilhos: { aoAnexoGanhar: { ops: [["ganharVida", 1]] } },
  },

  // Roxo
  "AE-0005": {
    aumentaEspeciaisRivais: 12,
    habilidades: [{ custo: { drops: 1 }, rapida: true, umaVez: true, ops: [["olharTopoDescartar"]] }], // "Uma vez no turno" = rápida
  },
  "ACA-0004": { transpor: true, efeito: [["comprar", 1], ["seFez", ["maoParaTopo"]]] },
  "ACA-0007": { alvo: { zona: "descarte", de: "seu", custoMax: 3, excetoSi: true }, efeito: [["descarteParaMao"]] },
  "ACD-0019": { gatilhos: { aoAnexar: { ops: [["olharTopoRival", 2]] } } },
  "ACE-0006": { alvo: "alterEgo", efeito: [["sifao", 5]] },
  "ACO-0016": { transpor: true, gatilhos: { aoAtacar: { ops: [["descartarTopo", 1]] } } },
  "ACO-0021": { gatilhos: { aoAtacar: { ops: [["destruirEscolha", { zona: "campo", desativada: true }]] } } },
  "ACO-0023": { transpor: true, gatilhos: { aoAtacar: { ops: [["seDescartouTopo", 2, ["fonteGanha", 3, "turno"]]] } } },
  "REA-0011": { alvo: "cartaRival", efeito: [["cancelar"], ["perderVidaCustoCancelada"]] },
  "REE-0012": { efeito: [["efeitoAteSeuTurno", "semCompraEfeito"]] },
  "REE-0013": { efeito: [["diluvio"]] },
  "REA-0009": { alvo: { zona: "descarte", de: "seu", custoMax: 2, excetoSi: true }, efeito: [["jogarAlvoGratis"]] }, // C12: "exceto por Retomar" (correcoes.json)
  "ACA-0005": { exumar: true, alvo: "alterEgoRival", efeito: [["perderVida", "alvo", 2], ["ganharVida", 2]] },
  "ACO-0022": { gatilhos: { aoFimCombate: { alvo: "alterEgo", ops: [["descartarDaMaoDoAlvo"]] } } },
  "ACO-0024": { exumar: true, gatilhos: { aoAnexar: { ops: [["descartarTopoTodos", 1]] } } },
  "ACA-0008": { exumar: true, efeito: [["descartarTopo", 1], ["comprar", 1]] },
  "ACD-0020": { exumar: true, gatilhos: { aoAnexar: { alvo: "alterEgo", ops: [["descartarTopoAlvo", 1]] } } },
  "ACD-0021": { exumar: true, cresce: "descartouTopo" },
  "ACE-0007": { exumar: true, alvo: "alterEgoRival", efeito: [["comprar", 1], ["descartarTopoAlvo", 1]] },
  "TAS-0007": { exumar: true, habilidades: [{ custo: { desativa: true, drops: 1 }, rapida: true, ops: [["descartarTopo", 1], ["descarteParaTopo"]] }] },
  "TAS-0010": { habilidades: [{ custo: { desativa: true, drops: 1 }, ops: [["descartarTopoDeJogador"]] }] },

  // Amarelo
  "AE-0004": { gatilhos: {
    aoAtacar: { custoDrops: 2, umaVez: true, ops: [["devolverAnexoSeu"], ["seFez", ["comprar", 1]]] },
    aoRetornarAnexo: { ops: [["ativarAE"]] },
  } },
  "ACA-0003": { efeito: [["reduzirProxima", { tipo: "Ação", cor: "Amarelo" }, 2]] }, // V5: sem "durante este turno", espera a próxima
  "ACD-0014": { gatilhos: { aoAnexar: { ops: [["ativarDrop"]] } } },
  "ACO-0011": { gatilhos: { aoAtacar: { ops: [["seAeAtivado", ["fonteGanha", 3, "turno"]]] } } },
  "ACO-0013": { transpor: true, gatilhos: { aoAnexar: { ops: [["embaralharDoDescarte", { custo: 1 }, 1, false], ["seFez", ["ativarDrop", "Amarelo"]]] } } },
  "ACO-0014": { alvo: "dropAtivo", efeito: [["desativarDropAlvo"]] },
  "ACO-0015": { gatilhos: { aoFimCombate: { ops: [["ativarAE"]] } } },
  "RED-0002": { transpor: true, gatilhos: { aoAnexar: { ops: [["ativarDrop"]] } } },
  "REE-0005": { transpor: true, efeito: [["embaralharDoDescarte", { custoMax: 3 }, 2, true], ["seFez", ["ativarDrop"]]] },
  "TAB-0004": { habilidades: [{ custo: { desativa: true, drops: 1 }, rapida: true, ops: [["prenderTatica"]] }] },
  "TAS-0006": { habilidades: [{ custo: { desativa: true, drops: 1 }, rapida: true, ops: [["ativarDrops", 2]] }] },
  "ACO-0010": { gatilhos: { aoAnexar: { ops: [["reativar"]] } } },
  "ACD-0013": { gatilhos: { aoAnexar: { ops: [["reativar"]] } } },
  "ACO-0012": { gatilhos: { aoAnexar: { ops: [["jogarDaMaoReduzida", { cor: "Amarelo", excetoSi: true }, 2]] } } },
  "ACD-0018": { gatilhos: { aoAnexar: { ops: [["jogarDaMaoReduzida", { subtipo: "ofensiva" }, 3]] } } },
  "ACD-0017": { cresce: "ativou" },
  "ACE-0003": { exigeDesativadas: 3, efeito: [["ativarVarias", 3]] },
  "ACO-0020": { desanexaFimTurno: true, soUmaAnexada: true },
  "ACA-0006": { transpor: true, efeito: [["sextoSentido", 4, 2]] },
  "TAS-0005": { habilidades: [{ custo: { desativa: true }, rapida: true, ops: [["reativar", "TAS-0005"]] }] },
  "TAS-0008": {
    gatilhos: { aoEntrar: { ops: [["reativar"]] } },
    habilidades: [{ custo: { desativa: true, drops: 2 }, ops: [["ativarAE"]] }],
  },
};

export const implementada = (id) => Object.hasOwn(COMPORTAMENTO, id);
