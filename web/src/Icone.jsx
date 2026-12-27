/**
 * Ícones do pacote Kenney Board Game Icons (CC0), em web/public/icones/.
 * O Vite inclui na compilação os PNGs que existirem; enquanto faltar um, aparece o símbolo ao lado do nome.
 */
const arquivos = import.meta.glob("../public/icones/*.png", { eager: true, query: "?url", import: "default" });

const ICONES = {
  vida: ["suit_hearts", "♥"], ataque: ["sword", "⚔"], defesa: ["shield", "⛨"], drop: ["hexagon", "⬢"],
  deck: ["cards_stack", "▤"], descarte: ["cards_skull", "☠"], pilha: ["cards_order", "≡"], exumar: ["cards_return", "↶"],
  embaralhar: ["cards_shuffle", "⇄"], mao: ["hand_card", "▯"], turno: ["hourglass", "⧗"], desativar: ["card_tap", "↷"],
  comprar: ["cards_take", "↥"], anexar: ["card_place", "↧"], d6: ["d6", "⚅"],
};

export function Icone({ nome }) {
  const [arquivo, simbolo] = ICONES[nome], url = arquivos[`../public/icones/${arquivo}.png`];
  // O desenho é branco: usado como máscara, pega a cor do texto em volta.
  return url ? <span className="icone desenho" style={{ "--desenho": `url("${url}")` }} aria-hidden="true" /> : <span className="icone" aria-hidden="true">{simbolo}</span>;
}
