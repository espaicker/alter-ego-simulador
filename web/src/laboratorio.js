/** Montagem do Laboratório neste navegador. O que pode ou não quem confere é o servidor (servidor/laboratorio.js). */
export const ZONAS = [["mao", "Mão"], ["topo", "Topo do baralho"], ["campo", "Em campo"], ["descarte", "Descarte"]];
export const ladoVazio = () => ({ mao: [], topo: [], campo: [], descarte: [], completar: 5, drops: {}, vida: null });
export const montagemVazia = () => ({ ativo: 0, lados: [ladoVazio(), ladoVazio()] });

const CHAVE = "alterego-laboratorio";
const lista = (x) => (Array.isArray(x) ? x.filter((id) => typeof id === "string") : []);

/** A última montagem e os decks dela; estragada ou antiga, começa vazia. */
export function lerMontagem() {
  let b = null;
  try { b = JSON.parse(localStorage.getItem(CHAVE)); } catch { /* sem armazenamento ou estragada */ }
  const lados = [0, 1].map((j) => {
    const l = b?.lados?.[j] ?? {}, lado = ladoVazio();
    for (const [z] of ZONAS) lado[z] = lista(l[z]);
    if (Number.isInteger(l.completar)) lado.completar = l.completar;
    if (Number.isInteger(l.vida)) lado.vida = l.vida;
    for (const [cor, n] of Object.entries(l.drops ?? {})) if (Number.isInteger(n)) lado.drops[cor] = n;
    return lado;
  });
  return { ativo: b?.ativo === 1 ? 1 : 0, lados, escolha: lista(b?.escolha) };
}
export const guardarMontagem = (m, escolha) => { try { localStorage.setItem(CHAVE, JSON.stringify({ ...m, escolha })); } catch { /* vale até recarregar */ } };

/** Cartas que servem numa zona com este Alter Ego: `emJogo` vem do servidor (/cartas). */
export const servem = (cartas, ae, zona) => [...cartas.values()].filter((c) => !["Drop", "Alter Ego"].includes(c.type) && c.implementada
  && c.colors.every((cor) => ae.colors.includes(cor)) && (zona !== "campo" || c.emJogo));

/** O lado como cabe neste deck: trocar de Alter Ego tira as cartas e os DROPs das outras cores. */
export function ajustar(lado, ae, cartas, dropPile) {
  const novo = { ...lado, vida: lado.vida ?? ae.attributes.vida, drops: {} };
  for (const [z] of ZONAS) novo[z] = lado[z].filter((id) => cartas.get(id)?.colors.every((cor) => ae.colors.includes(cor)));
  for (const cor of ae.colors) novo.drops[cor] = Math.min(lado.drops[cor] ?? 3, dropPile ? dropPile[cor] ?? 0 : 10);
  return novo;
}
