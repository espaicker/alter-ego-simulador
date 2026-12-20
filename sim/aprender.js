/**
 * Aprende com as partidas gravadas em partidas/*.json.
 *   npm run aprender
 * Só considera decisões de pessoas. Separa uma em cada cinco partidas para conferir
 * e só troca os pesos se a versão nova acertar mais as escolhas dessas partidas.
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { repetir } from "../engine/registro.js";
import { carregarPesos, descrever, pontuar, probabilidades, ARQUIVO_PESOS } from "../bots/aprendiz.js";
import { PESOS_INICIAIS } from "../bots/pesos-iniciais.js";

const chave = (a) => JSON.stringify([a.tipo, a.opcao, a.carta, a.alvo, a.descarta, a.fonte, a.n]);

/** Transforma um registro em decisões: opções descritas, a escolhida e o quanto vale a lição. */
export function extrairDecisoes(r) {
  const lista = [];
  repetir(r, (s, j, jogadas, a) => {
    if (!r.pessoas[j] || jogadas.length < 2) return;
    const k = jogadas.findIndex((x) => chave(x) === chave(a));
    lista.push({ opcoes: descrever(s, j, jogadas), escolhida: k, valor: r.vencedor === j ? 1 : 0.3 });
  });
  return lista;
}

/** Ajusta os pesos para dar mais chance ao que os jogadores escolheram. `firmeza` segura perto dos pesos iniciais. */
export function treinar(decisoes, inicio, { voltas = 12, passo = 0.1, firmeza = 0.002 } = {}) {
  const w = { ...inicio };
  for (let n = 0; n < voltas; n++) {
    const lr = passo / (1 + n * 0.3);
    for (let d = n % 2 ? decisoes.length - 1 : 0; d >= 0 && d < decisoes.length; d += n % 2 ? -1 : 1) {
      const { opcoes, escolhida, valor } = decisoes[d], p = probabilidades(opcoes.map((f) => pontuar(w, f))), g = {};
      opcoes.forEach((f, i) => { const e = (i === escolhida ? 1 : 0) - p[i]; for (const k in f) g[k] = (g[k] ?? 0) + e * f[k]; });
      for (const k in g) w[k] = (w[k] ?? 0) + lr * (valor * g[k] - firmeza * ((w[k] ?? 0) - (inicio[k] ?? 0)));
    }
  }
  return w;
}

/** Perda média (menor é melhor) e proporção de vezes em que a favorita do bot foi a jogada da pessoa. */
export function conferir(decisoes, w) {
  let perda = 0, acertos = 0;
  for (const { opcoes, escolhida } of decisoes) {
    const pts = opcoes.map((f) => pontuar(w, f));
    perda -= Math.log(Math.max(probabilidades(pts)[escolhida], 1e-9));
    const max = Math.max(...pts), empatadas = pts.filter((x) => x >= max - 1e-9).length;
    if (pts[escolhida] >= max - 1e-9) acertos += 1 / empatadas;
  }
  return { perda: perda / decisoes.length, acerto: acertos / decisoes.length };
}

if (process.argv[1]?.endsWith("aprender.js")) {
  const pasta = new URL("../partidas/", import.meta.url), treino = [], prova = [];
  let usadas = 0, puladas = 0;
  for (const nome of readdirSync(pasta).filter((f) => f.endsWith(".json")).sort()) {
    try { (usadas % 5 === 4 ? prova : treino).push(...extrairDecisoes(JSON.parse(readFileSync(new URL(nome, pasta), "utf8")))); usadas++; }
    catch (e) { puladas++; console.log(`Pulada ${nome}: ${e.message}`); }
  }
  console.log(`${usadas} partida(s) usada(s), ${puladas} pulada(s), ${treino.length + prova.length} decisões de pessoas.`);
  if (!prova.length) console.log("Ainda é pouco: são necessárias pelo menos 5 partidas para treinar e conferir.");
  else {
    const atual = carregarPesos(), novo = treinar(treino, PESOS_INICIAIS), a = conferir(prova, atual), b = conferir(prova, novo);
    const pc = (x) => `${(x * 100).toFixed(1)}%`;
    console.log(`Acerto da jogada da pessoa: antes ${pc(a.acerto)}, depois ${pc(b.acerto)}. Perda: ${a.perda.toFixed(3)} -> ${b.perda.toFixed(3)}.`);
    if (b.perda < a.perda) { writeFileSync(ARQUIVO_PESOS, JSON.stringify({ partidas: usadas, pesos: novo }, null, 1)); console.log("Pesos novos salvos em data/pesos.json."); }
    else console.log("A versão nova não foi melhor; mantive a atual.");
  }
}
