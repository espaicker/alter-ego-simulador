/** Bot que pontua cada jogada com pesos. Começa com bom senso e melhora com o treino. */
import { existsSync, readFileSync } from "node:fs";
import { visaoDe } from "../engine/jogo.js";
import { lerMesa, caracteristicas } from "./caracteristicas.js";
import { PESOS_INICIAIS } from "./pesos-iniciais.js";

export const ARQUIVO_PESOS = new URL("../data/pesos.json", import.meta.url);
export const carregarPesos = () => (existsSync(ARQUIVO_PESOS) ? JSON.parse(readFileSync(ARQUIVO_PESOS, "utf8")).pesos : PESOS_INICIAIS);

export const pontuar = (pesos, f) => { let t = 0; for (const k in f) t += (pesos[k] ?? 0) * f[k]; return t; };
export function probabilidades(pontos) {
  const max = Math.max(...pontos), e = pontos.map((x) => Math.exp(x - max)), soma = e.reduce((a, b) => a + b, 0);
  return e.map((x) => x / soma);
}
export function descrever(s, j, jogadas) {
  const m = lerMesa(visaoDe(s, j), j, jogadas);
  return jogadas.map((a) => caracteristicas(m, a));
}

/** variacao: 0 joga sempre a melhor; 1 sorteia conforme a preferência (bom para gerar partidas variadas). */
export function criarAprendiz(pesos = carregarPesos(), { semente = 1, variacao = 0.3 } = {}) {
  let x = Math.imul(semente, 2654435761) | 1;
  const sorteio = () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; };
  return (jogadas, s, j) => {
    if (jogadas.length === 1) return jogadas[0];
    const pontos = descrever(s, j, jogadas).map((f) => pontuar(pesos, f));
    if (!variacao) return jogadas[pontos.indexOf(Math.max(...pontos))];
    let r = sorteio();
    const p = probabilidades(pontos.map((y) => y / variacao));
    for (let k = 0; k < p.length; k++) if ((r -= p[k]) <= 0) return jogadas[k];
    return jogadas.at(-1);
  };
}
