/**
 * Configurações da mesa, guardadas neste navegador. Quem precisa delas fora do React lê com `config()`;
 * os componentes usam `useConfig()` (Config.jsx), que redesenha quando algo muda.
 */
const OPCOES = {
  animacoes: ["normal", "rapidas", "desligadas"],
  bot: ["normal", "rapido"],
  destaque: ["sempre", "online", "nunca"], // mostrar grande a jogada do oponente
  parada: ["auto", "atento", "total"], // servidor/parada.js
};
export const PADRAO = { animacoes: "normal", som: true, volume: 80, dicas: true, bot: "normal", parada: "auto", drops: false, destaque: "sempre", registro: false, silenciar: false, laboratorio: false };

const CHAVE = "alterego-config";
const guardado = (chave) => { try { return localStorage.getItem(chave); } catch { return null; } };

/** Fica só com o que existe e tem valor válido; o resto volta ao padrão. */
export function limpar(bruto) {
  const c = { ...PADRAO };
  for (const k of Object.keys(PADRAO)) {
    const x = bruto?.[k];
    if (OPCOES[k] ? OPCOES[k].includes(x) : typeof x === typeof PADRAO[k]) c[k] = x;
  }
  c.volume = Math.min(100, Math.max(0, Math.round(c.volume) || 0));
  return c;
}

export function lerGuardada() {
  let bruto = null;
  try { bruto = JSON.parse(guardado(CHAVE)); } catch { /* estragada: volta ao padrão */ }
  return limpar(bruto ?? { som: guardado("alterego-som") !== "0" }); // antes deste menu, só o som era guardado
}

let atual = lerGuardada();
const ouvintes = new Set();
export const config = () => atual;
export const ouvirConfig = (f) => { ouvintes.add(f); return () => ouvintes.delete(f); };
export function mudarConfig(novo) {
  atual = limpar({ ...atual, ...novo });
  try { localStorage.setItem(CHAVE, JSON.stringify(atual)); } catch { /* sem armazenamento: vale até recarregar */ }
  for (const f of ouvintes) f();
}

/** Quanto dura cada animação em relação ao normal. */
export const ritmoBase = () => (atual.animacoes === "rapidas" ? 0.5 : 1);
/** Sem movimento: escolhido no menu ou pedido no sistema de quem joga. */
export const semMovimento = () => atual.animacoes === "desligadas" || matchMedia("(prefers-reduced-motion: reduce)").matches;
