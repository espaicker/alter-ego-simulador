/**
 * Quando a mesa para para uma pessoa e quando passa a prioridade por ela. Não decide regra: só escolhe entre
 * esperar e jogar o "passar" que o motor já deu como legal. Funções puras; quem age é partidas.js.
 *
 * Modos: "auto" para só quando há jogada; "atento", também em toda jogada do oponente; "total", sempre.
 * `ate` = { tipo, turno, vistos }: "resposta" passa até haver a que responder; "turno", até o turno mudar.
 */
export const MODOS = ["auto", "atento", "total"];
export const ATES = ["resposta", "turno"];

const soPassar = (jogadas) => jogadas.length === 1 && jogadas[0].tipo === "passar";

/** O que o oponente tem na mesa pedindo resposta: itens dele na pilha e o ataque dele. */
const doOponente = (s, j) => [...s.pilha.filter((x) => x.ctrl !== j).map((x) => x.id), ...(s.combate && s.combate.atacante !== j ? ["ataque"] : [])];

export function deveParar(modo, s, j, jogadas) {
  if (modo === "total" || !soPassar(jogadas)) return true;
  if (modo !== "atento") return false;
  return s.pilha.length ? s.pilha.at(-1).ctrl !== j : !!s.combate && s.combate.atacante !== j;
}

/** `viu`: quem pediu estava olhando o estado atual. Se não, o que o oponente acabou de pôr ainda conta como novo. */
export const novoAte = (tipo, s, j, viu) => ({ tipo, turno: s.turno, vistos: viu ? doOponente(s, j) : [] });

/** O pedido ainda vale? Acaba com o turno ("turno"), no começo do turno de quem pediu ("resposta") ou com a partida. */
export function ateVale(ate, s, j) {
  if (!ate || s.fim) return false;
  return ate.tipo === "turno" ? s.turno === ate.turno : !(s.ativo === j && s.turno > ate.turno);
}

/** Opção de DROPs igual à última escolha (`cores`), ou -1. "Nenhum" não conta: repetir isso travaria a partida. */
export const mesmosDrops = (opcoes, cores) => (cores?.length ? opcoes.findIndex((o) => o.cores.join() === cores.join()) : -1);

/** Com `j` tendo que decidir: { passa, ate } (`ate` é o pedido que continua valendo, ou null). */
export function decidir({ modo, ate }, s, j, jogadas) {
  if (!jogadas.some((a) => a.tipo === "passar")) return { passa: false, ate: ate?.tipo === "turno" ? ate : null }; // escolha obrigatória
  if (!ate) return { passa: !deveParar(modo, s, j, jogadas), ate: null };
  if (ate.tipo === "turno") return { passa: true, ate };
  const agora = doOponente(s, j), novo = agora.some((x) => !ate.vistos.includes(x));
  if (novo && deveParar(modo, s, j, jogadas)) return { passa: false, ate: null };
  return { passa: true, ate: { ...ate, vistos: agora } };
}
