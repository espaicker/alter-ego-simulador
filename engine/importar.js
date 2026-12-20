/**
 * Lê o texto exportado pelo site (createExportText, em referencia/deckRules.js):
 *   ALTER EGO: Burnout [AE-0001]
 *   DECK (50/50)
 *   4x Bola de Fogo [ACE-0001]
 *   SIDEBOARD (0/15) ...   DROPS (20) ...
 * O sideboard e os DROPs ficam de fora: o deck do site não traz a divisão dos 10 DROPs,
 * e o motor pede essa escolha antes do dado.
 * Devolve { deck, erros, naoImplementadas }. Com erro, `deck` é null.
 */
import { CARTAS, implementada } from "./cartas.js";
import { validateDeck } from "../referencia/deckRules.js";

export function importarDeck(texto) {
  const erros = [], mainDeck = {};
  let alterEgoId = null, secao = null;
  for (const bruta of String(texto ?? "").split(/\r?\n/)) {
    const linha = bruta.trim();
    if (!linha) continue;
    const ae = linha.match(/^ALTER EGO:.*\[([^\]]+)\]/i);
    if (ae) { alterEgoId = ae[1]; continue; }
    const titulo = linha.match(/^(DECK|SIDEBOARD|DROPS)\b/i);
    if (titulo) { secao = titulo[1].toUpperCase(); continue; }
    if (secao !== "DECK") continue;
    const carta = linha.match(/^(\d+)\s*x\s+.*\[([^\]]+)\]\s*$/i);
    if (!carta) { erros.push(`Linha não entendida: "${linha}"`); continue; }
    const [, q, id] = carta;
    if (!CARTAS.has(id)) { erros.push(`Carta desconhecida: ${id}`); continue; }
    mainDeck[id] = (mainDeck[id] ?? 0) + Number(q);
  }
  const alterEgo = CARTAS.get(alterEgoId);
  if (!alterEgo || alterEgo.type !== "Alter Ego") erros.push("Falta a linha \"ALTER EGO: Nome [ID]\".");
  else erros.push(...validateDeck({ alterEgo, mainDeck, sideboard: {}, cardIndex: CARTAS }));
  const naoImplementadas = [alterEgoId, ...Object.keys(mainDeck)].filter((id) => CARTAS.has(id) && !implementada(id))
    .map((id) => ({ id, nome: CARTAS.get(id).name }));
  return { deck: erros.length ? null : { alterEgoId, mainDeck }, erros, naoImplementadas };
}
