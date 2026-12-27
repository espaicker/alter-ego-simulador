/**
 * Bot que simula jogadas à frente (Monte Carlo com mundos sorteados).
 *
 * Para cada jogada possível, imagina alguns "mundos": embaralha o que ele não pode ver (a ordem do próprio
 * deck, a mão e o deck do oponente) e troca a semente do sorteio. Em cada mundo, faz a jogada e deixa a
 * partida seguir com o bot de pesos jogando pelos dois lados até o fim do próximo turno do oponente.
 * Escolhe a jogada com a melhor média. Usa o mesmo motor (aplicar/jogadasLegais): não sabe regra nenhuma.
 *
 * O que ele sabe: tudo o que um jogador vê, mais a lista do deck do oponente (como num torneio de listas
 * abertas). Os mundos misturam as cartas escondidas do oponente entre a mão e o deck dele, sem saber quais
 * estão onde. Limitação: o monte de DROPs do oponente fica como está (a composição dele não é sorteada).
 */
import { aplicarNoLugar, jogadasLegais } from "../engine/jogo.js";
import { descrever, pontuar, carregarPesos } from "./aprendiz.js";
import { lerMesa, caracteristicas } from "./caracteristicas.js";

/** Dentro de um mundo imaginado não há o que esconder: lê a mesa direto do estado, sem montar a visão. */
function descreverNoMundo(s, j, jogadas) {
  const v = { ...s, jogadores: s.jogadores.map((p) => ({ ...p, deck: p.deck.length })) };
  const m = lerMesa(v, j, jogadas);
  return jogadas.map((a) => caracteristicas(m, a));
}

export const PADRAO_PREVISOR = {
  mundos: 4,          // mundos sorteados por jogada
  maxJogadas: 6,      // jogadas avaliadas (as melhores segundo os pesos); as outras ficam de fora
  turnosAFrente: 2,   // até o fim do próximo turno do oponente
  maxAcoes: 400,      // corte de segurança por simulação
};

/** Nota de uma posição do ponto de vista de j. Não é regra: é o palpite do bot sobre quem está melhor. */
export function avaliar(s, j) {
  if (s.fim) return s.fim.vencedor === j ? 1000 : s.fim.vencedor === null ? 0 : -1000;
  const lado = (p) => p.vida * 1 + p.mao.length * 1.5 + p.campo.length * 2 + p.anexos.length * 1 + p.drops.length * 1.2;
  return lado(s.jogadores[j]) - lado(s.jogadores[1 - j]);
}

function gerador(semente) {
  let x = Math.imul(semente, 2654435761) | 1;
  return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; };
}
function embaralhar(lista, sorteio) {
  for (let i = lista.length - 1; i > 0; i--) { const k = Math.floor(sorteio() * (i + 1)); [lista[i], lista[k]] = [lista[k], lista[i]]; }
  return lista;
}

/** Um mundo possível, do ponto de vista de j: o que j não vê é embaralhado e o sorteio ganha outra semente. */
export function sortearMundo(s, j, sorteio) {
  const m = structuredClone(s), eu = m.jogadores[j], ele = m.jogadores[1 - j];
  const misturar = (instancias) => {
    const objetos = embaralhar(instancias.map((i) => m.cartas[i]), sorteio);
    instancias.forEach((i, k) => { m.cartas[i] = objetos[k]; });
  };
  misturar(eu.deck);                       // sei o que tem no meu deck, não a ordem
  misturar([...ele.mao, ...ele.deck]);     // sei a lista dele, não o que está na mão
  m.rng = Math.floor(sorteio() * 4294967296) >>> 0;
  m.historico = [];
  m.eventos = [];
  return m;
}

export function criarPrevisor({ semente = 1, pesos = carregarPesos(), ...opcoes } = {}) {
  const o = { ...PADRAO_PREVISOR, ...opcoes };
  const sorteio = gerador(semente);
  const melhorPelosPesos = (s, j, jogadas, ler = descrever) => {
    const pontos = ler(s, j, jogadas).map((f) => pontuar(pesos, f));
    let k = 0;
    for (let n = 1; n < pontos.length; n++) if (pontos[n] > pontos[k]) k = n;
    return { k, pontos };
  };

  /** Deixa a partida seguir com o bot de pesos pelos dois lados. */
  const seguir = (s, ate) => {
    for (let n = 0; n < o.maxAcoes && !s.fim && s.turno <= ate; n++) {
      const quem = s.pendente ? s.pendente.jogador : s.prioridade;
      const jogadas = jogadasLegais(s, quem);
      const a = jogadas.length === 1 ? jogadas[0] : jogadas[melhorPelosPesos(s, quem, jogadas, descreverNoMundo).k];
      aplicarNoLugar(s, quem, a);
      if (s.historico.length > 20) s.historico.length = 0;
      s.eventos.length = 0;
    }
    return s;
  };

  const bot = (jogadas, s, j) => {
    if (jogadas.length === 1) return jogadas[0];
    const { pontos } = melhorPelosPesos(s, j, jogadas);
    const candidatas = jogadas.map((a, k) => ({ a, p: pontos[k], soma: 0 }))
      .sort((x, y) => y.p - x.p).slice(0, o.maxJogadas);
    // Antes de começar a partida (dado, mulligan, DROPs) e com turno indefinido, conta a partir do turno 1.
    const ate = Math.max(s.turno, 1) + o.turnosAFrente - 1;
    for (let w = 0; w < o.mundos; w++) {
      const mundo = sortearMundo(s, j, sorteio);
      for (const c of candidatas) c.soma += avaliar(seguir(aplicarNoLugar(structuredClone(mundo), j, c.a), ate), j);
    }
    let melhor = candidatas[0];
    for (const c of candidatas) if (c.soma > melhor.soma) melhor = c;
    bot.ultima = candidatas.map((c) => ({ jogada: c.a, media: c.soma / o.mundos }));
    return melhor.a;
  };
  return bot;
}
