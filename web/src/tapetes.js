/**
 * Tapetes da mesa. A moldura das zonas é igual para todos; aqui só muda o fundo de cada lado.
 * A galeria usa gradientes até existir arte própria: para trocar, mude só o `fundo` (vale `url(...) center / cover`).
 */
export const TAPETES = {
  brasa: {
    nome: "Brasa",
    fundo: "radial-gradient(ellipse 45% 70% at 22% 108%, #ff8a2b 0, #c43a12 38%, transparent 72%), radial-gradient(ellipse 50% 60% at 82% 112%, #f0561d 0, #8d1f10 45%, transparent 75%), linear-gradient(#1d0a0a, #3d0f0b)",
  },
  matilha: {
    nome: "Matilha",
    fundo: "radial-gradient(circle at 78% 20%, #d9ecd2 0 4.5%, #7fae8455 5%, transparent 24%), linear-gradient(165deg, transparent 58%, #0b2417 58.3% 74%, transparent 74.3%), linear-gradient(192deg, transparent 62%, #103020 62.3%), linear-gradient(#173c33, #2f6a45)",
  },
  corrente: {
    nome: "Corrente",
    fundo: "linear-gradient(115deg, transparent 30%, #ffd84a 30.2% 30.7%, transparent 31% 52%, #6fd3ff 52.2% 52.5%, transparent 52.8% 71%, #ffd84a 71.2% 71.5%, transparent 71.8%), radial-gradient(ellipse 60% 90% at 45% 50%, #1f74a8, transparent 75%), linear-gradient(115deg, #07182b, #123a5c)",
  },
  quimera: {
    nome: "Quimera",
    fundo: "conic-gradient(from 210deg at 50% 55%, #7a1f3d, #a8562a 18%, #4f6b2c 36%, #1e5a5c 54%, #3b2f7a 72%, #7a1f3d)",
  },
  nebulosa: {
    nome: "Nebulosa",
    fundo: "radial-gradient(1.5px 1.5px at 14% 28%, #fff, transparent), radial-gradient(2px 2px at 33% 72%, #ffe9b0, transparent), radial-gradient(1.5px 1.5px at 58% 18%, #fff, transparent), radial-gradient(2px 2px at 71% 62%, #fff, transparent), radial-gradient(1.5px 1.5px at 90% 34%, #ffe9b0, transparent), radial-gradient(ellipse 45% 65% at 30% 40%, #8a3fc4, transparent 75%), radial-gradient(ellipse 50% 70% at 74% 65%, #c04a8e, transparent 72%), linear-gradient(120deg, #120a2b, #251147)",
  },
};
export const PADRAO = "padrao", IMAGEM = "imagem";
/** Quanto de preto vai por cima do fundo, para as cartas continuarem legíveis. */
export const ESCURECER = { nada: ["Nada", 0], leve: ["Leve", 0.25], medio: ["Médio", 0.45], forte: ["Forte", 0.65] };

/** Fundo em CSS de um tapete, ou undefined para o padrão da mesa (a cor do Alter Ego). Nome desconhecido vira o padrão. */
export function fundoDe(tapete, escuro, imagem) {
  const fundo = tapete === IMAGEM ? imagem && `url("${imagem}") center / cover no-repeat` : Object.hasOwn(TAPETES, tapete ?? "") && TAPETES[tapete].fundo;
  if (!fundo) return undefined;
  const preto = `rgb(0 0 0 / ${(ESCURECER[escuro] ?? ESCURECER.leve)[1]})`;
  return `linear-gradient(${preto}, ${preto}), ${fundo}`;
}

/** O que o oponente online recebe: só nome da galeria. A imagem enviada fica neste aparelho. */
export const nomePublico = (tapete) => (Object.hasOwn(TAPETES, tapete) ? tapete : null);

const CHAVE = "alterego-tapete", CHAVE_IMAGEM = "alterego-tapete-imagem";
const INICIAL = { tapete: PADRAO, escuro: "leve", rival: true };

export function lerTapete() {
  try { return { ...INICIAL, ...JSON.parse(localStorage.getItem(CHAVE)), imagem: localStorage.getItem(CHAVE_IMAGEM) }; }
  catch { return { ...INICIAL, imagem: null }; }
}

/** Devolve false se o navegador não deixou guardar (sem espaço ou sem armazenamento): vale só até recarregar. */
export function guardarTapete({ imagem, ...resto }) {
  try {
    if (imagem && localStorage.getItem(CHAVE_IMAGEM) !== imagem) localStorage.setItem(CHAVE_IMAGEM, imagem);
    localStorage.setItem(CHAVE, JSON.stringify(resto));
    return true;
  } catch { return false; }
}

/** Corta o arquivo em 16:9 pelo meio e reduz para no máximo 1600×900, para caber no navegador. */
export async function prepararImagem(arquivo) {
  const foto = await createImageBitmap(arquivo);
  const l = Math.min(foto.width, foto.height * 16 / 9), a = l * 9 / 16, tela = document.createElement("canvas");
  tela.width = Math.max(1, Math.round(Math.min(1600, l)));
  tela.height = Math.max(1, Math.round(tela.width * 9 / 16));
  const c = tela.getContext("2d");
  c.fillStyle = "#0e0e13"; // atrás de PNG transparente
  c.fillRect(0, 0, tela.width, tela.height);
  c.drawImage(foto, (foto.width - l) / 2, (foto.height - a) / 2, l, a, 0, 0, tela.width, tela.height);
  foto.close();
  return tela.toDataURL("image/jpeg", 0.85);
}
