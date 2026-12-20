/** Escolhe qualquer jogada legal. Serve para achar erros, não para medir balanceamento. */
export function criarAleatorio(semente) {
  let x = (semente | 0) || 1;
  return (jogadas) => {
    x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
    return jogadas[(x >>> 0) % jogadas.length];
  };
}
