/**
 * Desfazer no online só vale se nada foi revelado desde a jogada: ninguém pode voltar no tempo sabendo mais do que sabia.
 * Não é regra do jogo; é a mesa cuidando da informação escondida.
 */
import { visaoDe } from "../engine/jogo.js";

/** Cartas que k não conhece neste estado. */
const escondidas = (s, k) => new Set(visaoDe({ ...s, eventos: [], historico: [] }, k).cartas.flatMap((c, i) => (c.oculta ? [i] : [])));

/**
 * Entre `antes` e `depois`, alguém viu carta nova, houve compra ou sorteio? `j` é quem quer desfazer: as cartas que ele
 * mesmo mostrou da própria mão não contam, porque só ele perde com isso.
 */
export function revelou(antes, depois, j) {
  if (antes.rng !== depois.rng) return true;
  if (depois.eventos.some((e) => e.n >= antes.proximoEvento && e.tipo === "comprar")) return true;
  const daMao = new Set(antes.jogadores[j].mao);
  return [0, 1].some((k) => {
    const agora = escondidas(depois, k);
    return [...escondidas(antes, k)].some((i) => !agora.has(i) && !(k !== j && daMao.has(i)));
  });
}
