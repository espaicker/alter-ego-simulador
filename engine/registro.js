/**
 * Registro de uma partida para o simulador aprender com ela.
 * Guarda só decks, semente e ações: nenhum nome, e-mail ou conta.
 *   const r = novoRegistro(decks, semente, [true, false]);  // true = pessoa
 *   anotar(r, jogador, acao);                                // a cada jogada
 *   encerrar(r, s);                                          // no fim; salve em partidas/*.json
 */
import { criarPartida, jogadasLegais, aplicar } from "./jogo.js";

/**
 * Versão do registro. Sobe quando uma mudança no motor faz partidas antigas não se repetirem igual.
 *   1: até 19/12/2026.
 *   2: a partir de 21/12/2026, vários gatilhos ao mesmo tempo pedem a ordem (pendente "ordemGatilhos").
 *   3: a partir de 24/12/2026, limpeza do combate e Exumar no meio de um efeito (ordem e pilha diferentes).
 *   4: depois das respostas de 24/12/2026: as jogadas trazem as cores do pagamento, e as habilidades "uma vez no turno" são rápidas.
 *   5: a partir de 29/12/2026, textos novos das cartas (28/12): alvos, custos, Vida e habilidades mudaram.
 */
export const VERSAO_REGISTRO = 5;

export const novoRegistro = (decks, semente, pessoas) => ({ versao: VERSAO_REGISTRO, decks, semente, pessoas, acoes: [], vencedor: undefined });
export const anotar = (r, j, acao) => { r.acoes.push([j, acao]); };
export const encerrar = (r, s) => { r.vencedor = s.fim.vencedor; r.motivo = s.fim.motivo; return r; };

/** Refaz a partida e chama `aoDecidir` antes de cada jogada. Lança erro se as regras mudaram desde então. */
export function repetir(r, aoDecidir) {
  if (r.antiga) throw new Error(`Partida de versão antiga: ${r.antiga}`);
  let s = criarPartida(r.decks, r.semente);
  for (const [n, [j, a]] of r.acoes.entries()) {
    aoDecidir?.(s, j, jogadasLegais(s, j), a);
    try { s = aplicar(s, j, a); }
    catch (e) {
      if ((r.versao ?? 1) < VERSAO_REGISTRO) throw new Error(`Partida de versão antiga (${r.versao ?? 1}; a atual é ${VERSAO_REGISTRO}): não se repete igual a partir da jogada ${n + 1}.`);
      throw e;
    }
  }
  // Abandono, tempo e desistência encerram pela mesa, não pelas regras: a repetição para antes do fim.
  const pelaMesa = ["abandono", "tempo", "desistencia"].includes(r.motivo);
  if (r.vencedor !== undefined && !pelaMesa && s.fim?.vencedor !== r.vencedor) throw new Error("O resultado não bate com o registro.");
  return s;
}
