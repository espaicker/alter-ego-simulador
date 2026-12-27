/**
 * Sons da mesa: pacote Kenney Casino Audio (CC0), em web/public/sons/. Para trocar um som, mude só o nome aqui.
 * Provisórios, porque o pacote não tem impacto, quebra nem fanfarra: ataque, dano, destruida e fim.
 */
export const SONS = {
  dado: "dice-throw-1", embaralhar: "card-shuffle", maoInicial: "card-fan-2", comprar: "card-slide-1",
  jogar: "card-place-1", anexar: "card-shove-1", tatica: "card-place-1", drop: "chip-lay-1",
  ataque: "card-shove-3", dano: "chips-collide-1", destruida: "chips-collide-3", exumar: "card-fan-1",
  escolher: "chip-lay-2", fim: "cards-pack-open-1",
};
const VOLUME = 0.8;

/**
 * Som de um passo da fila de animações, ou null (descartar, devolver e virar cartas são mudos).
 * Na preparação da partida, as cartas de cada mão fazem um som só: `anterior` é o passo que tocou antes.
 */
export function somDoPasso(passo, fase, anterior) {
  if (passo.eventos.some((e) => e.destruida)) return "destruida";
  if (passo.tipo === "comprar" && fase === "inicio") {
    return anterior?.tipo === "comprar" && anterior.eventos[0].jogador === passo.eventos[0].jogador ? null : "maoInicial";
  }
  return SONS[passo.tipo] ? passo.tipo : null;
}

const CHAVE = "alterego-som";
const prontos = new Map();
let liberado = false; // o navegador só deixa tocar depois do primeiro clique ou tecla

/** `arquivos` = { caminho: endereço }, do Vite. Usa o .mp3 só onde o .ogg não toca (Safari antigo). */
export function prepararSons(arquivos) {
  const ogg = !!new Audio().canPlayType('audio/ogg; codecs="vorbis"');
  for (const nome of new Set(Object.values(SONS))) {
    const url = arquivos[`../public/sons/${nome}.${ogg ? "ogg" : "mp3"}`];
    if (!url) continue;
    const audio = new Audio(url);
    audio.preload = "auto";
    prontos.set(nome, audio);
  }
  for (const tipo of ["pointerdown", "keydown"]) addEventListener(tipo, () => { liberado = true; }, { capture: true, once: true });
}

export const somLigado = () => { try { return localStorage.getItem(CHAVE) !== "0"; } catch { return true; } };
export const ligarSom = (sim) => { try { localStorage.setItem(CHAVE, sim ? "1" : "0"); } catch { /* sem armazenamento: vale até recarregar */ } };

export function tocar(som) {
  const audio = prontos.get(SONS[som]);
  if (!audio || !liberado || !somLigado()) return;
  const copia = audio.cloneNode(); // dois iguais podem soar juntos
  copia.volume = VOLUME;
  copia.play().catch(() => {}); // bloqueado pelo navegador: segue sem som
}
