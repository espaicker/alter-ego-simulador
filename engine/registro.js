/**
 * Registro de uma partida para o simulador aprender com ela.
 * Guarda só decks, semente e ações: nenhum nome, e-mail ou conta.
 *   const r = novoRegistro(decks, semente, [true, false]);  // true = pessoa
 *   anotar(r, jogador, acao);                                // a cada jogada
 *   encerrar(r, s);                                          // no fim; salve em partidas/*.json
 */
import { criarPartida, jogadasLegais, aplicar } from "./jogo.js";

export const novoRegistro = (decks, semente, pessoas) => ({ versao: 1, decks, semente, pessoas, acoes: [], vencedor: undefined });
export const anotar = (r, j, acao) => { r.acoes.push([j, acao]); };
export const encerrar = (r, s) => { r.vencedor = s.fim.vencedor; r.motivo = s.fim.motivo; return r; };

/** Refaz a partida e chama `aoDecidir` antes de cada jogada. Lança erro se as regras mudaram desde então. */
export function repetir(r, aoDecidir) {
  let s = criarPartida(r.decks, r.semente);
  for (const [j, a] of r.acoes) {
    aoDecidir?.(s, j, jogadasLegais(s, j), a);
    s = aplicar(s, j, a);
  }
  // Abandono e tempo encerram pela mesa, não pelas regras: a repetição para antes do fim.
  const pelaMesa = r.motivo === "abandono" || r.motivo === "tempo";
  if (r.vencedor !== undefined && !pelaMesa && s.fim?.vencedor !== r.vencedor) throw new Error("O resultado não bate com o registro.");
  return s;
}
