/** Sorteio com semente. O estado do gerador fica dentro do estado da partida. */
export function sortear(s, n) {
  s.rng = (s.rng + 0x6d2b79f5) >>> 0;
  let t = s.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * n);
}
export function embaralhar(s, lista) {
  for (let i = lista.length - 1; i > 0; i--) {
    const j = sortear(s, i + 1);
    [lista[i], lista[j]] = [lista[j], lista[i]];
  }
}
